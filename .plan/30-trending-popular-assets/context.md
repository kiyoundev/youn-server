# #30: Context

## Issue Description
A single blended top-10 "Popular Assets" list on `/portfolio` — stocks and ETFs mixed, not two category tabs. Ranking and displayed numbers come from yfinance (free, no key). Original spec: `.doc/issues.md` Issue #30.

### Decisions made while planning (2026-12-17) — these supersede the original write-up
| Topic | Original spec | Decided |
|-------|---------------|---------|
| ETF candidates | Curated static list, one slow `.info` call per ticker, "no query-builder path" | `yfinance` 1.x `ETFQuery` gives a ranked ETF pool in one call; `netAssets` is already in each quote, so no `.info` calls and no curated list. (`ETFQuery` does not exist in 0.2.x.) |
| Ranking metric | Share volume (`dayvolume`) | **Dollar volume** = `regularMarketPrice × regularMarketVolume`. Share volume favours cheap shares and leveraged ETFs and makes mixed ranking unfair. |
| Pool sizes | Stocks `count=25`; ETF full curated list | **50 per pool.** Yahoo can only sort by share volume, so the dollar-volume leaders sit lower in its order (live test 2026-12-17: deepest rank needed was 26, e.g. AMD). |
| Stock filter | Yahoo's built-in `most_actives` (cap ≥ $2B, volume > 5M) | Own `EquityQuery`: US, `intradaymarketcap ≥ $50B`. No volume floor. |
| ETF filter | none | `ETFQuery`: US, `fundnetassets ≥ $1B`. No volume floor. |
| Finnhub | `/stock/profile2` (stocks only) for name/logo + `/company-news` per row | **None.** Name from the yfinance quote, logo from the existing `TickerLogo` (Wealthsimple CDN, text fallback). |
| News | News-link icon per row | **Dropped.** News on the detail page is #46 (open); rows link to `/market/[ticker]`. |
| Layout | Table | **Existing carousel and card design kept**, fed by live data (changed 2026-12-20) |
| Failure | not specified | Last good list with `stale: true`; 503 only when nothing was ever fetched |
| yfinance | `>=0.2,<0.3` | Exact pin `1.9.0`, as the first commit of this issue |

## Component / Route Summary

### Current State
- `frontend/src/app/portfolio/page.tsx:36` — `POPULAR_ASSET_TICKERS = ["AAPL","NVDA","SPY","QQQ"]`, keyed into `mockMarketDetails` (`lib/mock-market.ts`); rendered as a carousel (page.tsx ~299-370) with its own embla state (`popularAssetsApi`, `canScrollPrev/Next` + effect at ~185-210).
- `backend/app/api/market.py` has only `GET /api/market/{ticker}/history`. No trending route, no screener code anywhere.
- `backend/requirements.txt`: `yfinance>=0.2,<0.3` (resolves to 0.2.66 today).
- yfinance is used in three places: `services/prices.py:174` (`fast_info["last_price"|"currency"]`), `services/asset_types.py:43` (`fast_info["quote_type"]`, `.info["shortName"]`), `services/stocks.py:314-316` (`.history(...)`).
- `/market/[ticker]` shows hash-generated mock header numbers for any ticker not in `mockMarketDetails` (price chart is real). Pre-existing; not changed here.

### Target State
- New `TrendingService` (`backend/app/services/trending.py`) built once in lifespan (`app.state.trending`), shared by all requests, owning the 30 s cache, a lock and the last-good result.
- New route `GET /api/market/trending` (`/api/market/trending` and `/api/market/{ticker}/history` differ in path depth, so route order does not matter).
- `/portfolio` renders the Popular Assets carousel from that route, polled at `POLL_INTERVAL_MS` (30 s) with SWR, same convention as the Holdings tile.

## Impact & Risk

### Files Changed
- **`backend/requirements.txt`** — `yfinance==1.9.0` (adds transitive `lxml==6.2.1`; nothing else changes on Python 3.10 aarch64, verified in the real base image 2026-12-17)
- **`backend/app/services/trending.py`** (new) — screener queries, dollar-volume ranking, cache, stale fallback
- **`backend/app/schemas/market.py`** — `TrendingAsset`, `TrendingResponse`
- **`backend/app/api/market.py`** — `GET /api/market/trending`
- **`backend/app/main.py`** — `app.state.trending = TrendingService()`
- **`backend/tests/...`** (new files) — service and route tests
- **`frontend/src/lib/api/market.ts`** — `getTrending()` + types
- **`frontend/src/components/tiles/popular-assets-tile.tsx`** (new) — the carousel tile, moved out of `page.tsx`
- **`frontend/src/app/portfolio/page.tsx`** — move carousel and embla state into the tile, delete the mock list; mount the tile
- **`.doc/issues.md`** — correct the #30 write-up, log follow-up issues

### Dependencies
- **`TickerLogo`** (`components/ui/ticker-logo.tsx`) — reused as is, `currency="USD"`
- **`POLL_INTERVAL_MS`** (`lib/polling.ts`) — the 30 s poll
- **`_YFINANCE_TIMEOUT_SECONDS`** pattern (`services/prices.py`) — same executor + `asyncio.wait_for` shape for blocking yfinance calls
- **`verify_api_key`** — the route is registered under the existing `market.router` include, already key-protected

### New Dependencies
- **`yfinance==1.9.0`** (bump) — required for `ETFQuery` (added in 1.3.0). Pulls `lxml` in as a new transitive dependency.

### Breaking Changes
- yfinance 1.9.0 deprecates `Ticker.fast_info` (a `DeprecationWarning`, still works; verified identical results). Two call sites use it. Left as is here; follow-up issue.
- 1.2.0 made `history()` DataFrames read-only-prone; `stocks.py` only iterates them, so unaffected.
