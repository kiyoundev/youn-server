# #30: Implementation

## Steps

### 1. yfinance bump (its own commit, so it can be reverted alone)
- [ ] `backend/requirements.txt`: `yfinance>=0.2,<0.3` → `yfinance==1.9.0`; add a one-line comment saying why it is exact (same style as the `patchright` pin) and that `ETFQuery` needs ≥ 1.3
- [ ] Run the backend suite in the real base image (`mcr.microsoft.com/playwright/python:v1.62.0-jammy`, Python 3.10, needs a dummy `DATABASE_URL`); expect the same result as before the bump (929 passed, 1 known failure `test_communicate_with_timeout_kills_process_on_hang`, which also fails on 0.2.66)
- [ ] Re-run the live smoke (`fast_info` last_price/currency/quote_type for `AVGO.TO`/`AAPL`/`SPY`, `.info["shortName"]`, `history()` for all 7 ranges incl. the YTD `start=` call) and compare with 0.2.66; only float rounding differences are acceptable
- [ ] Commit: `Make: bump yfinance to 1.9.0 for ETFQuery`

### 2. Backend service (`app/services/trending.py`)
- [ ] `TrendingService`: `_cache` (result, expires_at), `_last_good`, one `asyncio.Lock` for single-flight refresh, TTL 30 s
- [ ] `_screen(query, sort)` runs blocking `yf.screen` in an executor with `asyncio.wait_for` (reuse the 5 s timeout convention; both pools fetched concurrently with `asyncio.gather`)
- [ ] `_to_asset(quote, asset_type)`: map fields per `schema.md`; skip quotes missing price or volume; `size` = `marketCap` for stocks, `netAssets` for ETFs
- [ ] Merge, de-duplicate by ticker, sort by `dollar_volume` desc, slice to 10
- [ ] On any pool failure: serve `_last_good` with `stale=True`; if none, raise a `TrendingUnavailable` the route maps to 503; log a warning once per failure, no traceback spam
- [ ] Do not cache a failure as fresh: the next request after a failure retries Yahoo (the lock keeps that to one in-flight call)

### 3. Schema, route, wiring
- [ ] `TrendingAsset`, `TrendingResponse` in `app/schemas/market.py`
- [ ] `GET /api/market/trending` in `app/api/market.py` with `summary`/`description` in the style of the history route; `get_trending_service` dependency
- [ ] `app.state.trending = TrendingService()` in `app/main.py` lifespan next to `asset_types`

### 4. Backend tests (tests-first, mock `yf.screen`, no network)
- [ ] Ranking: a high-priced low-share-volume stock outranks a cheap high-share-volume ETF (the AAPL-vs-SOXL case); result is sorted by `dollar_volume` and capped at 10
- [ ] Mixed pools: ETF row has `size == netAssets`, stock row has `size == marketCap`; `asset_type` is right on both
- [ ] The two screener calls are built with the agreed filters and `size=50`, `sortField="dayvolume"` (assert on the query dicts)
- [ ] A quote missing price/volume is dropped; fewer than 10 rows is returned as is
- [ ] Cache: a second call within 30 s makes no `yf.screen` call; after expiry it does
- [ ] Single-flight: concurrent calls at expiry make one screener round trip per pool
- [ ] Failure with a prior good result → `stale=True`, same items; failure with none → `TrendingUnavailable`
- [ ] Either pool failing counts as a failure even if the other succeeded
- [ ] Route: 200 shape, 503 body, and that `/api/market/trending` is not swallowed by `/api/market/{ticker}/history`

### 5. Frontend
- [ ] `lib/api/market.ts`: `TrendingAsset`, `TrendingResponse`, `getTrending()` via `request<TrendingResponse>("/api/proxy/market/trending")`
- [ ] Move `fmtCompact` out of `portfolio/page.tsx` into `lib/format.ts` (the tile needs it too; page.tsx keeps importing it)
- [ ] `components/tiles/popular-assets-tile.tsx`: `useSWR` with `POLL_INTERVAL_MS`; columns: asset (`TickerLogo` + ticker + name, whole row a link to `/market/${encodeURIComponent(ticker)}`), type badge (`Stock`/`ETF`), price (USD), change % (success/error colour, signed), size (compact), volume (compact shares), $ volume (compact)
- [ ] States: skeleton/loading, error ("Couldn't load popular assets."), stale note ("Couldn't refresh. Showing the last data." — same wording and placement as the Holdings tile), empty list ("No popular assets right now.")
- [ ] `portfolio/page.tsx`: delete `POPULAR_ASSET_TICKERS`, `popularAssetsApi`, `canScrollPrev/Next` and their effect, the carousel markup and now-unused imports (`Carousel*`, `mockMarketDetails` if nothing else uses it); mount `<PopularAssetsTile />` in the same card slot

### 6. Testing & Validation
- [ ] Manual: `/portfolio` shows 10 rows, sorted by $ volume desc, mixed Stock/ETF badges, real logos (fallback text box when a logo 404s)
- [ ] Manual: compare the top rows against a live `yf.screen` run in a shell
- [ ] Manual: clicking a row opens `/market/[ticker]`
- [ ] Manual: stop network / block Yahoo after one good load → stale note appears, rows stay; first load with Yahoo blocked → error state, not a crash
- [ ] Manual: no `POPULAR_ASSET_TICKERS`, mock tickers or carousel arrows remain on the rendered page
- [ ] Manual: load the page before US market open and after close; record how many rows come back and whether `volume` is sensible (see challenges.md #2)
- [ ] Edge: a ticker whose name is missing falls back to the ticker text

### 7. Docs & Cleanup
- [ ] Rewrite `.doc/issues.md` #30 to match what shipped (ETFQuery instead of a curated list, dollar-volume ranking, 50-per-pool, no Finnhub/news, `size` field); tick its acceptance criteria; mark ✅ in the tracker and feature index; move the write-up to `issues_completed.md`
- [ ] Log two new issues in `.doc/issues.md`: (a) `/market/[ticker]` header numbers are hash-generated mock data for most tickers; (b) replace deprecated `Ticker.fast_info` in `prices.py` and `asset_types.py`
- [ ] Update `.doc/api.md` with the new route
- [ ] Remove any debug logging; run `backend/.venv/bin/python -m pytest tests -q` (or the container equivalent) and `npm run lint` in `frontend/`
