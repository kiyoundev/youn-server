# #30: Challenges & Notes

## Potential Challenges
1. **Yahoo sorts by shares, we rank by dollars** — the dollar-volume leaders are not at the top of Yahoo's order (AMD was rank 26, MSFT 19, AVGO 13 in a live test). Mitigation: fetch 50 per pool and re-sort ourselves. If a quiet day pushes a leader below rank 50 we miss one name at the bottom of a popularity list; raising `size` is a one-line change (Yahoo allows 250).
2. **Pre-market behaviour is unverified (weekend checked 2026-12-19: all 100 rows had non-zero volume with `marketState: CLOSED`, so no fallback was built)** — the plan drops the `dayvolume` floor so each pool always has 50 rows, but it is not known whether `regularMarketVolume` is the previous session's total or 0 before the open. If it is 0, every row's dollar volume is 0 and the ranking is arbitrary. Mitigation: check live before the open (step 6); if it is 0, rank by a fallback (`averageDailyVolume3Month × price`) when the session volume is 0. Update 2026-12-20: a quote with no volume is now skipped, so an all-zero pool keeps the last good list (503 if none) instead of ranking arbitrarily.
3. **Yahoo's screener is unofficial and unthrottled-by-contract** — it can rate-limit or change shape. Mitigation: 30 s shared cache, single-flight lock, last-good fallback with `stale`, exact version pin so a library update cannot change behaviour silently.
4. **`ETFQuery` only exists in yfinance ≥ 1.3** — hence the bump. The bump was checked on 2026-12-17 in the real base image (Python 3.10, aarch64) with the real calls the app makes: dependency diff is `lxml` only, `pip check` clean, suite 929 passed / 1 pre-existing failure both before and after, live `fast_info`/`.info`/`history()` identical bar float rounding. Not checked: an actual Pi deploy.
5. **`fast_info` deprecation warning from 1.9.0** — works today; two call sites. A future release may remove it, which is why the pin is exact. Follow-up issue, not this one.
6. **Leveraged/inverse ETFs and odd tickers** — the $1B AUM floor drops most tiny leveraged funds, but SOXL ($16.8B) can still rank on busy days. Accepted: it is genuinely popular. Unfamiliar large caps (e.g. `ANT`, `SPCX` appeared in the live run) pass the $50B floor; shown as Yahoo reports them.
7. **Logos for tickers the Wealthsimple CDN lacks** — `TickerLogo` already falls back to a text box after trying `xnas` then `xnys`. ETFs on NYSE Arca (SPY) may need one more exchange code (`arcx`); check in manual testing and add it to `logoUrls` if rows fall back wrongly. Checked 2026-12-20: SPY resolves under `xnys`, so `arcx` is not needed; IWM and VOO returned 403 for `xnas`, `xnys` and `arcx` and show the text box.
8. **Detail page shows fake header numbers** — rows link to `/market/[ticker]`, whose top card is hash-generated for unknown tickers. Pre-existing (the old carousel linked there too). Logged as a follow-up issue.
9. **No frontend test suite** (#29 open) — the tile is verified manually only.

## Key Differences
| Aspect | Current | Target |
|--------|---------|--------|
| Popular Assets data | 4 hard-coded tickers from `mockMarketDetails` | 10 live rows from `/api/market/trending` |
| Layout | Embla carousel of cards | Same carousel and card design, live data |
| ETF discovery | none (spec: curated list + `.info` per ticker) | One `ETFQuery` screener call |
| Ranking | none (spec: share volume) | Dollar volume across both pools |
| Finnhub use | spec: profile2 + news per row | none |
| yfinance | `>=0.2,<0.3` (0.2.66) | `==1.9.0` |

## Rollback Plan
1. Revert the frontend commit to restore the carousel (it only reads mock data, so it needs no backend).
2. Revert the backend commit; the new route and service are additive, nothing else depends on them.
3. To undo the bump alone: revert the `requirements.txt` commit and rebuild the image — only `ETFQuery` use needs 1.9.0, so do this after step 2.
4. Verify: `/portfolio` loads, `/api/positions` and `/api/market/{ticker}/history` still return real data.
