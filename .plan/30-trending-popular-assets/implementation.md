# #30: Implementation

## Steps

### 1. yfinance bump (its own commit, so it can be reverted alone)
- [x] `backend/requirements.txt`: `yfinance>=0.2,<0.3` → `yfinance==1.9.0`; add a one-line comment saying why it is exact (same style as the `patchright` pin) and that `ETFQuery` needs ≥ 1.3
- [x] Run the backend suite in the real base image (`mcr.microsoft.com/playwright/python:v1.62.0-jammy`, Python 3.10, needs a dummy `DATABASE_URL`); expect the same result as before the bump (929 passed, 1 known failure `test_communicate_with_timeout_kills_process_on_hang`, which also fails on 0.2.66)
- [x] Re-run the live smoke (`fast_info` last_price/currency/quote_type for `AVGO.TO`/`AAPL`/`SPY`, `.info["shortName"]`, `history()` for all 7 ranges incl. the YTD `start=` call) and compare with 0.2.66; only float rounding differences are acceptable
- [x] Commit: `Bump: yfinance to 1.9.0 for ETFQuery` (`bf6c68f`)

### 2. Backend service (`app/services/trending.py`)
- [x] `TrendingService`: `_cache` (result, expires_at), `_last_good`, one `asyncio.Lock` for single-flight refresh, TTL 30 s
- [x] `_screen(query, sort)` runs blocking `yf.screen` in an executor with `asyncio.wait_for` (reuse the 5 s timeout convention; both pools fetched concurrently with `asyncio.gather`)
- [x] `_to_asset(quote, asset_type)`: map fields per `schema.md`; skip quotes missing price or volume; `size` = `marketCap` for stocks, `netAssets` for ETFs
- [x] Merge, de-duplicate by ticker, sort by `dollar_volume` desc, slice to 10
- [x] On any pool failure: serve `_last_good` with `stale=True`; if none, raise a `TrendingUnavailable` the route maps to 503; log a warning once per failure, no traceback spam
- [x] Cache a failure for 5 s, like `PriceService`: within it, serve the stale list (or raise `TrendingUnavailable`) without calling Yahoo

### 3. Schema, route, wiring
- [x] `TrendingAsset`, `TrendingResponse` in `app/schemas/market.py`
- [x] `GET /api/market/trending` in `app/api/market.py` with `summary`/`description` in the style of the history route; `get_trending_service` dependency
- [x] `app.state.trending = TrendingService()` in `app/main.py` lifespan next to `asset_types`

### 4. Backend tests (tests-first, mock `yf.screen`, no network)
- [x] Ranking: a high-priced low-share-volume stock outranks a cheap high-share-volume ETF (the AAPL-vs-SOXL case); result is sorted by `dollar_volume` and capped at 10
- [x] Mixed pools: ETF row has `size == netAssets`, stock row has `size == marketCap`; `asset_type` is right on both
- [x] The two screener calls are built with the agreed filters and `size=50`, `sortField="dayvolume"` (assert on the query dicts)
- [x] A quote missing price/volume is dropped; fewer than 10 rows is returned as is
- [x] Cache: a second call within 30 s makes no `yf.screen` call; after expiry it does
- [x] Single-flight: concurrent calls at expiry make one screener round trip per pool
- [x] Failure with a prior good result → `stale=True`, same items; failure with none → `TrendingUnavailable`
- [x] Either pool failing counts as a failure even if the other succeeded
- [x] Cooldown: within 5 s of a failure no `yf.screen` call is made; after it, Yahoo is retried
- [x] Route: 200 shape, 503 body, and that `/api/market/trending` is not swallowed by `/api/market/{ticker}/history`

### 5. Frontend
- [x] `lib/api/market.ts`: `TrendingAsset`, `TrendingResponse`, `getTrending()` via `request<TrendingResponse>("/api/proxy/market/trending")`
- [x] Move `fmtCompact` out of `portfolio/page.tsx` into `lib/format.ts` (only the tile uses it)
- [x] `components/tiles/popular-assets-tile.tsx`: move the existing carousel here unchanged in design (prev/next arrows, edge fade, 350px cards, View Details button); `useSWR` with `POLL_INTERVAL_MS`; card: 50px `TickerLogo`, ticker + `Stock`/`ETF` badge, full name on its own line below (truncated, full on hover), `Cap` (stock) or `AUM` (ETF) and `Vol`, price (USD), change % and amount (amount derived from price and %)
- [x] `ticker-logo.tsx`: optional `className` so the card can use a 50px box
- [x] States: spinner, error ("Couldn't load popular assets."), empty ("No popular assets right now."); stale (`stale: true`, or a failed poll with old data) → dashed border on every card and an info icon right of the badge with a tooltip "Couldn't refresh. Showing data from <time>."
- [x] `portfolio/page.tsx`: remove `POPULAR_ASSET_TICKERS`, the carousel state, effect and markup, and now-unused imports; mount `<PopularAssetsTile />` in the same card slot

### 6. Testing & Validation
- [x] Manual: `/portfolio` shows 10 cards, sorted by $ volume desc, mixed Stock/ETF badges, real logos (fallback text box when a logo 404s)
- [x] Manual: compare the top rows against a live `yf.screen` run in a shell
- [x] Manual: View Details opens `/market/[ticker]`
- [x] Manual: stop network / block Yahoo after one good load → dashed borders and info icons appear, cards stay; first load with Yahoo blocked → error state, not a crash
- [x] Manual: no mock tickers remain; arrows and edge fade behave as before, and the 30 s refresh does not reset the scroll position
- [x] Manual: load the page before US market open and after close; record how many rows come back and whether `volume` is sensible (see challenges.md #2)
- [x] Edge: a ticker whose name is missing falls back to the ticker text

### 7. Docs & Cleanup
- [x] Rewrite `.doc/issues.md` #30 to match what shipped (ETFQuery instead of a curated list, dollar-volume ranking, 50-per-pool, no Finnhub/news, `size` field); tick its acceptance criteria; mark ✅ in the tracker and feature index; move the write-up to `issues_completed.md`
- [x] Log a new issue in `.doc/issues.md` (the mock data on `/market/[ticker]` is already #69): replace deprecated `Ticker.fast_info` in `prices.py` and `asset_types.py`
- [x] Update `.doc/api.md` with the new route
- [x] Remove any debug logging; run `backend/.venv/bin/python -m pytest tests -q` (or the container equivalent) and `npm run lint` in `frontend/`
