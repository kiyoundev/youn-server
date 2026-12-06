# #76: Challenges & Notes

## Potential Challenges

1. **GIC has no real data or classification rule** — the original mock had a `GIC` slice; the real ledger has zero GIC-shaped activity anywhere (checked directly: `account_type` is only ever `"TFSA"`, and no symbol or activity type resembles one). Rather than invent a number or a classification rule with nothing to test it against, GIC is simply omitted from this issue. Mitigation: when a real GIC eventually gets imported (manual entry, per the user — a future issue), that issue needs to define how a GIC shows up in `asset_type`/`account_type` *before* this donut's category grouping can include it; this issue's grouping logic (`asset_type in {"Stock","CDR"} → Stocks`, etc.) should be revisited then, not guessed at now.

2. **`balance_cad` can be `null`** (existing fx-unavailable edge case: a priced USD holding exists but no FX rate does) — the donut's whole category-value calculation divides by `balance_cad`/`cash_cad`-derived totals, so this case needs an explicit empty/unavailable render, not a crash or a misleading 100%-Cash slice. Not a new risk introduced by this issue — the rest of `/portfolio` already has this exact null case (`balance_cad` feeds the page's big headline number too); this issue just needs to follow the same existing convention, not invent a new one.

3. **Unpriced holdings are silently excluded from `allocation`** (existing behavior from #19 — `_allocate()` in `services/portfolio.py` only assigns `allocation` to priced rows) — if a holding is currently `"unavailable"`/`"currency_mismatch"`, the category totals built from `allocation` will under-represent that holding's real weight. This is inherited from existing, already-shipped behavior, not a new bug this issue introduces — noted so it isn't mistaken for a regression during review.

4. **The center Growth Rate's whole-portfolio formula is only stock+index-equivalent by coincidence of current data** — cash's own return (`Interest` activity) totals $0.04 real-world, and no GIC exists, so today the existing deposit-adjusted ALL-time formula gives the same answer as a hypothetical "stocks+index only" return would. That equivalence is **not structural** — once a GIC exists and starts generating its own return, this formula would start including it too (correctly, in fact, since "Growth Rate" is meant to be whole-account). No action needed now; just don't assume the current near-equivalence is guaranteed to hold forever.

5. **A second, unpolled history fetch could duplicate the chart's own request when `ALL` is already selected** — resolved by giving the Growth Rate fetch the *same* key shape as the chart's own history fetch (`["/api/proxy/portfolio/history", "ALL"]` instead of an unrelated key like `["portfolio-history-all"]`). When `selectedRange` is itself `"ALL"`, both `useSWR` calls resolve to an identical key, and SWR's own cache-sharing (not anything this issue built) collapses them into one request. No manual dedup logic needed.

## Key Differences

| Aspect | Current (mock) | Target (real) |
|--------|---------|--------|
| Donut categories | `Stocks`/`ETF`/`GIC`/`Cash`, fixed values (60/20/12/8) | `Stocks` (incl. `CDR`) / `ETF` / `Cash` from real CAD value; `GIC` omitted |
| Donut value basis | n/a (invented numbers) | **Current holding value** (`allocation`-derived), not cost-basis/"Committed" — considered and rejected: cost-basis needs purchase-time-FX backend plumbing that doesn't exist per-row today, and would visually disagree with the ring itself, which is already sized by current value |
| Center stat | hardcoded `"36%"` | real ALL-time deposit-adjusted net return %, same formula as #23's range badge |
| Tooltip | none (`hideLabel` default) | current CAD value + whole-number % per category, via a new `formatter` prop |
| Data source | `allocationData` constant | 100% existing routes (`/api/positions`, `/api/portfolio/summary`, `/api/portfolio/history?range=ALL`) — no backend changes |

## Rollback Plan
1. `git revert` the commit (frontend-only diff — `page.tsx` and `allocation-donut-chart.tsx`).
2. Confirm `/portfolio` shows the old mock donut (`Stocks 60/ETF 20/GIC 12/Cash 8`) and the hardcoded `"36%"` again — no backend/schema/migration state to roll back, since nothing on the backend changed.
