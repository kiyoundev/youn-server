# #10.6: Schema & API Contract

All routes sit behind the router-level `verify_api_key`; the Next.js catch-all proxy (`/api/proxy/[...path]`) adds the key.

## Data Model

### `starred_tickers` (Alembic `0022_starred_tickers`)
| Column | Type | Notes |
|---|---|---|
| `id` | integer PK | |
| `ticker` | string, unique | Yahoo symbol, upper-cased (`AVGO`, `AVGO.TO`) |
| `name` | string, nullable | Company name captured when starring (from the ticker page's loaded details or from a search result in #80); the nav search shows it next to the ticker. Null on rows with no name |
| `created_at` | timestamptz, `server_default now()` | list order |

No foreign key or relationship to `stock_alerts` or `positions`.

## API Routes

### `GET /api/watchlist`
- **Handler:** `backend/app/api/watchlist.py`
- **Response:** `StarredTickerResponse[]` ordered by `created_at`, then `id`.

### `POST /api/watchlist`
- **Request:** `{ "ticker": "avgo.to", "name": "Broadcom CDR (CAD Hedged)" }` — `ticker` trimmed and upper-cased, must match `^[A-Z0-9][A-Z0-9.\-]{0,14}$`; `name` optional, trimmed, ≤120 chars.
- **Response:** 201 `StarredTickerResponse`.
- **Error cases:** 422 malformed symbol; 409 `{"detail":"Already starred"}` (unique violation; the frontend treats 409 as success and refreshes the list).

### `DELETE /api/watchlist/{id}`
- **Response:** 204. **Error cases:** 404 `{"detail":"Not found"}`.

### `GET /api/market/quotes?tickers=AAPL,AVGO.TO`
- **Handler:** `backend/app/api/market.py`, builder in `services/quotes.py`.
- **Request:** comma-separated Yahoo symbols, max 50 (422 beyond that), duplicates collapsed, case-insensitive.
- **Per ticker:** details lookup from #69's cached service (currency, asset type, previous close, name not returned) → `PriceService.get_price(symbol, currency)` → `change_pct = (price − previous_close) / previous_close × 100`, `change_amount = price − previous_close`. Rows run concurrently under a semaphore (same bound as other batch routes).
- **Response:** `{ quotes: Quote[], failed: [{ ticker, detail }] }`. A ticker is in `failed` when Yahoo has nothing for it or the lookup times out (5 s); a ticker with a price but no previous close is a quote with `change_pct: null`.
- **Error cases:** 422 empty or over-long list; never 5xx for a single bad ticker.

## TypeScript Interfaces
```typescript
// frontend/src/lib/api/watchlist.ts
export interface StarredTicker { id: number; ticker: string; name: string | null; created_at: string }

// frontend/src/lib/api/market.ts
export interface Quote {
  ticker: string;
  price: number;
  currency: "USD" | "CAD";
  change_pct: number | null;
  change_amount: number | null;
  asset_type: "Stock" | "ETF" | "CDR" | null;
}
export interface QuotesResponse { quotes: Quote[]; failed: { ticker: string; detail: string }[] }
```
SWR keys: `WATCHLIST_KEY = "/api/proxy/watchlist"`; quotes keyed by the sorted ticker list so a star/unstar refetches.

## External API Contracts
- **yfinance** via #69's service — `.info` previous close, `currency`, `quoteType`. No new Yahoo code path.
- **Finnhub** — not used by this issue.
