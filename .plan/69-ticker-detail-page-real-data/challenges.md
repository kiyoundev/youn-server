# #69: Challenges & Notes

## Potential Challenges
1. **Two listings, one symbol.** A US stock and its CDR share a ticker in the ledger (`AVGO`) but differ in currency and price. Mitigation: URL is the Yahoo symbol; the backend returns `listing_symbol` on each position so the `.TO` rule lives in one place; activities are filtered by symbol **and** currency.
2. **Ledger is thinner than Wealthsimple's cards.** It stores only `Trade/BUY` (no limit/market subtype), the fill time and settlement date; there is no submitted time, limit price, entered quantity, trading session, announced or record date. Mitigation: show only what exists (see implementation step 6). Existing mock `Activity` types are removed with the mock data.
3. **Withholding tax is a separate row with no symbol.** The `Tax/NRT` row is matched to its dividend by account, date and the symbol named in the description. A miss hides the Withholding tax row and Gross equals Net, which is wrong if the tax was real but unmatched. Mitigation: match on description and test the miss case; label stays hidden rather than showing a wrong gross.
4. **Holdings on record date is approximate.** The record date is unknown, so shares are taken as held on the dividend's pay date from ledger trades. A buy between record and pay date would overstate it. Acceptable; note in the card tooltip or docs.
5. **yfinance fields vary by type and are unofficial.** ETFs lack market cap (use `totalAssets`), dividend dates, P/E; AVGO.TO lacks about and bid/ask size; ANT lacks P/E. Every field is nullable and the UI hides nulls. NaN/inf/0 normalised to `None` (same lesson as #30 M1).
6. **Dividend yield units differ** (`dividendYield` is already a percent, `yield` a fraction, `trailingAnnualDividendYield` is unreliable — 0.0 for RY.TO). Mitigation: use `dividendYield`, fall back to `yield × 100`, test each shape.
7. **Dividend frequency inference.** SPY and RY.TO show 5 payments in 12 months, so counting is wrong. Use the median gap between the last payments; unknown if fewer than 2 payments, then the field is hidden.
8. **`.info` price vs `PriceService` price.** They can differ by cents or by Yahoo's 15-minute delay (AAPL is flagged delayed). The header uses `PriceService`; the `.info` price is only a fallback and tagged `price_source: "yahoo"`. Market-details Open/High/Low come from `.info` and can lag the header price slightly.
9. **Yahoo hangs hold executor threads.** `wait_for` returns after 5 s but the thread runs on (default HTTP timeout 30 s; Pi executor ≈ 8 threads). Same known limit as #30/#78; the per-symbol lock stops a pile-up for one ticker.
10. **Unknown ticker vs Yahoo outage.** Both can surface as empty `.info`. 404 only when Yahoo answers with no name and no price; exceptions and timeouts are 503.

## Open decisions (defaults used; change before implementing if wanted)
| # | Question | Default |
|---|---|---|
| 1 | Currency source for a Toronto ticker | Yahoo's `currency` field, not the suffix |
| 2 | Ticker you don't hold | No position card and no activity |
| 3 | Held both listings | Each page shows only its own position and activity |
| 4 | Refresh | Quote 30 s polling, news once |
| 5 | Pre/after-hours price | Not shown; regular-session price only |
| 6 | Dividend card "Holdings on record date" | Shares as of pay date, flagged approximate |

## Key Differences
| Aspect | Current | Target |
|--------|---------|--------|
| Page data | `lib/mock-market.ts` + mock holdings | Yahoo `.info`, `PriceService`, ledger |
| Listing identity | Ticker only; held currency decides the chart | Yahoo symbol in the URL |
| Missing field | Mock always has a value | Field or panel hidden |
| Activity cards | Mock buys with order subtypes and times | Ledger trades and dividends |
| News | None | yfinance, 10 headlines |

## Rollback Plan
1. Revert the page to the mock imports (`git revert` of the frontend commit); backend routes are additive and can stay.
2. Verify `/market/AAPL` renders and the Holdings link opens it. If only the link change is wrong, revert `listing_symbol` usage in `portfolio/page.tsx`.
