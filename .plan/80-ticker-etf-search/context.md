# #80: Context

## Issue Description
The nav search box is a shell: its dropdown entries come from `mockTickerDirectory` (10 fixed tickers), nothing checks a symbol, and Enter on a typo opens a ticker page. Make it real, and reuse the same search for the Watchlist tile's "+" dialog (left for this issue by #10.6).

## Decisions from the /grill-me session (2026-12-20/21)
| Topic | Decision |
|---|---|
| Source | yfinance `Search` (no Finnhub: shares the 60/min budget and one call returned 429; weaker on company names and Canadian listings). Filter on `quoteType` in {EQUITY, ETF} |
| Dropdown sections | **Holdings & Watchlist** (local match against real positions + starred tickers, instant, works when Yahoo is down) above **Search Results** (Yahoo, de-duplicated against the first section) |
| Own-ticker rows | Show the full name next to the ticker (as the Search Results rows already do): holdings name from the ledger (`name` added to `GET /api/positions`), starred name stored on the star (nullable `name` on `starred_tickers`) |
| Badges | `Stock` / `ETF` / `CDR`; CDR = Toronto or NEO listing whose name contains "CDR" (same rule as `AssetTypeService`, which Yahoo's `ETF` type needs), so the row for `AVGO.TO` reads `[CDR] Toronto` |
| Order and Enter | Search Results sorted exact-symbol-first (case-insensitive, `.`≈`-` for class shares), then Yahoo's order; Enter opens the highlighted row; no results → "No match for X", no navigation; Enter waits while loading |
| Star in rows | Star at each row's right shows starred state. Nav: display only (row click opens the page). "+" dialog: Enter/click toggles star/unstar, stays open |
| "+" dialog | Same search box and two-section dropdown as the nav search (shared component), in a dialog; Escape or click-outside closes it back to `/portfolio` |
| Order of work | #69 → #10.6 → #80 (needs `listing_symbol` and positions name, the watchlist API and its `name` column) |

## Component / Route Summary

### Current State
- `frontend/src/components/nav.tsx` — cmdk `Command` with `shouldFilter`; `trackedTickers` from mock `stockWatchlistData` (group "Holdings & Watchlist", ticker only); `searchResults` from `mockTickerDirectory` minus tracked tickers (group "Search Results"); `handleSelect` pushes `/market/{symbol}`. Hidden on `/watchlist` (nav slot). The search sits in the nav next to the CSV upload button.
- `frontend/src/lib/mock-portfolio.ts` — `mockTickerDirectory`, `stockWatchlistData`.
- `backend/app/api/market.py` — trending and history routes; no search route.
- `AssetTypeService` — CDR rule (`\bCDR\b` in name on a CAD-native ETF).
- Probe of `yf.Search` (2026-12-20, ~0.1 s, 0.5 s cold): returns `symbol`, `shortname`, `longname`, `quoteType`, `exchDisp`; mixes in OPTION, FUTURE, INDEX, MUTUALFUND, CRYPTOCURRENCY, MONEY_MARKET; `max_results` caps *before* filtering; `avgo` → AVGO, AVL, AVGG, AVGO.TO (leveraged ETFs between); `brk.b` finds nothing, `BRK-B` works; `zzzz` returns only a mutual fund (→ No match); `avgo.to` exact works.

### Target State
- `GET /api/market/search?q=` returns ≤8 filtered, sorted, badged results.
- A shared `TickerSearch` component (input + two-section dropdown + star state) used by the nav and by a new `AddToWatchlistDialog`.
- Positions carry `name`; starred tickers carry `name`.

## Impact & Risk

### Files Changed
- **`backend/app/services/ticker_search.py`** (new) — Yahoo search, filter, CDR rule, sort, per-query cache, timeout.
- **`backend/app/api/market.py`**, **`schemas/market.py`** — `GET /api/market/search`, `SearchResult`.
- **`backend/app/schemas/positions.py`**, **`services/portfolio.py`** — `name` on `PositionResponse` (ledger name of the symbol's latest row).
- **`backend/app/models/starred_ticker.py`**, **`schemas/watchlist.py`**, **`api/watchlist.py`**, migration `0022` — nullable `name` (planned in #10.6, see its plan).
- **`frontend/src/components/ticker-search.tsx`** (new), **`components/add-to-watchlist-dialog.tsx`** (new), **`components/nav.tsx`**, **`components/tiles/watchlist-stocks-tile.tsx`** ("+" opens the dialog), **`lib/api/market.ts`** (search client), **`lib/api/positions.ts`** (`name`), **`lib/api/watchlist.ts`** (`name`).
- **`frontend/src/lib/mock-portfolio.ts`** — delete `mockTickerDirectory` and `stockWatchlistData` (last user).
- **`.doc/api.md`, `.doc/frontend.md`, `.doc/issues.md`, `.doc/issues_completed.md`.**

### Dependencies
- **cmdk** (`Command`, `CommandPrimitive.Input`) and the existing `ui/command`, `ui/dialog` primitives.
- **SWR** for positions (`POSITIONS_KEY`) and watchlist (`WATCHLIST_KEY`) already polled elsewhere.
- **`TickerLogo`** not needed in rows (kept compact).

### Breaking Changes
- None to existing routes (`name` fields are additive). The mock dropdown entries disappear.
