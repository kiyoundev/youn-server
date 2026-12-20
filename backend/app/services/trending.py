"""Popular assets (issue #30): the ten large US stocks and ETFs with the most
money traded, from Yahoo's screener, with a short shared cache and a
last-known-list fallback."""

import asyncio
import logging
import math
import time
from datetime import datetime, timezone
from typing import Literal

import yfinance

from app.schemas.market import TrendingAsset, TrendingResponse

_log = logging.getLogger(__name__)

_TTL_SECONDS = 30
# A failed refresh is reused this long, so requests queued behind it do not
# each wait out their own timeout against a source that just failed.
_FAILURE_TTL_SECONDS = 5
# The executor thread cannot be cancelled and runs on until yfinance gives up.
_YFINANCE_TIMEOUT_SECONDS = 5
# Yahoo can only sort by share volume, so the dollar-volume leaders sit well
# below the top of its order.
_POOL_SIZE = 50
_TOP_N = 10
_MIN_STOCK_MARKET_CAP = 50_000_000_000
_MIN_ETF_NET_ASSETS = 1_000_000_000


class TrendingUnavailable(Exception):
    """Yahoo failed and there is no earlier list to fall back on."""


def _is_number(value: object) -> bool:
    """A real, finite number. NaN would sort arbitrarily and cannot be sent as JSON."""
    return isinstance(value, (int, float)) and math.isfinite(value)


def _to_asset(quote: dict, asset_type: Literal["stock", "etf"]) -> TrendingAsset | None:
    """One screener quote as a row, or None if a field the row needs is missing
    or unusable. No volume counts as unusable: there is nothing to rank by."""
    ticker = quote.get("symbol")
    price = quote.get("regularMarketPrice")
    volume = quote.get("regularMarketVolume")
    change_pct = quote.get("regularMarketChangePercent")
    if not ticker or not all(map(_is_number, (price, volume, change_pct))) or volume < 1:
        return None
    volume = int(volume)
    size = quote.get("marketCap" if asset_type == "stock" else "netAssets")
    return TrendingAsset(
        ticker=ticker,
        name=quote.get("longName") or quote.get("shortName") or ticker,
        price=price,
        change_pct=change_pct,
        volume=volume,
        dollar_volume=price * volume,
        size=size if _is_number(size) else None,
        asset_type=asset_type,
    )


class TrendingService:
    """Meant to be created once in lifespan and shared by every request, so the
    cache and lock can live on the instance. There is one list, so one lock."""

    def __init__(self) -> None:
        self._result: TrendingResponse | None = None  # None after a failure with nothing to fall back on
        self._expires_at = 0.0
        self._last_good: TrendingResponse | None = None
        self._lock = asyncio.Lock()

    async def get_trending(self) -> TrendingResponse:
        """The current list, at most _TOP_N rows, highest dollar volume first.

        A fresh result (good or failed) is returned without a network call.
        Otherwise one caller refreshes while the rest wait on the lock. After a
        failed refresh the last good list is served with stale=True, keeping its
        original fetched_at. Raises TrendingUnavailable if there never was one."""
        if time.monotonic() < self._expires_at:
            return self._cached()

        async with self._lock:
            if time.monotonic() < self._expires_at:  # the caller ahead of us refreshed it
                return self._cached()

            try:
                self._result = self._last_good = await self._fetch()
                ttl = _TTL_SECONDS
            except Exception as exc:  # includes TimeoutError
                _log.warning("trending refresh failed: %r", exc)
                self._result = self._last_good.model_copy(update={"stale": True}) if self._last_good else None
                ttl = _FAILURE_TTL_SECONDS
            self._expires_at = time.monotonic() + ttl
            return self._cached()

    def _cached(self) -> TrendingResponse:
        if self._result is None:
            raise TrendingUnavailable
        return self._result

    async def _fetch(self) -> TrendingResponse:
        """One live refresh. Raises if either pool fails or yields no usable
        row (empty, or Yahoo renamed a field): ranking one pool alone would
        silently skew the list."""
        stocks = yfinance.EquityQuery("and", [
            yfinance.EquityQuery("eq", ["region", "us"]),
            yfinance.EquityQuery("gte", ["intradaymarketcap", _MIN_STOCK_MARKET_CAP]),
        ])
        etfs = yfinance.ETFQuery("and", [
            yfinance.ETFQuery("eq", ["region", "us"]),
            yfinance.ETFQuery("gte", ["fundnetassets", _MIN_ETF_NET_ASSETS]),
        ])
        # return_exceptions so a second failure is not left unretrieved
        pools = await asyncio.gather(self._screen(stocks), self._screen(etfs), return_exceptions=True)

        assets: dict[str, TrendingAsset] = {}
        for asset_type, quotes in zip(("stock", "etf"), pools):
            if isinstance(quotes, BaseException):
                raise quotes
            usable = [a for a in (_to_asset(q, asset_type) for q in quotes) if a is not None]
            if not usable:
                raise LookupError(f"no usable rows in the {asset_type} screen")
            assets.update((a.ticker, a) for a in usable)

        ranked = sorted(assets.values(), key=lambda a: a.dollar_volume, reverse=True)
        return TrendingResponse(items=ranked[:_TOP_N], stale=False, fetched_at=datetime.now(timezone.utc))

    async def _screen(self, query) -> list[dict]:
        def _call() -> list[dict]:
            return yfinance.screen(query, sortField="dayvolume", sortAsc=False, size=_POOL_SIZE)["quotes"]

        return await asyncio.wait_for(
            asyncio.get_running_loop().run_in_executor(None, _call),
            _YFINANCE_TIMEOUT_SECONDS,
        )
