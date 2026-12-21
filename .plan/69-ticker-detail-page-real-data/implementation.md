# #69: Implementation

## Steps

### 1. Backend: listing symbol and details
- [ ] Add `listing_symbol` to `PositionResponse`/`PositionRow` (`yfinance_symbol` for CAD, raw for USD); test CAD bare `AVGO` → `AVGO.TO`, USD, and an already-suffixed `RY.TO`
- [ ] `MarketDetailsService` (`services/market_details.py`): per-symbol cache + lock, 15 s TTL, 5 s failure cooldown, `wait_for(run_in_executor)` 5 s, last-good `stale=True`; created in lifespan as `app.state.market_details`
- [ ] Field mapper: tolerate missing keys, NaN, inf, 0 → `None`; ETF market cap ← `totalAssets`; dividend yield normalised to percent; `about` ← `longBusinessSummary`
- [ ] Dividend frequency from `Ticker.dividends` gaps (median gap, not payment count); `dividend = None` when no payment in 12 months and yield is 0
- [ ] Route `GET /api/market/{ticker}/details`: header price via `PriceService`, `.info` fallback; 404 not found, 503 unavailable
- [ ] Tests (TDD): mapping per type (stock, ETF, CAD stock, non-payer), NaN/missing fields, frequency inference (SPY and RY.TO have 5 payments in 12 months → Quarterly), cache/lock/timeout/last-good, 404 vs 503, price fallback

### 2. Backend: news
- [ ] `GET /api/market/{ticker}/news` from `Ticker.news`, normalising the nested `content` shape; 5 min cache, 5 s timeout, `[]` when empty
- [ ] Tests: normal, empty (VFV.TO shape), malformed item skipped, timeout → 503

### 3. Backend: activities by symbol
- [ ] `GET /api/activities?symbol=&currency=` returns trades and dividends, newest first, limit 50
- [ ] Dividend enrichment: match `Tax/NRT` row by account + date + symbol in description; gross, shares held on the date (reuse `compute_positions` logic or a small ledger fold), gross rate
- [ ] Tests: trade row, dividend with and without tax row, a US and a CAD listing of the same symbol stay separate, unknown symbol → `[]`, shares held across multiple buys

### 4. Frontend: data layer and links
- [ ] `lib/api/market.ts`: `MarketDetails`, `NewsItem`, `getMarketDetails`, `getMarketNews`, SWR keys; `lib/api/activities.ts`
- [ ] Holdings link (`portfolio/page.tsx:314`) and alert links use `listing_symbol`; Popular Assets and nav stay as typed/returned
- [ ] Page matches the URL symbol against `listing_symbol` to find the position (replaces the `heldCurrency` lookup); history call keeps passing the held currency

### 5. Frontend: page rewire
- [ ] Header: name from details, logo as today; price and change from details (`PriceService` price, change vs chart first point as today); `previous_close` for 1D
- [ ] Market details, Financials, About, Dividends: render from `details`, each field hidden when `null`; panel hidden when `dividend` is null or all fields null
- [ ] Position card from the matched real position (shares, allocation, price, total value, all-time return) and `previous_close` for 1D; hidden when not held
- [ ] Not-found state on 404; error block with retry on 503 for market sections only (position, activity, chart still render)
- [ ] SWR: details `refreshInterval` 30 s (`POLL_INTERVAL_MS`), news once, activities on mount

### 6. Frontend: activity and news cards
- [ ] Trade card from the ledger: Account, Status Completed, Filled date/time, Settled date, Type "Buy", Filled quantity `N shares x price`, Exchange rate (if any), Total cost. Dropped (not in ledger): Submitted, Trading session, Limit price, Entered quantity, order subtype
- [ ] New dividend card: collapsed row (ticker, "Dividend", account, net amount); expanded: Account, Holdings on record date, Source, Gross dividend rate, divider, Gross dividend amount, Withholding tax (hidden if null), Net dividend amount. No status timeline
- [ ] News section below About: title link (new tab), provider, relative time; loading, empty ("No recent news") and error states
- [ ] Delete mock details/activities from `lib/mock-market.ts`; drop unused imports and the page's local `fmtCompact` duplicate if now unused

### 7. Testing & Validation
- [ ] Manual (user): AAPL, SPY (ETF), AVGO and AVGO.TO (a ticker held in CAD), ANT (no P/E, no dividends), a symbol you don't hold, a bogus symbol (not found), VFV.TO (no news)
- [ ] Edge: Yahoo down (stop network) → market sections error, position/activity still shown
- [ ] Full backend suite green; `npx tsc --noEmit`; `npm run lint`

### 8. Cleanup and docs
- [ ] `.doc/api.md` (three routes, `listing_symbol`), `.doc/frontend.md`, move #69 to `issues_completed.md`, note #46 closed by #69
- [ ] Remove debug code; Obsidian keynote only if a new concept came up
