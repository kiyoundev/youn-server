# #10.6: Implementation

> Do not start before #69 step 1 (`MarketDetailsService`) exists; the quotes batch depends on it.

## Steps

### 1. Data layer
- [ ] `StarredTicker` model + `0022_starred_tickers` migration (unique `ticker`); register in `models/__init__.py`
- [ ] Schemas: `StarredTickerCreate` (strip, upper, regex, optional `name` ≤120 chars) / `StarredTickerResponse` (with `name`)
- [ ] Tests (TDD): create stores upper-cased; `avgo.to` and `AVGO.TO` are the same entry (409); `AVGO` and `AVGO.TO` coexist; list order; delete 204/404; malformed → 422

### 2. API
- [ ] `api/watchlist.py` GET/POST/DELETE (stock-alerts pattern, `IntegrityError` → 409); include router with `verify_api_key` in `main.py`
- [ ] `services/quotes.py` + `GET /api/market/quotes`: dedupe, ≤50, semaphore-bounded concurrent per-ticker build, `failed` list
- [ ] Tests: all good; one unknown ticker lands in `failed` and the rest return; no previous close → `change_pct` null; Toronto ticker uses CAD price source; 5 s timeout → `failed`; 422 on empty and 51 tickers; per-ticker cache means a repeat call makes no new Yahoo request

### 3. Frontend: star
- [ ] `lib/api/watchlist.ts` (`getWatchlist`, `starTicker`, `unstarTicker`, `WATCHLIST_KEY`); quotes client in `lib/api/market.ts`
- [ ] Ticker page: `useSWR(WATCHLIST_KEY)`; `starred = list.find(t => t.ticker === ticker.toUpperCase())`; click calls star/unstar (star sends `name` from the loaded details) then `mutate(WATCHLIST_KEY)`; button disabled while loading or in flight; 409 → refresh; error toast otherwise. Remove the mock seed and `stockWatchlistData` import there

### 4. Frontend: tile
- [ ] Extract `components/tiles/watchlist-stocks-tile.tsx` from `portfolio/page.tsx:353-405`; keep the current container, row layout and "+" header button untouched
- [ ] Rows: `TickerLogo` (currency from the quote), ticker, badge from `asset_type` (hidden when null), price as `fmtPrice(price, currency)`, change as `+2.75% ($9.03)` with the existing colour rule; `Link` to `/market/${encodeURIComponent(ticker)}`
- [ ] `failed` tickers render as a muted row ("Price unavailable") that still links; empty list shows the empty state; list/quote load error shows "Couldn't load watchlist."; spinner while loading
- [ ] SWR: watchlist + quotes, `refreshInterval: POLL_INTERVAL_MS`; quotes key changes with the list so a star/unstar updates the tile immediately
- [ ] Remove `stockWatchlistData` from `portfolio/page.tsx`; delete it from `mock-portfolio.ts` if `nav.tsx` is its only user (leave nav's use for #80)

### 5. Testing & Validation
- [ ] Manual (user): star AAPL → tile row appears; reload → star still filled; star AVGO and AVGO.TO separately; unstar from the page → row disappears; star a ticker with no alert; alert-only ticker not shown; hand-typed bad symbol URL → star works, tile shows "Price unavailable"
- [ ] Network tab: one `/quotes` call for the whole tile; no `X-API-Key` in `/api/proxy/watchlist*`
- [ ] Full backend suite, `npx tsc --noEmit`, `npm run lint`

### 6. Cleanup and docs
- [ ] `.doc/api.md`, `.doc/database.md`, `.doc/frontend.md`; move #10.6 to `issues_completed.md`; note in #80 that "+" opens the add dialog and that the nav `trackedTickers` filter goes away
