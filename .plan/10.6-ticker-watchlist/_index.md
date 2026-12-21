# #10.6: Ticker Watchlist (Star, Persisted)

> Re-scoped during planning (2026-12-20). The issue text dates from 2026-08 and predates `PriceService`, `AssetTypeService`, `TickerLogo`, #30 and #69's Yahoo-symbol URLs. It validated tickers with Finnhub (rejects every `.TO` ticker) and sourced % change from Finnhub's `dp` field (US only). Both are replaced below; see `context.md`.

## PR / Branch
- **Branch:** `feature/10.6-ticker-watchlist` (project works on `main`; no branch is cut)
- **PR Title:** `main | feature - 10.6 - Ticker watchlist (star, persisted)`

## Task Status
| Step | Status | File |
|------|--------|------|
| Context & Planning | ✅ Done | [context.md](context.md) |
| Schema & API Contract | ⬜ Not started | [schema.md](schema.md) |
| Implementation | ⬜ Not started | [implementation.md](implementation.md) |
| Challenges | ⬜ Not started | [challenges.md](challenges.md) |
| Review | ⬜ Not started | [review.md](review.md) |

## Success Criteria
- [ ] Starring a ticker on `/market/[ticker]` persists across reload; the star fills from the real list, not local state
- [ ] The star is per listing: starring `AVGO` does not fill the star on `AVGO.TO`, and the tile shows each in its own currency
- [ ] `POST /api/watchlist` accepts any well-formed Yahoo symbol (no network call), stores it upper-cased, returns 409 on a duplicate and 422 on a malformed symbol
- [ ] `DELETE /api/watchlist/{id}` unstars (204, 404 if unknown); `GET /api/watchlist` lists all starred tickers in the order they were starred
- [ ] `/portfolio`'s Watchlist tile lists exactly the starred tickers, with `TickerLogo`, ticker, real Stock/ETF/CDR badge, price + currency, and % change with dollar amount; the mock `stockWatchlistData` is gone from the page
- [ ] Tile price equals the price Holdings and the ticker page header show (`PriceService`); % change = (price − Yahoo previous close) / previous close
- [ ] One batch call serves the whole tile (no N-per-ticker requests); a ticker that fails appears as an "unavailable" row, not dropped, and does not block the others
- [ ] Un-starring on the ticker page removes the tile row without a page reload; an empty list shows "No starred tickers yet"
- [ ] A ticker with an active `StockAlert` but not starred is not in the tile; a starred ticker with no alert appears normally
- [ ] `X-API-Key` never appears in the browser for `/api/proxy/watchlist*`
- [ ] The tile's "+" is unchanged here; the dialog behind it is added in #80
- [ ] Blocked by #69: the quotes batch reuses #69's cached `.info` service for previous close

## Estimated Effort
- Backend (model, migration, CRUD route, quotes batch, tests): **1.5h**
- Frontend (star wiring, tile rewrite, states): **1.25h**
- Manual testing + docs: **0.25h**
- **Total: ~3h** (was ~2h; +1h for the real-data tile: logo, currency, previous-close change, failed rows)
