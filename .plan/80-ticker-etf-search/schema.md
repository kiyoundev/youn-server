# #80: Schema & API Contract

## API Routes

### `GET /api/market/search?q={text}`
- **Handler:** `backend/app/api/market.py`, `TickerSearchService` on `app.state.ticker_search`
- **Request:** `q` required, trimmed, 1–40 chars (422 otherwise). A query shaped like a class share (`^[A-Za-z]{1,5}\.[A-Za-z]$`, e.g. `BRK.B`) is sent to Yahoo as `BRK-B`.
- **Behaviour:** `yfinance.Search(q, max_results=15, news_count=0)`, keep `quoteType` in {EQUITY, ETF}, drop rows without a symbol or name, compute the badge, sort exact-symbol-first (case-insensitive; `.`≈`-`) then Yahoo order, cut to 8.
- **Response:** `{ "results": SearchResult[] }` (empty list when nothing matches; the page shows "No match for X").
- **Error cases:** 503 `{"detail":"Search unavailable"}` on timeout (5 s) or Yahoo exception; the page shows an error row.
- **Cache:** 10 min per normalised, lower-cased query (names rarely change), successes only; one lock per query so a repeated keystroke burst makes one Yahoo call.

### `GET /api/positions` (modified)
- `PositionResponse` gains `name: str | None` — the name on the symbol's latest ledger row (`Activity.name`), null if none.

### `GET/POST /api/watchlist` (modified, planned in #10.6)
- `starred_tickers.name` nullable; `POST /api/watchlist` accepts optional `name` (trimmed, ≤120 chars); `GET` returns it. Existing rows without a name show the ticker only.

## TypeScript Interfaces
```typescript
// frontend/src/lib/api/market.ts
export interface SearchResult {
  symbol: string;                       // Yahoo symbol, e.g. "AVGO.TO"
  name: string;                         // longname || shortname
  asset_type: "Stock" | "ETF" | "CDR";
  exchange: string;                     // exchDisp, e.g. "NASDAQ", "Toronto"
}
export interface SearchResponse { results: SearchResult[] }

// frontend/src/components/ticker-search.tsx
export interface TickerSearchProps {
  mode: "navigate" | "toggle-watchlist";   // nav: row opens the page; dialog: row toggles the star
  onDone?: () => void;                     // nav closes the box after navigating
  autoFocus?: boolean;
}
```
SWR key for results: `["/api/proxy/market/search", debouncedQuery]`, `keepPreviousData: false`, so a stale answer is never shown for a new query (race-safe by key).

## External API Contracts
- **yfinance** (pinned 1.9.0) — `Search(...).quotes`: `symbol`, `shortname`, `longname`, `quoteType`, `exchDisp`. Unofficial; any call can raise or return empty. Same trust level as #30's screener.
- **Finnhub** — not used.
