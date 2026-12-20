import asyncio
import threading
from types import SimpleNamespace

import pytest
import yfinance

from app.services import trending
from app.services.trending import TrendingService, TrendingUnavailable


def _quote(symbol: str, price: float = 100.0, volume: int = 1_000, **extra) -> dict:
    return {
        "symbol": symbol,
        "longName": f"{symbol} long name",
        "regularMarketPrice": price,
        "regularMarketChangePercent": 1.5,
        "regularMarketVolume": volume,
        **extra,
    }


class _Clock:
    """Stands in for the `time` module inside trending.py so TTL tests do not
    wait. Patched on the trending module only; asyncio keeps the real clock."""

    def __init__(self) -> None:
        self.now = 1000.0

    def monotonic(self) -> float:
        return self.now

    def advance(self, seconds: float) -> None:
        self.now += seconds


class _FakeYFinance:
    """Stands in for the yfinance module: real query classes, fake screen().
    Set an *_error to make that pool raise, like a Yahoo failure."""

    EquityQuery = yfinance.EquityQuery
    ETFQuery = yfinance.ETFQuery

    def __init__(self) -> None:
        self.stocks: list[dict] = [_quote("AAPL", marketCap=3_000_000_000_000)]
        self.etfs: list[dict] = [_quote("SPY", netAssets=700_000_000_000)]
        self.stock_error: Exception | None = None
        self.etf_error: Exception | None = None
        self.calls: list[SimpleNamespace] = []
        self.gate: threading.Event | None = None  # when set, screen() blocks until it is released

    def screen(self, query, **kwargs) -> dict:
        is_etf = isinstance(query, yfinance.ETFQuery)
        self.calls.append(SimpleNamespace(pool="etf" if is_etf else "stock", query=query.to_dict(), kwargs=kwargs))
        if self.gate is not None:
            self.gate.wait(timeout=5)
        error = self.etf_error if is_etf else self.stock_error
        if error:
            raise error
        return {"quotes": self.etfs if is_etf else self.stocks}


@pytest.fixture
def clock(monkeypatch) -> _Clock:
    c = _Clock()
    monkeypatch.setattr(trending, "time", SimpleNamespace(monotonic=c.monotonic))
    return c


@pytest.fixture
def yf(monkeypatch) -> _FakeYFinance:
    fake = _FakeYFinance()
    monkeypatch.setattr(trending, "yfinance", fake)
    return fake


@pytest.fixture
def service(yf, clock) -> TrendingService:
    return TrendingService()


async def test_ranks_by_dollar_volume_not_share_volume(service, yf):
    yf.stocks = [_quote("AAPL", price=330.0, volume=40_000_000)]
    yf.etfs = [_quote("SOXL", price=30.0, volume=80_000_000)]

    result = await service.get_trending()

    assert [a.ticker for a in result.items] == ["AAPL", "SOXL"]
    assert result.items[0].dollar_volume == 330.0 * 40_000_000
    assert result.stale is False
    assert result.fetched_at.tzinfo is not None


async def test_returns_the_top_ten_across_both_pools(service, yf):
    yf.stocks = [_quote(f"S{i}", volume=i) for i in range(1, 9)]
    yf.etfs = [_quote(f"E{i}", volume=i + 100) for i in range(1, 9)]

    result = await service.get_trending()

    assert [a.ticker for a in result.items] == ["E8", "E7", "E6", "E5", "E4", "E3", "E2", "E1", "S8", "S7"]


async def test_maps_size_and_type_per_pool(service, yf):
    result = await service.get_trending()

    by_ticker = {a.ticker: a for a in result.items}
    assert (by_ticker["AAPL"].asset_type, by_ticker["AAPL"].size) == ("stock", 3_000_000_000_000)
    assert (by_ticker["SPY"].asset_type, by_ticker["SPY"].size) == ("etf", 700_000_000_000)
    assert by_ticker["SPY"].name == "SPY long name"
    assert by_ticker["SPY"].change_pct == 1.5


async def test_missing_size_is_none_and_name_falls_back(service, yf):
    short = _quote("SHRT", shortName="Short name")
    del short["longName"]
    bare = _quote("BARE")
    del bare["longName"]
    yf.stocks = [short, bare]

    by_ticker = {a.ticker: a for a in (await service.get_trending()).items}

    assert by_ticker["SHRT"].name == "Short name"
    assert by_ticker["BARE"].name == "BARE"
    assert by_ticker["BARE"].size is None


@pytest.mark.parametrize("field", ["symbol", "regularMarketPrice", "regularMarketVolume", "regularMarketChangePercent"])
async def test_quote_missing_a_required_field_is_skipped(service, yf, field):
    broken = _quote("BROKEN")
    del broken[field]
    yf.stocks = [broken, _quote("GOOD")]

    result = await service.get_trending()

    assert sorted(a.ticker for a in result.items) == ["GOOD", "SPY"]


@pytest.mark.parametrize(
    "field, value",
    [
        ("regularMarketPrice", float("nan")),
        ("regularMarketPrice", "n/a"),
        ("regularMarketChangePercent", float("inf")),
        ("regularMarketVolume", float("nan")),
        ("regularMarketVolume", 0),  # before the open: nothing to rank by
    ],
)
async def test_quote_with_an_unusable_value_is_skipped(service, yf, field, value):
    yf.stocks = [_quote("BROKEN") | {field: value}, _quote("GOOD")]

    result = await service.get_trending()

    assert sorted(a.ticker for a in result.items) == ["GOOD", "SPY"]


async def test_fractional_volume_and_unusable_size_do_not_fail_the_list(service, yf):
    yf.stocks = [_quote("ODD", volume=1000.5, marketCap=float("nan"))]

    by_ticker = {a.ticker: a for a in (await service.get_trending()).items}

    assert by_ticker["ODD"].volume == 1000
    assert by_ticker["ODD"].size is None


async def test_pool_with_no_volume_keeps_the_last_good_list(service, yf, clock):
    good = await service.get_trending()
    yf.stocks = [_quote("AAPL", volume=0)]
    clock.advance(31)

    result = await service.get_trending()

    assert result.stale is True
    assert result.items == good.items


async def test_screens_with_the_agreed_filters(service, yf):
    await service.get_trending()

    calls = {c.pool: c for c in yf.calls}
    assert calls["stock"].query == {
        "operator": "AND",
        "operands": [
            {"operator": "EQ", "operands": ["region", "us"]},
            {"operator": "GTE", "operands": ["intradaymarketcap", 50_000_000_000]},
        ],
    }
    assert calls["etf"].query == {
        "operator": "AND",
        "operands": [
            {"operator": "EQ", "operands": ["region", "us"]},
            {"operator": "GTE", "operands": ["fundnetassets", 1_000_000_000]},
        ],
    }
    for call in calls.values():
        assert call.kwargs == {"sortField": "dayvolume", "sortAsc": False, "size": 50}


async def test_success_is_cached_for_30_seconds(service, yf, clock):
    first = await service.get_trending()
    clock.advance(29)
    assert await service.get_trending() is first
    assert len(yf.calls) == 2

    clock.advance(2)
    await service.get_trending()
    assert len(yf.calls) == 4


async def test_concurrent_requests_make_one_round_trip(service, yf):
    yf.gate = threading.Event()

    requests = [asyncio.create_task(service.get_trending()) for _ in range(3)]
    await asyncio.sleep(0.05)
    yf.gate.set()
    results = await asyncio.gather(*requests)

    assert len(yf.calls) == 2
    assert results[0] is results[1] is results[2]


@pytest.mark.parametrize("failing", ["stock_error", "etf_error"])
async def test_either_pool_failing_serves_the_last_good_list_as_stale(service, yf, clock, failing):
    good = await service.get_trending()
    setattr(yf, failing, RuntimeError("Yahoo down"))
    clock.advance(31)

    result = await service.get_trending()

    assert result.stale is True
    assert result.items == good.items
    assert result.fetched_at == good.fetched_at


async def test_empty_pool_counts_as_a_failure(service, yf):
    yf.etfs = []

    with pytest.raises(TrendingUnavailable):
        await service.get_trending()


async def test_pool_with_no_usable_rows_keeps_the_last_good_list(service, yf, clock):
    good = await service.get_trending()
    renamed = _quote("AAPL")
    renamed["volume"] = renamed.pop("regularMarketVolume")  # Yahoo changes a field name
    yf.stocks = [renamed]
    clock.advance(31)

    result = await service.get_trending()

    assert result.stale is True
    assert result.items == good.items


async def test_failure_with_no_good_result_raises(service, yf):
    yf.stock_error = RuntimeError("Yahoo down")

    with pytest.raises(TrendingUnavailable):
        await service.get_trending()


async def test_no_retry_during_the_cooldown_then_recovers(service, yf, clock):
    yf.stock_error = RuntimeError("Yahoo down")
    with pytest.raises(TrendingUnavailable):
        await service.get_trending()

    clock.advance(4)
    with pytest.raises(TrendingUnavailable):
        await service.get_trending()
    assert len(yf.calls) == 2

    yf.stock_error = None
    clock.advance(2)
    assert (await service.get_trending()).stale is False
    assert len(yf.calls) == 4


async def test_stale_list_is_served_without_a_call_during_the_cooldown(service, yf, clock):
    await service.get_trending()
    yf.etf_error = RuntimeError("Yahoo down")
    clock.advance(31)
    await service.get_trending()

    clock.advance(4)
    result = await service.get_trending()

    assert result.stale is True
    assert len(yf.calls) == 4


async def test_hung_call_times_out(service, yf, monkeypatch):
    monkeypatch.setattr(trending, "_YFINANCE_TIMEOUT_SECONDS", 0.05)
    yf.gate = threading.Event()

    try:
        with pytest.raises(TrendingUnavailable):
            await service.get_trending()
    finally:
        yf.gate.set()  # let the abandoned executor threads finish
