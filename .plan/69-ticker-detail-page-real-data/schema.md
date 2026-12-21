# #69: Schema & API Contract

All routes sit behind the existing router-level `verify_api_key`; the Next.js catch-all proxy adds the key.

## API Routes

### `GET /api/market/{ticker}/details`
- **Handler:** `backend/app/api/market.py`, via `app.state.market_details` (`MarketDetailsService`)
- **Request:** path `ticker` = Yahoo symbol (`AAPL`, `AVGO.TO`). Case-insensitive, upper-cased.
- **Response:** `MarketDetails` (below). Every stat is nullable; `null` means "hide it". `stale: true` when the last good result is served after a failed refresh.
- **Header price:** `price` is `PriceService.get_price(listing → native currency)` when it returns `ok`/`stale`, else `.info`'s price with `price_source: "yahoo"`.
- **Error cases:** 404 `{"detail":"Ticker not found"}` (Yahoo returns no name/price for the symbol); 503 `{"detail":"Market details unavailable"}` (fetch failed or timed out and no good result exists).
- **Cache:** 15 s TTL per symbol, 5 s failure cooldown, one lock per symbol, 5 s `wait_for` around the executor call (same pattern as `TrendingService` / #78). Dividend history is fetched inside the same cached call.

### `GET /api/market/{ticker}/news`
- **Handler:** `backend/app/api/market.py`, yfinance `Ticker.news`
- **Response:** `{ "items": NewsItem[] }`, up to 10, newest first; `[]` when Yahoo has none.
- **Error cases:** 503 when the fetch fails or times out (5 s); the page shows "Couldn't load news." The frontend loads it once, no polling.
- **Cache:** 5 min per symbol (headlines move slowly; protects Yahoo from re-opens).

### `GET /api/activities?symbol={symbol}&currency={USD|CAD}`
- **Handler:** `backend/app/api/activities.py` (first read route on this router) or a small `activities_read` router; router prefix to confirm when implementing.
- **Request:** `symbol` = ledger symbol (bare `AVGO`), `currency` = holding's native currency. The frontend gets both from the matched position, so a US and a CAD listing never mix.
- **Response:** `ActivityRow[]`, newest first, limit 50. Trades (`Trade/BUY`) and dividends (`Dividend`) only.
- **Dividend enrichment (server side):** `withholding_tax` from a `Tax/NRT` row in the same account on the same day whose description names the symbol (null if none); `gross_amount = net + withholding`; `shares_held` = shares of that symbol/account held at the dividend date, from the ledger trades up to that date; `gross_rate = gross_amount / shares_held`.
- **Error cases:** 422 for a missing symbol; an unknown symbol returns `[]`.

### `GET /api/positions` (modified)
- Adds `listing_symbol: str` to `PositionResponse`: `yfinance_symbol(symbol)` for CAD holdings, `symbol` for USD. The frontend matches the URL symbol against it and builds Holdings links from it.

## TypeScript Interfaces
```typescript
// frontend/src/lib/api/market.ts
export interface MarketDetails {
  symbol: string;               // Yahoo symbol, as requested
  name: string;
  asset_type: "Stock" | "ETF" | "CDR" | null;
  currency: "USD" | "CAD";      // Yahoo's reported currency
  exchange: string | null;      // fullExchangeName, e.g. "NASDAQ"
  price: number | null;
  price_source: "price_service" | "yahoo";
  previous_close: number | null;
  open: number | null;
  day_high: number | null;
  day_low: number | null;
  bid: number | null;
  bid_size: number | null;
  ask: number | null;
  ask_size: number | null;
  last_sale: number | null;
  volume: number | null;
  avg_volume: number | null;
  week52_high: number | null;
  week52_low: number | null;
  market_cap: number | null;    // ETFs: totalAssets
  shares_outstanding: number | null;
  pe_ratio: number | null;
  about: string | null;
  dividend: {
    yield_pct: number;          // percent, normalised from dividendYield / yield
    frequency: "Monthly" | "Quarterly" | "Semi-annual" | "Annual" | null;
    ex_dividend_date: string | null;   // ISO date, stocks only
    payment_date: string | null;       // ISO date, stocks only
  } | null;                     // null = does not pay
  fetched_at: string;           // ISO
  stale: boolean;
}

export interface NewsItem {
  title: string;
  provider: string | null;
  url: string;
  published_at: string | null;  // ISO
  summary: string | null;
}

// frontend/src/lib/api/activities.ts
export type ActivityRow =
  | { kind: "trade"; id: number; date: string; time: string; settlement_date: string | null;
      account_type: string; symbol: string; currency: "USD" | "CAD";
      quantity: number; unit_price: number; fx_rate: number | null; total: number }
  | { kind: "dividend"; id: number; date: string; account_type: string; symbol: string;
      currency: "USD" | "CAD"; net_amount: number; gross_amount: number;
      withholding_tax: number | null; shares_held: number | null; gross_rate: number | null };
```

## External API Contracts
- **yfinance** (pinned 1.9.0) — `Ticker.info` (quote, stats, `longBusinessSummary`, dividend fields), `Ticker.dividends` (history → frequency from the median gap between payments: ~30 d Monthly, ~90 d Quarterly, ~180 d Semi-annual, ~365 d Annual), `Ticker.news`. All unofficial; any can raise or return empty — every mapping tolerates missing keys and NaN.
- **Finnhub** — not used by this issue (news moved to yfinance).
