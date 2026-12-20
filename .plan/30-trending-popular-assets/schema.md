# #30: Schema & API Contract

## API Routes

### `GET /api/market/trending`
- **Handler:** `backend/app/api/market.py` (`get_trending`, dependency `get_trending_service` reading `request.app.state.trending`)
- **Auth:** existing `verify_api_key` on `market.router`; the browser reaches it through the catch-all proxy `/api/proxy/market/trending`
- **Request:** no parameters. One blended list, not filterable by category.
- **Response:** `TrendingResponse`, rows already ranked by `dollar_volume` descending, at most 10
- **Error cases:**
  - Yahoo fails and a good result exists → 200 with the last list and `stale: true`
  - Yahoo fails and no good result has ever existed → 503 `{"detail": "Popular assets unavailable"}`
  - Either pool failing, or yielding no usable row, counts as a failure (one half alone would silently skew the ranking)
  - A failure is cached 5 s: within it the stale list or 503 is returned without calling Yahoo
  - A successful fetch with fewer than 10 rows (quiet pre-market) → 200 with fewer rows; the frontend renders what it gets

## Query contract (yfinance 1.9.0)
```python
stocks = EquityQuery("and", [
    EquityQuery("eq",  ["region", "us"]),
    EquityQuery("gte", ["intradaymarketcap", 50_000_000_000]),
])
etfs = ETFQuery("and", [
    ETFQuery("eq",  ["region", "us"]),
    ETFQuery("gte", ["fundnetassets", 1_000_000_000]),
])
yf.screen(stocks, sortField="dayvolume", sortAsc=False, size=50)
yf.screen(etfs,   sortField="dayvolume", sortAsc=False, size=50)
```
- Yahoo's order is only roughly by volume and always by **shares**; the service ignores it and re-sorts the merged 100 rows by `price × volume`.
- Quote fields read: `symbol`, `shortName`/`longName`, `regularMarketPrice`, `regularMarketChangePercent`, `regularMarketVolume`, `marketCap` (stocks), `netAssets` (ETFs), `quoteType`.
- A quote missing symbol, price, change % or volume, with a non-finite or non-numeric value, or with no volume, is skipped, not zeroed.

## TypeScript Interfaces
```typescript
// frontend/src/lib/api/market.ts — mirrors backend/app/schemas/market.py, snake_case on the wire
export type TrendingAssetType = "stock" | "etf";

export interface TrendingAsset {
  ticker: string;
  name: string;
  price: number;            // USD
  change_pct: number;       // regularMarketChangePercent, e.g. 1.23 means +1.23%
  volume: number;           // shares traded in the current session
  dollar_volume: number;    // price * volume, the ranking key
  size: number | null;      // market cap for a stock, net assets (AUM) for an ETF
  asset_type: TrendingAssetType;
}

export interface TrendingResponse {
  items: TrendingAsset[];   // at most 10, ranked by dollar_volume desc
  stale: boolean;           // true when Yahoo failed and this is the last good list
  fetched_at: string;       // ISO datetime of the Yahoo fetch this list came from
}
```

## Pydantic models (`backend/app/schemas/market.py`)
```python
class TrendingAsset(BaseModel):
    ticker: str
    name: str
    price: float
    change_pct: float
    volume: int
    dollar_volume: float
    size: float | None
    asset_type: Literal["stock", "etf"]

class TrendingResponse(BaseModel):
    items: list[TrendingAsset]
    stale: bool
    fetched_at: datetime
```
One `size` field instead of `market_cap` + `total_assets`: the card has one size figure, labelled `Cap` or `AUM` by `asset_type`. (The original spec had two nullable fields; dropped as redundant.)

## External API Contracts
- **Yahoo Finance screener via yfinance 1.9.0** — unofficial, no key. Quotes are real-time (`exchangeDataDelayedBy: 0` seen on `most_actives`). Rate limits are unpublished, which is why the result is cached 30 s server-side and shared. No Finnhub calls.
