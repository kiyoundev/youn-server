# #80: Challenges & Notes

## Potential Challenges
1. **Yahoo's ranking is noisy.** `avgo` returns leveraged ETFs before the Toronto CDR; `max_results` caps before our filter, so asking for 8 can leave 2 rows. Ask for 15, filter, then cut to 8, and sort exact-symbol-first. Looks-alike noise below the exact match remains and is accepted.
2. **Class shares.** Yahoo writes `BRK-B`; people type `BRK.B`. Only a single-letter suffix is rewritten, so exchange suffixes (`.TO`, `.NE`) are never touched. Covered by tests.
3. **CDR detection.** Yahoo types CDRs as ETF with no fund data; the name is the only tell. Rule limited to Toronto/NEO listings containing `\bCDR\b`, so a US ETF is never mislabelled.
4. **Races and flicker.** Results are keyed by the debounced query, so an old response cannot overwrite a newer one; no `keepPreviousData`, so the list briefly shows a loading row on each new query rather than wrong results.
5. **cmdk filtering.** `shouldFilter` hides Yahoo matches whose text doesn't contain the query (Yahoo matches on names, aliases). Filtering is turned off and the own-ticker section is filtered by hand.
6. **Two behaviours in one component.** Nav navigates, dialog toggles stars. A `mode` prop, not a fork, keeps the dropdown identical; the star's click target must not hijack the nav row click (display-only in nav).
7. **Star toggle in flight.** Enter pressed twice on one row must not double-POST (409 is also tolerated). In-flight rows ignore input.
8. **Names go stale.** Starred `name` is a snapshot from when it was starred; a company rename isn't reflected. Cosmetic.
9. **Unofficial API.** Search can fail or change shape; every failure shows an error row and never breaks the nav or the own-ticker section. Timeout abandons the executor thread (Pi pool ≈ 8; the 10 min cache and per-query lock bound it; see #78).
10. **Hidden on `/watchlist`.** The page uses the nav slot; search isn't shown there. Unchanged.

## Key Differences
| Aspect | Current | Target |
|--------|---------|--------|
| Search source | 10 mock tickers | Yahoo `Search`, filtered |
| Own tickers | Mock watchlist, ticker only | Real holdings + starred, with names |
| Typo + Enter | Opens a page with generated data | "No match for X", no navigation |
| Watchlist tile "+" | Does nothing | Opens a dialog that stars from search |
| Row | symbol + name | symbol, name, badge, exchange, star state |

## Rollback Plan
1. Revert the frontend commit (nav returns to the mock directory); the `/search` route and `name` fields are additive and can stay.
2. Verify the nav search opens `/market/AAPL` again.
