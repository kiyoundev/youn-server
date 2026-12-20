# #30: Trending/Popular Assets (Portfolio)

## PR / Branch
- **Branch:** `feature/30-trending-popular-assets`
- **PR Title:** `main | feature - 30 - Trending popular assets`

## Task Status
| Step | Status | File |
|------|--------|------|
| Context & Planning | ✅ Done | [context.md](context.md) |
| Schema & API Contract | ✅ Done | [schema.md](schema.md) |
| Implementation | ✅ Done | [implementation.md](implementation.md) |
| Challenges | ✅ Done | [challenges.md](challenges.md) |
| Review | ✅ Done | [review.md](review.md) |

## Success Criteria
- [x] `yfinance` is bumped to an exact `1.9.0` pin as its own first commit; the backend test suite is unchanged (same pass count as before) and the live smoke script shows the same `fast_info` / `history` / `.info` results as 0.2.66
- [x] `GET /api/market/trending` returns 10 rows: stocks and ETFs pooled, ranked by dollar volume (price × share volume), highest first
- [x] Stock pool = US, market cap ≥ $50B; ETF pool = US, net assets ≥ $1B; each fetched with `size=50`, sorted by `dayvolume`, merged and re-sorted by us
- [x] Each row carries ticker, name, price, change %, share volume, dollar volume, size (market cap for a stock, net assets for an ETF) and `asset_type`
- [x] The ranked result is cached 30 s server-side and shared by all clients; concurrent expiries make one Yahoo round trip
- [x] If Yahoo fails after a good result exists, the last good list is served with `stale: true`; if no good result has ever existed the route answers 503
- [x] `/portfolio`'s Popular Assets carousel keeps its card design and is fed by this route (`POPULAR_ASSET_TICKERS` and the mock lookup removed); stale data shows a dashed border and info tooltip; distinct loading / error states
- [x] Rows show a real logo via `TickerLogo` and link to `/market/[ticker]`
- [x] No Finnhub calls are made by this feature, and no news column exists (news is #46)
- [x] `.doc/issues.md` #30 write-up is corrected to match what shipped; the detail-page mock data is tracked in #69 and a follow-up for the `fast_info` deprecation is logged

## Estimated Effort
- Version bump + verification: **0.5h**
- Backend (service, schema, route, tests): **2h**
- Frontend (api client, carousel tile, states): **1.5h**
- Manual testing + doc updates: **0.5h**
- **Total: ~4.5h** (spec said ~4h with Finnhub profile/news calls; those are gone, the bump and the frontend tile were added)
