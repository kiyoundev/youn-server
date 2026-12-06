# #76: Implementation

## Steps

### 1. Donut data — real category aggregation (`page.tsx`)
- [x] Delete the `allocationData` constant (`page.tsx:34-39`).
- [x] Derive category CAD values from already-fetched `positions` (`/api/positions`) and `summary` (`/api/portfolio/summary`): group priced rows by `asset_type` (`"Stock"` + `"CDR"` → `"Stocks"`, `"ETF"` → `"ETF"`), each row's CAD value = `row.allocation * (summary.balance_cad - summary.cash_cad)`, summed per category. `"Cash"` category = `summary.cash_cad` directly. (An unknown/null `asset_type` also falls into "Stocks" — not explicitly called out in the original plan text, a reasonable default since it's a classification-lookup edge case, not a real fourth asset class.)
- [x] GIC is not computed and not rendered — no slice, no placeholder row.
- [x] When `summary?.balance_cad` is `null` (fx-unavailable) or `positions`/`summary` haven't loaded yet, render the donut's existing loading/empty convention (same `"…"`/`"—"` pattern already used elsewhere on this page) instead of a 0%-everywhere or a divide-by-null.

### 2. Tooltip — current value + whole-number % (`allocation-donut-chart.tsx` + `page.tsx`)
- [x] Add an optional `formatter?: (value: number, name: string) => React.ReactNode` prop to `AllocationDonutChartProps`, forwarded to `<ChartTooltipContent formatter={formatter} ... />` in place of the current bare `hideLabel` usage (`allocation-donut-chart.tsx:51`).
- [x] In `page.tsx`, build the formatter closed over the 3 categories' total (`balance_cad`) so it can render `${fmtDollars(value)} · ${Math.round(value / total * 100)}%` per slice.

### 3. Growth Rate center stat (`page.tsx`)
- [x] Add a second `useSWR` call using the *same key shape* as the existing history fetch but with `"ALL"` in place of `selectedRange` (`["/api/proxy/portfolio/history", "ALL"]`), calling `getPortfolioHistory("ALL")`, no `refreshInterval` — when `selectedRange` is itself `"ALL"` this collapses into the same SWR cache entry as the main history fetch, for free.
- [x] Compute the % with the *same* formula already used for `rangeChangePct` (`page.tsx`, ~line 188-190), applied to this fixed-ALL series' first and last points instead of the hover-reactive `history` array: `((all.at(-1).value - all[0].value) - (all.at(-1).total_deposits_cad - all[0].total_deposits_cad)) / all.at(-1).total_deposits_cad`.
- [x] Replace the hardcoded `"36%"` (`page.tsx:212`) with this computed value, formatted as a whole-number percentage (no decimals, matching the tooltip's own rounding rule).
- [x] While this second fetch is loading, the center stat shows the page's existing `"…"` loading convention, not a flash of `0%`.

### 4. Cleanup
- [x] Confirm no reference to `allocationData` or the literal string `"36%"` remains anywhere under `frontend/src/app/portfolio/`.
- [x] `eslint`/`tsc` clean (repo-wide, not just touched files — matching how #23 was closed out).

### 5. Testing & Validation
<!-- Manual only — no frontend test suite exists yet (#29 is still open), and this project's own convention is that the user verifies frontend changes themselves; no dev server or browser automation here. -->
- [ ] Manual: hover each of the 3 real slices (Stocks, ETF, Cash); confirm the $ shown matches `allocation`-derived math by hand against `/api/positions` + `/api/portfolio/summary`'s actual current response
- [ ] Manual: confirm the 3 slices' percentages sum to ~100% (rounding may make it 99-101%, that's expected and fine for display-only rounding)
- [ ] Manual: confirm the center Growth Rate % matches what the chart's own range badge shows when you click `ALL` on the range selector (same formula, same ledger — should match to the displayed precision)
- [ ] Manual: temporarily force `balance_cad: null` (or just observe on an account with an unpriced USD holding and no FX rate, if one exists) and confirm the donut shows its empty state, not a crash
- [ ] Manual: no `allocationData`/`"36%"` strings remain anywhere on the rendered `/portfolio` page
