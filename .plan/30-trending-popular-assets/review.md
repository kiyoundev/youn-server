# #30: Review

## AI Review
<!-- Populated by running `/code-reviewer` before the final commit -->
### Code review: #30 Popular Assets — 2026-12-20

Scope: uncommitted changes (`services/trending.py`, route, schema, tests, carousel tile, portfolio page, `TickerLogo`, ticker-page logo). This is a self-review: the reviewer also wrote the code, so it is not an independent check.

**Summary:** adds a live top-10 of US stocks and ETFs by dollar volume, served from a cached backend route into the existing carousel. The design fits the codebase and the plan. Bad values from Yahoo are not handled, and "View Details" shows the wrong chart for some cards.

**Verdict:** [ ] Approve | [x] Request Changes | [ ] Comment

**Follow-up, 2026-12-20:** M1, M2, M3 and minor 2 are fixed. The findings below describe the code as reviewed.

| Finding | Fix | Checked by |
|---|---|---|
| M1 | non-finite or non-numeric values skip the quote; fractional volume is truncated; an unusable `size` becomes `null` | new tests; 958 backend tests pass |
| M2 | a quote with volume below 1 is skipped, so an all-zero pool serves the last good list, or 503 | new tests |
| M3 | the ticker page takes the listing's currency from `GET /api/positions`, not the mock holdings | type check and lint only; not opened in a browser |
| Minor 2 | constant comments moved above their constants | — |

#### Critical

None.

#### Major

**M1. `services/trending.py` `_to_asset`: one bad value breaks the whole list** (reproduced)

| Value in one quote | Result |
|---|---|
| fractional volume (`10.5`) | whole refresh fails: stale list, or 503 if there is none |
| non-numeric price (`"n/a"`) | whole refresh fails, same as above |
| `NaN` price | accepted, cached 30s, and the route answers **500** |

The plan's rule is to skip an unusable quote. `get_price_history` already guards against `NaN` for the same reason. Suggested:

```python
    if not ticker or not all(isinstance(v, (int, float)) and math.isfinite(v) for v in (price, volume, change_pct)):
        return None
    ...
        volume=int(volume),
```

`size` needs the same finite check, falling back to `None`.

**M2. `services/trending.py`: zero volume is accepted as a good result** (handling reproduced; whether Yahoo sends it is unknown)

If `regularMarketVolume` is 0 before the open, every dollar volume is 0, the order is arbitrary and `stale` is `false`. Suggested: treat `volume <= 0` as unusable in `_to_asset`, so an all-zero pool counts as a failure and the last good list is kept. With no earlier list this gives 503 until the open, which may or may not be preferred (see Questions).

**M3. "View Details" loads the CAD chart for AAPL and MSFT** (history calls reproduced; page not opened)

`market/[ticker]/page.tsx` takes `native_currency` from the **mock** holdings, which list AAPL and MSFT as CAD. The chart then loads the `.TO` listing:

| Ticker | Card price (USD) | Last close on the detail chart |
|---|---|---|
| AAPL | 337.76 | 47.23 |
| MSFT | 452.15 | 31.42 |

The old carousel linked to the same page, so this predates #30, but live cards make it visible. It belongs to #69. A smaller fix is to take the currency from `GET /api/positions` instead of the mock.

#### Minor

1. `services/trending.py` threads: `asyncio.wait_for` stops waiting after 5s, but `yf.screen` keeps running for up to its 30s default. If Yahoo hangs under steady traffic, abandoned threads can occupy much of the default executor (about 8 on the Pi), which `prices.py` also uses.
2. `services/trending.py` constants: each comment sits under the constant it describes, so it reads as describing the next one. Move the comments above.
3. `popular-assets-tile.tsx` stale tooltip: tooltips generally do not open on touch, so a phone would show only the dashed border (not tested).
4. `popular-assets-tile.tsx`: an unchanged price shows in the error colour. This is carried over from the old card; Holdings uses a neutral colour.
5. `market/[ticker]/page.tsx:51` still has its own `fmtCompact`, identical in purpose to the new one in `lib/format.ts`.
6. `lib/api/api-client.ts` `request()` has no timeout, so a hung backend leaves the spinner up. Predates #30.
7. Scope: the Holdings currency format and the ticker-page logo are not part of #30. Name them in the commit message or commit them separately.

#### Tests

| Area | Covered |
|---|---|
| Ranking, mapping, filters | yes |
| Cache, single flight, cooldown, timeout | yes |
| Pool failure, stale list, 503 | yes |
| `NaN`, wrong type, zero volume | no (M1, M2) |
| Auth on the new route | no automated test here; `main.py` applies `verify_api_key` to the router |
| Frontend | no (#29) |

#### Done well

- One lock with a re-check, plus a short failure cache, so a Yahoo outage does not queue up timeouts.
- A pool with no usable rows counts as a failure, so a renamed Yahoo field cannot replace a good list with an empty one.
- The tile covers both kinds of stale data: `stale: true` and a failed poll with old data.
- Tests use the real yfinance query classes and a fake clock, with no network.

#### Questions

- Before the US market opens, should the list show the previous session, or is 503 acceptable when there is no earlier list? This needs one live check before the open.

---

## Tech Lead Review
<!-- Populated when PR review comments arrive -->

| # | Comment | File / Line | Status |
|---|---------|-------------|--------|
