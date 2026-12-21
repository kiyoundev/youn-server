# #10.6: Challenges & Notes

## Potential Challenges
1. **Blocked by #69.** The quotes batch needs #69's cached `.info` lookup (previous close, currency, type). Starting early means building it twice. Order is fixed: #69, then #10.6.
2. **Listing identity.** `AVGO` (US stock) and `AVGO.TO` (CDR) are different securities. Uniqueness is on the full upper-cased symbol, so both can be starred; the star reads by exact symbol match.
3. **Case and spacing.** `avgo.to` typed in a URL must find the same star. Both the model validator and the page upper-case before comparing.
4. **N lookups for one tile.** Up to 50 tickers → 50 `.info` calls on a cold cache. The per-ticker 15 s cache and a semaphore bound it; the tile polls every 30 s so most polls are warm. Past ~15 starred tickers a cold load may take a few seconds; acceptable for a solo app, revisit with #78.
5. **A bad ticker.** Without validation a hand-typed junk symbol can be starred. It renders as "Price unavailable" and can be unstarred from its page. Accepted by design.
6. **Price and change disagree slightly.** Price is `PriceService`'s (Finnhub for US), previous close is Yahoo's, so `change_pct` can differ from Yahoo's own figure by a few hundredths during market hours. Accepted for consistency with Holdings.
7. **Name collision.** `/watchlist` (page) is the wishlist `Product` tracker; `/api/watchlist` and `StarredTicker` back only the portfolio tile. Keep `/api/items` and `/api/watchlist` straight in docs and code comments.
8. **Nav search filter.** `nav.tsx` hides mock-watchlist tickers from search results. It must not start hiding real starred tickers; it keeps reading the mock until #80 replaces the whole directory.
9. **Migration on the Pi.** New table needs the migration to run on deploy; the Pi rebuild (`docker compose up -d --build`) runs Alembic on start. Verify after deploy.

## Key Differences
| Aspect | Old issue text | Target |
|--------|---------------|--------|
| Ticker validation | Finnhub `validate_ticker` (US only) | Format check only |
| Tile change % | Finnhub `dp` via extended `get_price()` | `PriceService` price vs Yahoo previous close |
| Quote source | New per-ticker REST loop | #69's shared cached `.info` service |
| Ticker identity | Bare ticker | Yahoo symbol per listing |
| Tile "+" | Unspecified | Left for #80's add dialog |

## Rollback Plan
1. Revert the frontend commits (star back to local state, tile back to mock); the new routes are additive and can stay.
2. Drop the table only if needed: `alembic downgrade -1` (removes `starred_tickers`; starred data is lost).
3. Verify `/portfolio` and `/market/AAPL` render.
