# #69: Context

## Issue Description
Merge of old #69 (real quote and stats) and #46 (company news). `/market/[ticker]` still renders its name, price, stats, dividends, financials, about, position card, allocation and recent activity from `lib/mock-market.ts` and `lib/mock-portfolio.ts`. Wire every one of them to real data and add a news section. Target look is the current page layout (header, price, chart, Market details, Financials, About, Recent activity) plus a real Dividends panel, a News section, and Recent activity cards modelled on Wealthsimple's trade and dividend cards.

## Decisions from the /grill-me session
| Topic | Decision |
|---|---|
| Listing identity | URL is the Yahoo symbol: `AVGO` (US), `AVGO.TO` (Toronto), `AVGO.NE` (NEO). Search results link as returned. Holdings link a CAD holding to its `.TO` symbol using `yfinance_symbol()` |
| Backend routes | One `details` route (one cached `.info` call plus dividend history), one `news` route, activities by symbol |
| News | yfinance `Ticker.news` only (Finnhub returns 403 for `.TO`, and burns the shared 60/min budget). 10 headlines, provider + link. Empty state (e.g. VFV.TO has none) |
| Header price | `PriceService` first (same number as Holdings), `.info` price as fallback |
| 1D return | (current price − previous close) × shares, previous close from `details` |
| Recent activity | Trades and dividends. Dividend card: Account, Holdings on record date, Source, Gross dividend rate, divider, Gross amount, Withholding tax (only if matched), Net amount. No status timeline (ledger has no announced/record dates) |
| Dividends panel | Stays. Real data, fields Yahoo lacks are hidden, whole panel hidden for non-payers |
| Failures | `.info` 15 s TTL, 5 s timeout, last-good served stale; unknown ticker gets a not-found state; position and activity render even if Yahoo is down |
| Out of scope | Chart (#23), alerts (#10.4), watchlist star (#10.6), search dropdown (#80), timeouts/caching of other routes (#78) |

## Component / Route Summary

### Current State
- `frontend/src/app/market/[ticker]/page.tsx` — real: chart history (`getMarketHistory`, held currency from `GET /api/positions`), alerts, logo, live/closed badge. Mock: `getMarketDetail`, `getPositionForTicker`, `getActivitiesForTicker`, `getTotalPortfolioValue`.
- `frontend/src/components/ui/recent-activity-card.tsx` — trade card built on mock `Activity` (limit/market/recurring subtypes, submitted time, trading session, entered quantity).
- `backend/app/api/market.py` — trending and history routes only. No details, no news.
- `backend/app/services/prices.py` — `PriceService` (15 s cache, `yfinance_symbol()` rule for CAD).
- `backend/app/api/activities.py` — import only; "no read endpoints". The `Activity` model holds every row.
- Ledger allowlist (`wealthsimple_csv.py`) keeps `Trade/BUY`, `MoneyMovement`, `Interest`, `Dividend`, `Tax/NRT`. The order type (limit/market), submitted time, limit price and entered quantity are **not** in the ledger.
- Verified with yfinance 1.9.0 (2026-12-20): `.info` is 0.05–0.5 s and carries name, price, bid/ask, volume, 52-week range, financials, `longBusinessSummary`; `Ticker.news` returns 10 items (0 for VFV.TO); `Ticker.dividends` gives payment history; dividend `dividendYield` is a percent while `yield` is a fraction.

### Target State
- `/market/{symbol}` renders from `details`, `positions`, `activities`, `news` and the existing history route; no mock imports.
- Backend gains `MarketDetailsService` (cache, lock, timeout, last-good), a news route, and a ledger read route for activities by symbol and currency.
- `PositionResponse` gains the listing symbol so the frontend never re-implements the `.TO` rule.

## Impact & Risk

### Files Changed
- **`backend/app/services/market_details.py`** (new) — `.info` fetch, field mapping, dividend frequency, cache + lock + 5 s timeout + last-good.
- **`backend/app/api/market.py`** — `GET /api/market/{ticker}/details`, `GET /api/market/{ticker}/news`.
- **`backend/app/schemas/market.py`** — response models.
- **`backend/app/api/activities.py`** (or a new read router) + **`backend/app/schemas/activity.py`** — `GET /api/activities?symbol=&currency=` returning trades and dividends with derived dividend fields.
- **`backend/app/schemas/positions.py`**, **`backend/app/services/portfolio.py`** — `listing_symbol` on `PositionResponse`.
- **`backend/app/main.py`** — `app.state.market_details`.
- **`frontend/src/app/market/[ticker]/page.tsx`** — rewire, hide-if-missing fields, states.
- **`frontend/src/components/ui/recent-activity-card.tsx`** — real trade card, new dividend card.
- **`frontend/src/lib/api/market.ts`**, new `lib/api/activities.ts` — clients and SWR keys.
- **`frontend/src/app/portfolio/page.tsx`** (Holdings link, line ~314), alert links — use listing symbol.
- **`frontend/src/lib/mock-market.ts`** — remove mock details/activities.
- **`.doc/api.md`, `.doc/frontend.md`, `.doc/issues.md`, `.doc/issues_completed.md`.**

### Dependencies
- **`PriceService.get_price`** — header price and position price stay identical to Holdings.
- **`compute_positions`** (`services/positions.py`) — shares held on a past date for "Holdings on record date".
- **`getMarketHistory`** — unchanged; keyed by symbol and held currency.

### Breaking Changes
- Existing `/market/AVGO` links for a CAD CDR holding now show the US listing; Holdings links switch to `/market/AVGO.TO`. Old bookmarks of the CAD page land on the US page.
