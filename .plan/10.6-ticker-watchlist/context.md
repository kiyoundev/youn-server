# #10.6: Context

## Issue Description
Make the star on `/market/[ticker]` a real, persisted watchlist, and drive `/portfolio`'s Watchlist tile from it. Membership is the star only: no relationship to `StockAlert` or `Position`. Alert config stays on the alarm sheet.

## Decisions from the /grill-me session (2026-12-20)
| Topic | Decision | Replaces in the old issue text |
|---|---|---|
| What is starred | The Yahoo symbol exactly as in the URL (`AVGO` ≠ `AVGO.TO`); each listing has its own star and its own tile row | Plain `ticker` with no listing notion |
| Validation | Format check only (`^[A-Z0-9][A-Z0-9.\-]{0,14}$` after upper-casing), no network call. Every route into the page is already real data (Popular Assets from Yahoo, Holdings from the ledger, search real after #80); a hand-typed bad URL shows an unavailable row | Finnhub `validate_ticker()` (403s on `.TO`) |
| Tile quotes | Price from `PriceService` (same number as Holdings and the header); % change = (price − previous close) / previous close; previous close from #69's cached `.info` service; asset type and currency from the same lookup | New `get_price()` capturing Finnhub `dp` (US only, price-only service) |
| Ordering | #69 first, then #10.6; #10.6 is blocked by #69 | — |
| Tile look | `TickerLogo`, ticker, badge, `$x CUR`, change as `+2.75% ($9.03)` like Popular Assets; row links to `/market/{symbol}` | White box, fake change vs target price |
| "+" button | Unchanged here; #80 adds a "New item"-style dialog (like `/watchlist`'s `isAddDialogOpen` dialog) with ticker/ETF search that stars the chosen result via `POST /api/watchlist` | Unwired |
| Stored name | `starred_tickers.name` nullable, set by whoever stars (ticker page: loaded details name; #80 dialog: search result name). Added for #80's nav search, which shows the name next to your own tickers | — |
| Order and empties | Rows in the order starred (oldest first); empty state "No starred tickers yet. Star one from any ticker page."; unstar only from the star; tile polls every 30 s (`POLL_INTERVAL_MS`) | — |

## Component / Route Summary

### Current State
- `frontend/src/app/portfolio/page.tsx:353-405` — Watchlist tile renders mock `stockWatchlistData` (TSLA/AMZN/META) with `(currentPrice − targetPrice)/targetPrice` as change % and a white box in place of a logo.
- `frontend/src/app/market/[ticker]/page.tsx:218` — `watchlisted` is `useState` seeded from the same mock; the star button toggles local state only.
- `frontend/src/components/nav.tsx:15,43-45` — search filters out tickers in the mock watchlist (`trackedTickers`); stays until #80 replaces the directory.
- `backend` — no watchlist model, route or table. Latest migration `0021_fx_rate_history.py`. `app/api/stock_alerts.py` is the CRUD template. `PriceService.get_price(symbol, native_currency)` returns price only; `AssetTypeService` types a holding by `(symbol, native_currency)`.

### Target State
- New `starred_tickers` table, `StarredTicker` model, `/api/watchlist` CRUD, and a batch quotes route.
- Star on the ticker page reads and writes the real list; tile renders real quotes.

## Impact & Risk

### Files Changed
- **`backend/app/models/starred_ticker.py`** (new), **`models/__init__.py`**, **`alembic/versions/0022_starred_tickers.py`** (new).
- **`backend/app/schemas/watchlist.py`** (new), **`backend/app/api/watchlist.py`** (new), **`backend/app/main.py`** (router).
- **`backend/app/api/market.py`** + **`schemas/market.py`** — `GET /api/market/quotes`.
- **`backend/app/services/quotes.py`** (new) — batch builder: concurrency bound, partial failure.
- **`backend/tests/`** — model/route tests for watchlist, batch tests.
- **`frontend/src/lib/api/watchlist.ts`** (new), **`lib/api/market.ts`** (quotes client).
- **`frontend/src/app/market/[ticker]/page.tsx`** — star wiring.
- **`frontend/src/components/tiles/watchlist-stocks-tile.tsx`** (new, extracted from `portfolio/page.tsx`) and **`portfolio/page.tsx`** — mount it; remove `stockWatchlistData` import.
- **`frontend/src/lib/mock-portfolio.ts`** — delete `stockWatchlistData` if no other user remains (nav uses it until #80).
- **`.doc/api.md`, `.doc/database.md`, `.doc/frontend.md`, `.doc/issues.md`, `.doc/issues_completed.md`.**

### Dependencies
- **#69's `MarketDetailsService`** (cached `.info`, 5 s timeout, last-good) — previous close, asset type, currency.
- **`PriceService`** — price; **`TickerLogo`** — logo; **`POLL_INTERVAL_MS`** — refresh.

### Breaking Changes
- None for existing routes. The mock Watchlist tile data disappears from `/portfolio`.
