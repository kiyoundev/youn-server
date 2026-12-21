# #69: Ticker Detail Page — Wire All Real Data (incl. #46 news)

## PR / Branch
- **Branch:** `feature/69-ticker-detail-page-real-data` (project works on `main`; no branch is cut)
- **PR Title:** `main | feature - 69 - Ticker detail page real data`

## Task Status
| Step | Status | File |
|------|--------|------|
| Context & Planning | ✅ Done | [context.md](context.md) |
| Schema & API Contract | ⬜ Not started | [schema.md](schema.md) |
| Implementation | ⬜ Not started | [implementation.md](implementation.md) |
| Challenges | ⬜ Not started | [challenges.md](challenges.md) |
| Review | ⬜ Not started | [review.md](review.md) |

## Success Criteria
- [ ] `/market/AVGO` is the US listing, `/market/AVGO.TO` the Toronto one; every link into the page (Holdings, Popular Assets, nav search, alerts) uses the Yahoo symbol, and a CAD holding stored bare as `AVGO` links to `/market/AVGO.TO`
- [ ] Header name, price, change, Market details, Financials, About and the Dividends panel come from `GET /api/market/{ticker}/details`; nothing on the page reads `lib/mock-market.ts` any more
- [ ] Header price comes from `PriceService` (same number as Holdings); `.info` price is used only when `PriceService` has none
- [ ] Fields Yahoo does not return (ANT: P/E; SPY: market cap → net assets; AVGO.TO: about, bid/ask size) are hidden, not shown as 0 or blank; the Dividends panel is hidden for non-payers
- [ ] Position card shows the real position for exactly this listing (shares, allocation, price, value, all-time return); 1D return = (price − previous close) × shares; no card when the listing is not held
- [ ] Recent activity lists this listing's real trades and dividends, newest first; dividend card shows Account, Holdings on record date, Source, Gross dividend rate, divider, Gross amount, Withholding tax (only when a tax row matches), Net amount
- [ ] News section (yfinance, 10 headlines) below About, with an empty state
- [ ] Unknown ticker shows a "not found" state; a Yahoo failure shows an error in the market sections while position and activity still render
- [ ] Quote data refreshes every 30 s; news loads once; `.info` cached 15 s server-side with a 5 s timeout and last-good fallback
- [ ] Unchanged: chart (#23), alerts (#10.4), watchlist star stays #10.6
- [ ] Mock data removed from `lib/mock-market.ts` (types kept only if still imported); `.doc/` updated; #69 moved to `issues_completed.md`

## Estimated Effort
- Backend (details, news, activities routes, services, tests): **4h**
- Frontend (page rewire, new cards, states, links): **3h**
- Manual testing + docs: **1h**
- **Total: ~8h** (matches the issue estimate)
