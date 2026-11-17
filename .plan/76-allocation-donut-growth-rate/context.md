# #76: Context

## Issue Description

`/portfolio`'s middle section renders two mock pieces that were explicitly
scoped out of #19 and never picked back up: `allocationData` (hardcoded
`{Stocks, ETF, GIC, Cash}` with made-up percentages) feeding
`AllocationDonutChart`, and a hardcoded `"36%"` `"Growth Rate"` label beside
it. Full acceptance criteria are in `.doc/issues.md` (#76) and refined above
in `_index.md`'s Success Criteria, which reflect everything resolved during
`/grill-me` below.

## Component / Route Summary

### Current State

- `frontend/src/app/portfolio/page.tsx:34-39` — `allocationData` constant,
  4 fixed categories (`Stocks 60`, `ETF 20`, `GIC 12`, `Cash 8`), fed straight
  into `<AllocationDonutChart data={allocationData} />` (`page.tsx:210`).
- `page.tsx:212` — `<Label>36%</Label>` beside `"Growth Rate"`, a literal
  hardcoded string, no formula anywhere.
- `AllocationDonutChart` (`components/ui/allocation-donut-chart.tsx`) renders
  the ring via recharts `<Pie>`, using the default `ChartTooltipContent
  hideLabel` (`allocation-donut-chart.tsx:51`) — no custom tooltip content,
  no `formatter` passthrough today.
- `/api/positions` already returns, per holding: `asset_type` (`"Stock" |
  "ETF" | "CDR"`), `allocation` (fraction of the priced holdings' CAD value),
  `market_value`, `native_currency` — all real, from #19.
- `/api/portfolio/summary` already returns `cash_cad` and `balance_cad` (CAD
  market value + USD market value at today's rate + cash, `null` when a
  priced USD holding exists but no FX rate does).
- `/api/portfolio/history?range=ALL` already returns `[{date, value,
  total_deposits_cad}]` for the whole ledger (#23) — the chart's own range
  badge already computes a deposit-adjusted ALL-time % from this when `ALL`
  is the selected range; `page.tsx`'s `rangeChangeDollar`/`rangeChangePct`
  (around line 188) is that exact formula.
- Real ledger data (checked directly, not assumed): one `TFSA` account, 5
  symbols (`AVGO`, `ETN`, `NVDA`, `RY.TO`, `SOFI`), activity types `Dividend`
  / `Interest` / `MoneyMovement` / `Tax` / `Trade`. `Interest` (cash's own
  return) totals **$0.04** across the whole ledger — confirmed negligible.
  No GIC-shaped activity exists anywhere.

### Target State

- Donut categories become real: **Stocks** (`asset_type` `Stock` + `CDR`
  merged — a CDR is the same company, just a CAD-wrapped listing, not a
  distinct asset class), **ETF**, **Cash**. **GIC omitted** — no real GIC
  holding or classification rule exists to compute it from; faking a number
  for it would be worse than leaving it out.
- Each category's CAD value = `sum(row.allocation) * (balance_cad -
  cash_cad)` over that category's rows (Cash = `cash_cad` directly) — no new
  backend field. This works *because* the tooltip was decided to show
  **current holding value**, not cost-basis ("Committed"); current value is
  already fully derivable from `allocation`, which is itself already FX- and
  price-correct. (Committed/cost-basis was considered and rejected — see
  `challenges.md`'s Key Differences for why.)
- Hovering a slice shows that category's CAD value and its whole-number %
  of `balance_cad` — via a new optional `formatter` prop on
  `AllocationDonutChartProps`, forwarded to `ChartTooltipContent`'s existing
  `formatter` prop (`components/ui/chart.tsx:129`).
- Center "Growth Rate" becomes the real ALL-time deposit-adjusted net
  return %, using the *exact same formula* the chart's own range badge
  already uses, just always evaluated against `range=ALL` regardless of
  what range the chart itself has selected. Sourced from a second,
  independent `useSWR` call (`getPortfolioHistory("ALL")`, no
  `refreshInterval`) — deliberately not folded into the already-polled
  `/api/portfolio/summary`, which would otherwise inherit the expensive
  per-symbol historical-price-fetch cost #23 kept off that endpoint on
  purpose.
- `allocationData` is deleted entirely from `page.tsx`.

## Impact & Risk

### Files Changed
- **`frontend/src/app/portfolio/page.tsx`** — remove `allocationData`;
  derive real per-category CAD values from `positions` + `summary`; add the
  second ALL-range `useSWR` call; compute and render the real Growth Rate %;
  pass a tooltip `formatter` into `AllocationDonutChart`.
- **`frontend/src/components/ui/allocation-donut-chart.tsx`** — add an
  optional `formatter` prop, forwarded to `ChartTooltipContent` (additive,
  not a breaking change to the component's existing callers).

### Dependencies
- **`/api/positions`** (`asset_type`, `allocation`, `market_value`,
  `native_currency`) — read-only reuse, no change.
- **`/api/portfolio/summary`** (`cash_cad`, `balance_cad`) — read-only
  reuse, no change.
- **`/api/portfolio/history?range=ALL`** (`getPortfolioHistory`,
  `lib/api/positions.ts`) — called a second time, with a fixed range, from
  the same existing route.
- **`ChartTooltipContent`'s `formatter` prop** (`components/ui/chart.tsx`)
  — existing capability, newly exercised by this component.

### New Dependencies
None — no new packages, no new backend routes or fields.

### Breaking Changes
None. The one component prop addition (`AllocationDonutChartProps.formatter`)
is optional and additive.
