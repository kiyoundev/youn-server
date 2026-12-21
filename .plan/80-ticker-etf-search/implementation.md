# #80: Implementation

> Order of work: #69 (`listing_symbol`, positions) → #10.6 (watchlist API, star) → #80. The own-ticker section reads both.

## Steps

### 1. Backend: search
- [ ] `TickerSearchService`: normalise query (class-share dot → dash), `wait_for(run_in_executor(Search…), 5)`, filter EQUITY/ETF, CDR rule (Toronto/NEO exchange + `\bCDR\b` in name), exact-symbol-first sort, ≤8, per-query cache (10 min, successes only) + lock; created in lifespan
- [ ] Route `GET /api/market/search` + schemas; 422 on empty/over-long; 503 on failure
- [ ] Tests (TDD): mixed quote types filtered (options/futures/index/mutual fund/crypto dropped); `zzzz`-style input → `[]`; CDR row gets `CDR`, a US ETF `ETF`, a Toronto ETF (`VFV.TO`) `ETF`; exact match moves first (`avgo` → AVGO first); `BRK.B` sent as `BRK-B` and matches; timeout → 503; failure not cached; cache hit makes no second Yahoo call; name falls back from `longname` to `shortname`

### 2. Backend: names
- [ ] `PositionResponse.name` from the latest ledger row for the symbol (tests: with name, without)
- [ ] Confirm `starred_tickers.name` and `POST` `name` landed in #10.6 (tests live there)

### 3. Frontend: shared search
- [ ] `lib/api/market.ts`: `searchTickers`; `name` on `Position` and `StarredTicker` types
- [ ] `components/ticker-search.tsx`: cmdk with `shouldFilter={false}`; own-ticker section filtered locally (symbol prefix or name substring, case-insensitive) from positions (`listing_symbol`, `name`, `asset_type`) + starred (`ticker`, `name`), de-duplicated by symbol; Search Results from the route with own tickers removed; debounce ~250 ms; star at each row's right from the watchlist list; loading, "No match for X" and error rows; Enter waits while a request is in flight
- [ ] `mode="navigate"`: select pushes `/market/{encodeURIComponent(symbol)}` and clears/collapses; star display-only
- [ ] `mode="toggle-watchlist"`: select calls `starTicker({ticker, name})` or `unstarTicker(id)` then `mutate(WATCHLIST_KEY)`; stays open; in-flight rows show a spinner and ignore a second Enter

### 4. Frontend: nav and dialog
- [ ] `nav.tsx`: replace the inline Command with `<TickerSearch mode="navigate">`, keep the expand/collapse animation, Escape, blur and the CSV upload button; drop the mock imports
- [ ] `add-to-watchlist-dialog.tsx` (`ui/dialog`): title "Add to Watchlist", `<TickerSearch mode="toggle-watchlist" autoFocus>` with the dropdown inline; Escape and click-outside close; `watchlist-stocks-tile.tsx` "+" opens it
- [ ] Delete `mockTickerDirectory` and `stockWatchlistData` from `mock-portfolio.ts`

### 5. Testing & Validation
- [ ] Manual (user): `apple`, `AAPL`, `avgo` (AVGO first, AVGO.TO shows CDR / Toronto), `vfv`, `brk.b`, `zzzz` (No match + Enter does nothing), typing fast, Yahoo offline (own tickers still listed, error row for results), hold/starred tickers listed first with names, "+" dialog star/unstar without closing, Esc and outside click return to `/portfolio`, tile updates behind the dialog
- [ ] Network tab: one `/search` per settled query; none while the box is empty
- [ ] Full backend suite, `npx tsc --noEmit`, `npm run lint`

### 6. Cleanup and docs
- [ ] `.doc/api.md` (`/search`, `name` fields), `.doc/frontend.md` (Nav row, new components), move #80 to `issues_completed.md`
