# #80: Ticker & ETF Search — Real Results Dropdown + Watchlist "+" Dialog

## PR / Branch
- **Branch:** `feature/80-ticker-etf-search` (project works on `main`; no branch is cut)
- **PR Title:** `main | feature - 80 - Ticker and ETF search`

## Task Status
| Step | Status | File |
|------|--------|------|
| Context & Planning | ✅ Done | [context.md](context.md) |
| Schema & API Contract | ⬜ Not started | [schema.md](schema.md) |
| Implementation | ⬜ Not started | [implementation.md](implementation.md) |
| Challenges | ⬜ Not started | [challenges.md](challenges.md) |
| Review | ⬜ Not started | [review.md](review.md) |

## Success Criteria
- [ ] Typing a company name, ticker or ETF name in the nav search shows real Yahoo matches (stocks, ETFs, CDRs only), each row with symbol, full name, badge (`Stock` / `ETF` / `CDR`) and exchange
- [ ] The dropdown has two sections: **Holdings & Watchlist** (your held and starred tickers that match, instant, no network call, each with its full name) above **Search Results** (Yahoo, with anything already in the first section removed)
- [ ] Search Results are sorted exact-symbol-first (case-insensitive; `BRK.B` equals `BRK-B`), then Yahoo's order; options, futures, indexes, mutual funds, money-market and crypto never appear
- [ ] Enter opens the highlighted row; with no results Enter shows "No match for X" and does not navigate; while results load Enter waits
- [ ] Fast typing never shows an older query's results; a Yahoo failure shows an error row while the Holdings & Watchlist section still works
- [ ] Every row shows a star at its right: filled if the ticker is starred; in the nav it is display-only and a click still opens the ticker page
- [ ] The Watchlist tile's "+" opens a dialog with the same search box and two-section dropdown; Enter or a click on a row stars it, and on a starred row un-stars it, without closing; Escape or a click outside closes it and returns to `/portfolio`
- [ ] The tile behind the dialog updates as tickers are starred
- [ ] `mockTickerDirectory` and the mock `stockWatchlistData` use in `nav.tsx` are gone
- [ ] Search never calls Finnhub

## Estimated Effort
- Backend (search route + service, positions `name`, tests): **1.5h**
- Frontend (shared search component, nav rewrite, add dialog, states): **3.5h**
- Manual testing + docs: **0.5h**
- **Total: ~5.5h** (issue said ~4h after adding the "+" dialog; +1.5h for the shared component, own-ticker section with names and star state)
