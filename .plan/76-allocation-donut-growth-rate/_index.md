# #76: Real Allocation Donut & Growth Rate on /portfolio

## PR / Branch
- **Branch:** `feature/76-allocation-donut-growth-rate`
- **PR Title:** `main | feature - 76 - Allocation donut growth rate`

## Task Status
| Step | Status | File |
|------|--------|------|
| Context & Planning | ✅ Done | [context.md](context.md) |
| Implementation | 🟨 Shipped (4c811af); manual checks pending | [implementation.md](implementation.md) |
| Challenges | ✅ Done | [challenges.md](challenges.md) |
| Review | ⬜ Not started | [review.md](review.md) |

## Success Criteria
- [ ] Donut renders real Stocks (Stock + CDR merged) / ETF / Cash slices, sourced from `/api/positions` + `/api/portfolio/summary` — no `allocationData` mock remains in `page.tsx`
- [ ] GIC slice is omitted entirely (no real GIC holding exists today — confirmed against the actual ledger) rather than faked
- [ ] Hovering a slice shows that category's current CAD value and its whole-number % of `balance_cad` (no decimals)
- [ ] Center "Growth Rate" shows the real ALL-time, deposit-adjusted net return %, replacing the hardcoded `"36%"`
- [ ] Growth Rate's data comes from a second, unpolled `getPortfolioHistory("ALL")` call, independent of the chart's selected range — no backend changes
- [ ] A null/unavailable `balance_cad` (the existing fx-unavailable edge case) shows a clear empty state, not a crash or a wrong 100%
- [ ] No backend files are touched — this ships as a frontend-only change

## Estimated Effort
- Implementation: **1.5h**
- Testing (manual, no frontend test suite yet — #29 open): **0.5h**
- **Total: ~2h** (re-estimated from the issue doc's ~2.5h after `/grill-me` found the donut and tooltip need zero backend work — only the center stat needed a new, still backend-free, data fetch)
