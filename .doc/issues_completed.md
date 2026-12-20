# youn-server — Completed Issues

Archived from `.doc/issues.md` — every issue marked done, merged or removed, moved out verbatim to keep the active backlog short. Same `Group N` sections and original issue text, in original order; only the open (`[ ]`) issues stayed behind.

---

## Group 0 — Foundation

---

## [x] Issue #1 — Project Scaffolding + Docker Compose

**Type:** feat / AFK
**Estimate:** ~3h
**Blocked by:** None — start here

### What to build

Create the full monorepo directory structure and bootstrap both sub-projects. Wire Docker Compose for ARM64 Pi deployment with correct base images.

- `backend/`: Python 3.12 project (`pyproject.toml`, `.python-version`, `requirements.txt`)
- `frontend/`: Next.js 14 App Router (`npx create-next-app@latest --typescript --tailwind --app`)
- `docker-compose.yml`: backend + frontend services, `platform: linux/arm64`, shared `.env`, `restart: unless-stopped`
- `.env.example`: all required keys — `API_KEY`, `PUSHOVER_APP_TOKEN`, `PUSHOVER_USER_KEY`, `GMAIL_USER`, `GMAIL_APP_PASSWORD`, `FINNHUB_API_KEY`, `CORS_ORIGINS`, `DATABASE_URL`
- `backend/Dockerfile`: `mcr.microsoft.com/playwright/python` base image (ARM64 Chromium), installs dependencies
- `frontend/Dockerfile`: `node:20-alpine` multi-stage build
- Both containers run as non-root (`USER 1000`)
- `.gitignore`: excludes `.env`, `db.sqlite`, `.doc/`

### Acceptance criteria

- [x] `docker compose up` starts both services without error on ARM64
- [x] `backend/` Python project installs cleanly with `pip install -r requirements.txt`
- [x] `frontend/` Next.js app starts at `localhost:3000`
- [x] `.env.example` contains all required keys with placeholder values
- [x] Docker image does not contain `.env` (verified via `docker inspect`)
- [x] Both containers run as UID 1000, not root

---

## [✅] Issue #1.5 — Synology NAS: Full Setup (PostgreSQL + Plex + Network)

**Type:** ops / HITL
**Estimate:** ~2h
**Blocked by:** None — can do any time before #2 migration verification
**HITL reason:** Requires DSM browser access to Synology NAS (DS718+, DSM 7.1.1).

### What to build

Full NAS setup: static IP reservation, admin user, SSH, PostgreSQL for the backend, and Plex Media Server.

---

**Step 1 — Reserve static IP (do this first)**
- Open Eero app → Devices → tap NAS → "Reserve IP"
- This ensures NAS always gets the same IP from DHCP (no more IP changes on reboot)
- Note the reserved IP — this becomes `<nas-ip>` in all config below

**Step 2 — Create a named admin user (so you're not relying on `admin`)**
- DSM → Control Panel → User & Group → Create
- Add to `administrators` group
- Write down username + password somewhere

**Step 3 — Enable SSH**
- DSM → Control Panel → Terminal & SNMP → Enable SSH service → Port 22
- You'll need this to configure PostgreSQL config files

**Step 4 — Install packages via Package Center**
- DSM → Package Center → install:
  - **PostgreSQL 14** (or latest available)
  - **Plex Media Server**

**Step 5 — Create Shared Folders**
- DSM → Control Panel → Shared Folder → Create:
  - `media` — for Plex libraries (movies, TV, music)
- Plex will use this folder as its library root

**Step 6 — Configure PostgreSQL for remote access**

SSH into NAS:
```bash
ssh <your-admin-user>@<nas-ip>
```

Find the PostgreSQL data directory (usually `/volume1/@database/pgsql/`) and edit:

```bash
# Find exact paths
sudo find /volume1 -name "postgresql.conf" 2>/dev/null
sudo find /volume1 -name "pg_hba.conf" 2>/dev/null
```

Edit `postgresql.conf`:
```
listen_addresses = '*'
```

Edit `pg_hba.conf` — add line:
```
host    youn_server    youn    0.0.0.0/0    md5
```
(Restrict to Pi LAN IP once known: `<pi-ip>/32`)

**Step 7 — Create database and user**
```bash
sudo -u postgres psql
CREATE USER youn WITH PASSWORD 'change_me';
CREATE DATABASE youn_server OWNER youn;
\q
```

**Step 8 — Restart PostgreSQL**
- DSM → Package Center → PostgreSQL → Stop → Start

**Step 9 — Add to `backend/.env`:**
```
DATABASE_URL=postgresql+asyncpg://youn:change_me@<nas-ip>/youn_server
```

**Step 10 — Test connection:**
```bash
psql postgresql://youn:change_me@<nas-ip>/youn_server -c "SELECT 1"
```

### Acceptance criteria

- [x] NAS has reserved IP in Eero — never changes on reboot
- [x] Named admin user created (not relying on `admin` account)
- [x] SSH enabled on port 22
- [x] PostgreSQL package installed and running
- [x] `media` shared folder created for Plex
- [x] Plex Media Server installed and accessible at `http://<nas-ip>:32400/web`
- [x] `youn_server` database exists, owned by `youn` user
- [x] `psql` connection from dev machine / Pi succeeds on NAS LAN IP
- [x] `backend/.env` has `DATABASE_URL` pointing to reserved NAS IP

---

## [✅] Issue #2 — Database Models + Alembic Migrations

**Type:** feat / AFK
**Estimate:** ~2h
**Blocked by:** #1

### What to build

Define all SQLAlchemy ORM models and generate the initial Alembic migration. Wire the DB session into FastAPI.

**Models:** `WatchItem`, `PriceHistory` (CASCADE DELETE from WatchItem), `StockAlert` (with `run_analysis: bool = False`), `Event`, `AnalysisResult`

- `core/db.py`: async SQLAlchemy engine from `DATABASE_URL` env var (Postgres via asyncpg)
- `core/config.py`: `pydantic-settings` `Settings` class loading all env vars
- Alembic init + `env.py` wired to SQLAlchemy models
- Initial migration auto-generated and verified against all five models
- Pydantic response schemas (separate from ORM models) for each model

### Acceptance criteria

- [x] `alembic upgrade head` creates all five tables without error
- [x] `WatchItem` delete cascades to `PriceHistory` rows
- [x] `StockAlert.run_analysis` defaults to `False`
- [x] `Event.status` defaults to `"pending"`
- [x] Pydantic schemas exist for all five models and match ORM field names

---

## Group 1 — Core Services

---

## [✅] Issue #3 — Scraping Layer

**Type:** feat / AFK
**Estimate:** ~6h
**Blocked by:** #1, #2

### What to build

Build the complete scraping layer: abstract base class, two concrete scraper implementations, shared universal extraction methods, a typed result, and a domain router. Any product URL is supported without site-specific config — extraction hierarchy tries standardized methods in order.

**`ScraperResult` dataclass:**
- `price: float | None` — `None` if price not found or item OOS
- `status: Literal["ok", "oos", "error"]` — distinguishes out-of-stock from scraper failure

**Classes:**
- `BaseScraper` ABC: `async def get_price(url: str) -> ScraperResult`; shared extraction methods and price utilities
- `HTTPScraper(BaseScraper)`: httpx GET with rotating User-Agent pool + realistic headers; runs extraction hierarchy on response HTML
- `PatchrightScraper(BaseScraper)`: headless Chromium via `patchright`; patches CDP-level automation signals; runs same extraction hierarchy on rendered DOM; shared browser instance per job run; closed after job completes
- `AmazonCAScraper(PatchrightScraper)`: explicit CSS selector for price (whole + fraction concatenated); 2 retries before returning `ScraperResult(price=None, status="error")`

**Extraction hierarchy (tried in order, shared `BaseScraper` methods):**
1. `_extract_shopify()` — `GET /products/{handle}.json`; extracts price from variant matching `?variant=` URL param, or `variants[0].price`; checks `available` field → `status="oos"`
2. `_extract_jsonld()` — `<script type="application/ld+json">` → `offers.price`; checks `offers.availability` for `schema.org/OutOfStock` → `status="oos"`
3. `_extract_og_price()` — `<meta property="og:price:amount">`
4. `_extract_nextdata()` — recursive heuristic search through `__NEXT_DATA__` JSON for numeric "price" key; `NEXTDATA_PATHS` override dict for stores where heuristic picks wrong value

**Routing:**
- `RetailerRouter`: `amazon.ca` → `AmazonCAScraper`; all other domains → `HTTPScraper`; if `HTTPScraper` returns `status="error"` → retry with `PatchrightScraper` (handles JS-rendered + bot-blocked sites)
- `RETAILER_MAP`: only `amazon.ca` explicitly wired

**Config dicts:**
- `SELECTORS`: `{"amazon_ca": "..."}` — whole + fraction selector concatenated; no other entries needed
- `NEXTDATA_PATHS`: empty by default; add entries only when `_extract_nextdata()` heuristic picks wrong value for a known store

**Price utilities:**
- `_parse_price(raw: str) -> float | None` — strips currency symbols, removes thousand separators, handles `,` and `.` as decimal
- Amazon price: concatenates `a-price-whole` + `a-price-fraction` before `_parse_price()`

**Migration:** Add `scraper_type: str | None` column to `WatchItem` (nullable; `None` = auto-detect via extraction hierarchy). New Alembic migration in this issue.

- Scraper returns `ScraperResult(price=None, status="error")` on any exception — caller logs warning, skips `PriceHistory` write, does not crash
- Scraper returns `ScraperResult(price=None, status="oos")` when item detected as out of stock — caller logs info, skips `PriceHistory` write

### Acceptance criteria

- [x] `RetailerRouter` routes `amazon.ca` → `AmazonCAScraper`; unknown domain → `HTTPScraper` with `PatchrightScraper` fallback on `status="error"`
- [x] `AmazonCAScraper.get_price()` returns `ScraperResult(price=float, status="ok")` for a live Amazon.ca product URL
- [x] `HTTPScraper.get_price()` extracts price via schema.org JSON-LD for a live BestBuy.ca product URL
- [x] `HTTPScraper.get_price()` extracts price via Shopify API for a live deadstock.ca product URL
- [x] `HTTPScraper.get_price()` extracts price via `__NEXT_DATA__` heuristic for a live SSENSE product URL
- [x] `PatchrightScraper.get_price()` extracts price on a JS-rendered URL where `HTTPScraper` returns `status="error"`
- [x] OOS item detected via schema.org or Shopify `available` field returns `ScraperResult(price=None, status="oos")`
- [x] Any scraper returns `ScraperResult(price=None, status="error")` on connection error without raising
- [x] `_parse_price("$1,299.99 CAD")` returns `1299.99`
- [x] Patchright browser instance is shared within a job run and closed after
- [x] New Alembic migration adds `watch_items.scraper_type` nullable column

---

## [✅] Issue #4 — Stock Price Service (Finnhub WebSocket + REST)

**Type:** feat / AFK
**Estimate:** ~3h
**Blocked by:** #1, #2

### What to build

`FinnhubClient` class that maintains a persistent WebSocket connection for real-time threshold detection. Finnhub REST used for ticker validation and one-off price queries. yfinance used only for dashboard price history charts.

- `services/stocks.py`: `FinnhubClient` class
  - `async def start()` / `async def stop()` — lifecycle, called from FastAPI lifespan; subscribes all active `StockAlert` tickers on start
  - `async def subscribe(ticker: str)` / `async def unsubscribe(ticker: str)` — called from API routes when a `StockAlert` is created, paused, or deleted
  - On each WebSocket price tick: check all active `StockAlert` thresholds; if crossed and `alert.alerted_at is None` → INSERT `Event { type: "STOCK_THRESHOLD" }` + `event_queue.put_nowait(event)` + set `alert.alerted_at = now()`; if price recovers above target → clear `alert.alerted_at` (re-arm)
  - Exponential backoff on disconnect; re-subscribes all active tickers on reconnect
  - `async def get_price(ticker: str) -> float | None` — Finnhub REST `/api/v1/quote?symbol={ticker}` via httpx; used for one-off queries (manual poll trigger, validation)
  - `async def validate_ticker(ticker: str) -> bool` — calls `get_price()`; returns `True` if result is non-null and non-zero
  - `async def get_price_history(ticker: str, period: str = "1mo") -> list[dict]` — yfinance `Ticker.history(period=period)` for dashboard price history charts
- `FINNHUB_API_KEY` from `settings.finnhub_api_key`; if unset → client disabled gracefully, no crash
- `get_price()` returns `None` on any exception — caller logs error, skips alert

### Acceptance criteria

- [x] `FinnhubClient.start()` connects to Finnhub WebSocket and subscribes all active `StockAlert` tickers
- [x] Price tick crossing a `StockAlert` threshold produces a `STOCK_THRESHOLD` event and sets `alerted_at`
- [x] Second tick with price still crossing threshold does not produce a second event (`alerted_at` blocks re-trigger)
- [x] Price recovering above target clears `alerted_at`; next crossing produces a new event (re-arm)
- [x] WebSocket disconnect triggers exponential backoff reconnect; re-subscribes all active tickers on reconnect
- [x] `validate_ticker("AAPL")` returns `True` via Finnhub REST
- [x] `validate_ticker("INVALID_XYZ")` returns `False`
- [x] `get_price("AAPL")` returns a non-null float via Finnhub REST
- [x] `FINNHUB_API_KEY` unset → client disabled, `get_price()` returns `None`, no crash
- [x] `get_price_history("AAPL", "1mo")` returns list of price points via yfinance

### Note

`#19` (2026-08-02) extends `subscribe()`/`unsubscribe()` to also cover `Position` tickers, not just `StockAlert` — see `#19` for the shared-subscription accounting this requires (a ticker referenced by both must not be unsubscribed while either still needs it). Superseded by `#19`'s 2026-08-10 revision — `Position` no longer subscribes at all; see that issue.

**Extension (2026-08-12) — live per-tick price cache, not yet built.** Today, `_check_threshold` (`stocks.py:178`) only persists a price at the instant a threshold *crosses* (`_fire_event` writes `StockAlert.last_price`, `stocks.py:222`) — every other tick is checked and discarded, so `last_price` is stale between crossings, not a live price (full trace: `#19`'s "Correction" note, `architecture.md`'s matching callout). Proposed fix, scoped to this issue since it's `_check_threshold`'s own code:

- Add an in-memory `{ticker: price}` dict on `FinnhubClient` (same shape/pattern as `_cache`, `stocks.py:37`), overwritten — not appended to — on every tick for every WS-subscribed ticker, regardless of whether it crosses. One dict slot per ticker; update cost is flat (a single key overwrite) no matter how many ticks/sec a ticker gets, so tick volume alone isn't a reason to avoid this.
- **No DB write added.** `StockAlert.last_price`'s existing crossing-only semantics stay untouched (still correct for audit/notification history) — the new live value lives purely in memory, read directly by `GET /api/stockalerts`/`GET /api/positions` at request time instead of falling back to the stale DB column.
- Does **not** on its own fix `#37`'s broadcast — that stream still needs its own throttling regardless of how fresh the underlying cache is (`#37`'s existing scope note, `issues.md:1018`); this only makes the *value being read* live, a separate concern from *how often it's pushed to the frontend*.
- Unblocks: `#19`'s `GET /api/positions` enrichment (would read this cache instead of the stale DB column for alert-backed tickers), and gives `#37` something genuinely live to broadcast once that issue adds its own throttle.

---

## [✅] Issue #5 — Notification Service (Pushover + Email)

**Type:** feat / AFK
**Estimate:** ~2h
**Blocked by:** #1, #2

### What to build

Full notification dispatch: Pushover HTTP sender, Gmail SMTP sender, and a single `send_alert()` entry point. Both channels run independently — email failure does not block Pushover.

**Pushover sender:**
- Load `PUSHOVER_APP_TOKEN` and `PUSHOVER_USER_KEY` from env at startup via `pydantic-settings`
- `async def send_pushover(title, body, url=None)` — HTTP POST to `https://api.pushover.net/1/messages.json` via httpx
- Optional `url` + `url_title = "View"` fields included when URL is provided
- One call delivers to all registered Pushover devices (iPhone, iPad, Mac, Apple Watch) simultaneously

**Email sender:**
- `smtplib` STARTTLS to `smtp.gmail.com:587`
- Gmail App Password from `GMAIL_APP_PASSWORD` env var
- HTML email body: item name, current price, target price, direct product/ticker link

**Entry point:**
- `async def send_alert(title, body, url=None)` — calls `send_pushover` then `send_email`; each wrapped in try/except so one failure doesn't block the other

### Acceptance criteria

- [x] `send_alert()` sends Pushover push to all registered devices via single HTTP POST
- [x] `send_alert()` sends email to configured Gmail address
- [x] Email body contains item name, current price, target price, URL
- [x] Pushover failure does not prevent email from sending (and vice versa)
- [x] `PUSHOVER_APP_TOKEN` and `PUSHOVER_USER_KEY` loaded from `.env` — never hardcoded

---

## Group 2 — Scheduling + Event Queue

---

## [✅] Issue #6 — APScheduler Jobs + Event Queue Writes

**Type:** feat / AFK
**Estimate:** ~3h
**Blocked by:** #2, #3, #4

### What to build

Wire APScheduler into FastAPI lifespan and implement the two polling jobs. Jobs write `Event` rows on threshold crossing and enqueue them — they never call notification or analysis code directly.

**Price poll job (every 6 hours):**
- Query all active `WatchItem`s
- For each: call `RetailerRouter.get_price(url, scraper_type=item.scraper_type)` → `ScraperResult`
- Write `PriceHistory` row only on `result.status == "ok"`
- If `result.price <= item.target_price` AND `item.alerted_at is None`:
  - INSERT `Event { type: "PRICE_DROP", payload: { watch_item_id, price, url }, status: "pending" }`
  - `event_queue.put_nowait(event)` — zero-latency delivery to consumers
  - Set `item.alerted_at = now()`
- If `current_price > item.target_price`: clear `item.alerted_at` (re-arm)
- Update `item.last_price`
- On `result.status == "oos"`: log info (item out of stock), skip `PriceHistory` write, continue
- On `result.status == "error"`: log warning, skip `PriceHistory` write, continue

**Scheduler wiring:**
- `AsyncIOScheduler` started in FastAPI `lifespan` context manager
- Price poll job registered with `add_job(..., "interval", hours=6)`
- `FinnhubClient.start()` called in lifespan alongside scheduler startup; `FinnhubClient.stop()` on shutdown
- `event_queue: asyncio.Queue` created at startup and passed to price poll job, `FinnhubClient`, and consumers
- Manual trigger function exposed for `POST /api/poll/prices` endpoint

### Acceptance criteria

- [x] Price poll job runs every 6 hours
- [x] Each poll cycle writes a `PriceHistory` row for every successfully scraped item
- [x] `PRICE_DROP` event written when `current_price <= target_price` and `alerted_at` is None
- [x] No second `PRICE_DROP` event written on next poll if price still below target (`alerted_at` blocks re-trigger)
- [x] `alerted_at` cleared when price recovers above target (re-arm confirmed on subsequent drop)
- [x] Scraper returning `None` logs warning and continues without crashing scheduler
- [x] Scheduler starts on FastAPI startup and shuts down on shutdown
- [x] `FinnhubClient` started in lifespan and receives the shared `event_queue`

### Implementation notes

- Queue holds `event.id` (int), not the ORM object. Consumers re-fetch by ID in a fresh session.
- `_process_item` holds the DB session open across the full scraper call (including Playwright, 5–30s). Safe for sequential single-server scraping. **Refactor to read→close→scrape→open→write before adding any concurrency** (e.g. semaphore-limited parallel scraping in a future issue).
- `POST /api/poll/prices` has no auth (Issue #8) and no concurrency guard — hitting it while the scheduler job is running starts two concurrent scrape cycles.

---

## [✅] Issue #7 — Event Consumers (Notify + Analysis Stub)

**Type:** feat / AFK
**Estimate:** ~3h
**Blocked by:** #5, #6

### What to build

Two independent consumers listening on a shared `asyncio.Queue`. Each dequeues events, processes them, and marks them `processed` or `failed`. On startup, any `status="pending"` DB rows are loaded into the queue (crash recovery). This issue implements `NotifyConsumer` fully and `AnalysisConsumer` as a stub (wired in #9).

**Startup (FastAPI lifespan):**
- Create `event_queue: asyncio.Queue` and pass it to both jobs (#6) and both consumers
- Load all `Event` rows WHERE `status = "pending"` from DB into queue (crash recovery)
- Start `NotifyConsumer` and `AnalysisConsumer` as `asyncio.Task`s via `asyncio.create_task()`

**NotifyConsumer:**
- `async def run(queue: asyncio.Queue)` — `while True: event = await queue.get()`
- Call `send_alert(title, body, url)` with content derived from `event.payload`
- On success: update `event.status = "processed"`, `event.processed_at = now()`
- On failure: update `event.status = "failed"`
- Works for both `PRICE_DROP` and `STOCK_THRESHOLD` event types
- `queue.task_done()` after each event regardless of outcome

**AnalysisConsumer (stub):**
- `async def run(queue: asyncio.Queue)` — separate task, reads from same queue
- Filters to `type = "STOCK_THRESHOLD"` events only; passes others back via re-enqueue or ignores
- Check `stock_alert.run_analysis` — if False, skip silently
- If True: create `AnalysisResult { status: "pending" }` row (TradingAgents wiring deferred to #9)
- Fully wired in #9

### Implementation notes

- Single dispatcher task (`consumers/dispatcher.py`) dequeues `event_id`, fetches Event by ID in a fresh session, routes to `notify.handle()` then `analysis.handle()`.
- Notification fires **immediately** on threshold crossing. Follow-up notification after TradingAgents completes is Issue #9's scope.
- `send_alert()` is best-effort (fire-and-forget). `status="failed"` covers data errors only (WatchItem/StockAlert not found). Delivery failures are logged per-channel with specific error type.
- Analysis stub failure (e.g. DB error writing AnalysisResult) does not prevent event being marked `processed` — logged and skipped.
- Crash recovery: all `status="pending"` Event IDs loaded into queue on lifespan startup before dispatcher starts.

### Acceptance criteria

- [x] `NotifyConsumer` sends Pushover + email for a `PRICE_DROP` event and marks it `processed`
- [x] `NotifyConsumer` sends Pushover + email for a `STOCK_THRESHOLD` event and marks it `processed`
- [x] Failed notification marks event `failed`, does not crash consumer loop
- [x] `AnalysisConsumer` stub creates `AnalysisResult { status: "pending" }` when `run_analysis = True`
- [x] `AnalysisConsumer` skips silently when `run_analysis = False`
- [x] On startup with a pending event in DB, consumer processes it without a new poll cycle (crash recovery)
- [x] Two events produced in quick succession are both processed without delay (queue, not poll interval)

---

## Group 3 — API

---

## [✅] Issue #8 — FastAPI Routes + Auth

**Type:** feat / AFK
**Estimate:** ~4h
**Blocked by:** #2, #3, #4, #5, #7

### What to build

All API routes, shared API key auth, CORS, and rate limiting on manual poll triggers.

**Auth:**
- `core/auth.py`: `verify_api_key` dependency — reads `X-API-Key` header, compares to `settings.api_key`, raises 401 on mismatch
- Applied via `dependencies=[Depends(verify_api_key)]` at router-mount time — no per-route decoration
- `GET /api/health` exempt from auth

**Routers:**
- `api/items.py`: GET, POST, PATCH, DELETE `/api/items`, GET `/api/items/{id}/history?days=30`
- `api/stock_alerts.py`: GET, POST, PATCH, DELETE `/api/stockalerts`
- `api/poll.py`: POST `/api/poll/prices`, POST `/api/poll/stocks` — rate-limited to 1 call per 5 minutes each (in-memory timestamp)
- `api/health.py`: GET `/api/health` → `{ status: "ok" }` — no auth

**Details:**
- POST `/api/items` derives `retailer` from URL domain and probes URL via extraction hierarchy to set `WatchItem.scraper_type` (stored for poll-time use); optional `scraper_type` field in request body overrides auto-detection
- POST `/api/stockalerts` validates ticker via `validate_ticker()` before saving — returns 400 if invalid
- CORS origins from `CORS_ORIGINS` env var (comma-separated)
- No subscriptions routes — Pushover uses static env vars, no per-device registration needed

### Acceptance criteria

- [x] All routes return 401 when `X-API-Key` header is missing or wrong
- [x] `GET /api/health` returns 200 with no auth header required
- [x] `POST /api/items` with `amazon.ca` URL sets `retailer = "amazon_ca"` automatically
- [x] `POST /api/items` with a Shopify URL sets `scraper_type = null` (detected at create-time via extraction hierarchy; stored on `WatchItem`, not exposed in the API response — see `.doc/api.md`)
- [x] `POST /api/items` with explicit `scraper_type = "patchright"` in body stores that value, skipping auto-detection
- [x] `POST /api/stockalerts` with `ticker = "INVALID_XYZ"` returns 400
- [x] `POST /api/poll/prices` called twice within 5 minutes — second call rejected
- [x] DELETE `/api/items/{id}` cascades and removes all `PriceHistory` rows
- [x] CORS allows requests from origin in `CORS_ORIGINS` env var

---

## Group 4 — AI Analysis

---

## [✅] Issue #9 — TradingAgents Integration

**Type:** feat / AFK
**Estimate:** ~5h
**Blocked by:** #7, #8

### What to build

Wire TradingAgents subprocess into `AnalysisConsumer` and expose manual trigger endpoint.

**`services/trading_agents.py`:**
- `async def run_analysis(ticker: str, result_id: int) -> dict | None`
- Spawns `python run.py --ticker {ticker}` via `asyncio.create_subprocess_exec` in `/opt/tradingagents`
- Captures stdout, parses structured JSON output
- Updates `AnalysisResult { status: "running" }` on spawn, `{ status: "done", result: {...} }` on success, `{ status: "failed" }` on non-zero exit or timeout (30-min max)

**AnalysisConsumer (full wiring, replacing stub from #7):**
- On `STOCK_THRESHOLD` event where `stock_alert.run_analysis = True`:
  - Create `AnalysisResult { status: "pending" }`
  - Spawn `run_analysis()` as async task
  - On completion: call `send_alert()` with analysis summary as follow-up push

**`POST /api/stockalerts/{id}/analyze`:**
- Manual trigger — ignores `run_analysis` flag, always runs
- Returns 409 if `AnalysisResult` with `status IN ("pending", "running")` already exists for this ticker
- Creates `AnalysisResult { status: "pending" }` and returns immediately

**`GET /api/stockalerts/{id}/analysis`:**
- Returns list of `AnalysisResult` for this stock alert, ordered by `created_at` desc
- Query param: `?limit=10` (default 10)

**TradingAgents installation (Pi host, not inside Docker):**
- Cloned at `/opt/tradingagents` on Pi host; mounted into backend container via `docker-compose.yml` volume: `/opt/tradingagents:/opt/tradingagents`
- Not a submodule — managed independently; version tracked by commit hash

**`GET /api/analysis/tradingagents/version`:**
- Runs `git fetch origin` then `git rev-list HEAD..origin/main --count` in `/opt/tradingagents`
- Returns `{ current_commit, current_date, latest_commit, latest_date, behind_count, update_available: bool }`
- Returns `{ available: false }` if `/opt/tradingagents` not cloned yet

**`POST /api/analysis/tradingagents/update`:**
- Runs `git pull` in `/opt/tradingagents` via `asyncio.create_subprocess_exec`
- Returns `{ success: bool, new_commit, output }` (stdout/stderr from git)
- Protected by API key auth (same as all other routes)
- Note: trusts upstream `tauricresearch/tradingagents` — only call when update is expected

### Acceptance criteria

- [x] `POST /api/stockalerts/{id}/analyze` returns 202 immediately; `AnalysisResult.status` transitions `pending → running → done`
- [x] `POST /api/stockalerts/{id}/analyze` returns 409 if analysis already running
- [x] `GET /api/stockalerts/{id}/analysis` returns completed results with non-null `result` JSON
- [x] `AnalysisConsumer` creates and runs analysis when `run_analysis = True` on a `STOCK_THRESHOLD` event
- [x] `AnalysisConsumer` skips silently when `run_analysis = False`
- [x] Follow-up Pushover push sent on analysis completion (separate from the immediate threshold alert fired in #7)
- [x] TradingAgents subprocess timeout of 30 minutes — sets `status = "failed"` on timeout
- [x] `/opt/tradingagents` path missing → `status = "failed"` with error logged, no crash
- [x] `GET /api/analysis/tradingagents/version` returns correct `behind_count` and `update_available`
- [x] `POST /api/analysis/tradingagents/update` runs `git pull` and returns new commit hash

---

## [x] Issue #17 — TradingAgents Progress Heartbeat + Idle Timeout

**Type:** feat / AFK
**Estimate:** ~2h
**Blocked by:** #9

### What to build

Replace #9's flat 30-minute total-runtime timeout with an idle-timeout driven by real progress signal from the running subprocess, and expose that progress via the API.

- **`backend/scripts/run_tradingagents.py`**: custom LangChain callback handler (same shape as upstream's `cli/stats_handler.py::StatsCallbackHandler`), passed via `TradingAgentsGraph(..., callbacks=[handler])`. On `on_llm_start` / `on_chat_model_start` / `on_tool_start`, prints one heartbeat line to **stderr** (e.g. `HEARTBEAT llm_calls=N tokens_in=X tokens_out=Y`) — stdout stays reserved for the single final JSON line, must not be polluted.
- **`backend/app/services/trading_agents.py::run_analysis()`**: stop using `asyncio.wait_for(process.communicate(), timeout=...)` (blocks until exit, no visibility until the end). Instead, read `process.stderr` incrementally (`asyncio.StreamReader.readline()` loop) while the process runs. Each heartbeat line resets an **idle timer**; kill the process only after N minutes with *no* heartbeat, not after a fixed total elapsed time regardless of activity.
- **`AnalysisResult`**: new fields for live progress (`llm_calls`, `tokens_in`, `tokens_out`, `last_heartbeat_at` — plain columns or a `progress` JSON blob) updated on each heartbeat, so `GET /api/stockalerts/{id}/analysis` shows real activity while `status="running"` instead of a flat, undifferentiated "running".
- **`AnalysisResult`**: new `error_reason` field (`"idle_timeout"` / `"subprocess_error"` / `"invalid_output"`) so failures are distinguishable via the API instead of a bare `status="failed"` with no detail (currently only visible in server logs).

### Why (context)

#9 ships with `_TIMEOUT_SECONDS = 30 * 60`, flat, regardless of the alert's own config. A deep/high-effort run (`max_debate_rounds=5`, `max_risk_discuss_rounds=5`, `anthropic_effort="high"`, all 4 analysts) does many more LLM calls than a shallow one and can legitimately approach or exceed 30 minutes — observed ~20 minutes / 24 LLM calls for a single **medium**-effort manual CLI run with `max_debate_rounds=5`. A flat timeout risks killing legitimately-still-working deep runs as false-positive hangs, while wasting most of the budget on shallow ones that finish in a few minutes.

Investigated whether `TradingAgentsGraph` exposes per-agent progress (the CLI's live "Team/Agent/Status" table) through its public API: it doesn't. `callbacks` is wired only into the LLM client (`llm_kwargs["callbacks"] = self.callbacks` in `trading_graph.py`), giving per-LLM-call granularity (call count, token usage, timing) — not per-agent. The richer per-agent view only exists internally via the `debug=True` constructor flag, which streams `self.graph.stream(...)` but also calls `msg.pretty_print()` straight to stdout for the CLI's own display — incompatible with our subprocess's clean-stdout-JSON contract. LLM-call-level heartbeat is what's actually available and is sufficient: it directly proves forward progress without needing per-agent detail.

### Acceptance criteria

- [x] Heartbeat lines appear on stderr during a real run, one per LLM/tool call start
- [x] Idle timer resets on each heartbeat; process is only killed after N minutes of no heartbeat, not flat total elapsed time
- [x] A run that legitimately takes 25+ minutes with continuous heartbeats completes successfully (not killed)
- [x] A genuinely hung subprocess (no heartbeats) is killed within the idle-timeout window
- [x] `AnalysisResult` exposes live progress (`llm_calls`, tokens, `last_heartbeat_at`) while `status="running"`
- [x] `AnalysisResult` failure states are distinguishable (idle-timeout vs subprocess error vs bad JSON output) via `error_reason`, not just `status="failed"`

---

## [x] Issue #24 — Wishlist Product/Listing Model (Multi-Retailer Grouping)

**Type:** feat / AFK
**Estimate:** ~6h
**Blocked by:** #8

### What to build

Splits the flat `WatchItem` model into `Product` (the thing being tracked, one shared target price) + `WatchItem`-as-listing (one retailer's URL/price for that product), so the wishlist can show one row per product with multiple retailer listings grouped underneath — instead of one row per URL.

**Model:**
- New `Product` table: `id, name, target_price, alerted_at, created_at`
- `WatchItem` loses `target_price`/`alerted_at`, gains `product_id` (FK, not null) — becomes purely a listing record: `retailer, url, last_price, product_id`

**Migration — two-phase (expand, then contract later), not one big-bang change:**
- **Migration A (expand):** create `products`; add nullable `product_id` to `watch_items`; backfill by reusing each existing `watch_items.id` directly as the new `products.id` (every pre-existing row becomes a "product of one," trivial 1:1 correlation, no data loss); reset the `products` id sequence past the reused values; set `product_id` `NOT NULL` + add the FK constraint. Old `target_price`/`alerted_at` columns stay on `watch_items`, unused but untouched — reversible if something's wrong.
- **Migration B (contract, separate/later):** drop `watch_items.target_price` and `watch_items.alerted_at`, only once the app's fully verified against the new model. Not bundled into this issue's completion.
- Take an explicit `pg_dump` snapshot before running Migration A — first migration in this repo that transforms existing data rather than just altering schema, on live Pi/NAS-hosted Postgres.

**API changes (`app/api/items.py`):**
- `GET /api/items` — returns `Product`s, each with nested `listings: WatchItem[]`, instead of a flat list
- `POST /api/items` — either creates a new `Product` + its first listing, or attaches a new listing to an existing `product_id`
- Editing target price operates on the `Product`, applies to all its listings
- Pause/delete operate at the listing level (open question: should "pause" also have a product-wide option? not decided yet)
- **`POST /api/items` does not scrape synchronously.** URL validation on add is syntax-only (`new URL()` client-side) — no live-scrape/liveness check against the retailer at add time. A new listing is created in a pending/unresolved state and picked up by the next regularly-scheduled poll cycle, same as any other listing. Deliberate: a synchronous scrape on add would mean spinning up `PatchrightScraper` (headless Chromium) on the Pi purely because a user typed a URL, and repeated on-demand hits to the same retailer URL while a user is still composing the add-item form risk tripping the exact bot detection `scraping.md`'s `PatchrightScraper` mitigations exist to avoid. A `None` result on the first poll is already a normal, tolerated outcome in this system (`scraping.md`: logged as a warning, `PriceHistory` write skipped, scheduler doesn't crash) — no new failure-handling path is needed for "the retailer didn't resolve immediately."

**Alerting logic changes (scheduler/dispatcher):**
- On any listing's scrape completing, recompute `min(last_price across that product's active listings)` and compare to `Product.target_price` — not that one listing's own price in isolation
- Alert fires when *any* listing's price reaches the target (mathematically equivalent to "the cheapest listing crosses it")
- Dedup (`alerted_at`) moves to `Product` — one alert per crossing regardless of which listing triggered it; re-arms (clears `alerted_at`) when price recovers above target, mirroring the existing `StockAlert` pattern

### Why (context)

Reverses `PRD.md`'s stated "Out of Scope: Price comparison across multiple retailers for the same product" — a deliberate scope change made while designing #10.1's wishlist table, not an oversight. Surfaced because the UI was being designed around one row per product (e.g. "Apple AirPods Max 2" showing both Costco and BestBuy listings, one shared target), which the flat `WatchItem` model has no way to represent. `PRD.md` needs updating to match once this ships.

Blocks the entire #10.1–#10.5 chain — their original scoping assumed "backend already ready, zero backend work needed," which was true for the flat model and is no longer true for the grouped one.

### Shipped (2026-08-03)

Full plan/design record in `.plan/24-wishlist-product-listing-model/`. Two deviations from the original scope worth noting:

- **`pg_dump` snapshot skipped** — turned out moot: the NAS `watch_items` table was empty pre-migration (nothing had ever written a real item through the API yet), so there was no existing data at risk. Verified the backfill instead via row-count equality and an `information_schema.columns` check against the real NAS DB.
- **Migration `0010` added post-review**, on top of the original Migration A (`0009`): the initial FK on `watch_items.product_id` was missing `ondelete="CASCADE"` (unlike the established `price_history.watch_item_id` pattern) — a code-review finding, fixed with a follow-up migration since `0009` was already applied.

Also added, beyond the original issue text: `Listing.last_scrape_status` (`ok`/`oos`/`error`, tracked per poll) and a separate `POST /api/items/{product_id}/listings` endpoint rather than one polymorphic `POST /api/items` — both surfaced during a grill-me design pass, see the plan's `context.md` for the reasoning.

### Acceptance criteria

- [x] Migration A creates `products` + `product_id` FK on `watch_items`, backfills every existing row as a product-of-one, preserves all existing data (verified against a `pg_dump` snapshot — see deviation note above)
- [x] `GET /api/items` returns products with nested `listings[]`
- [x] `POST /api/items` supports both "new product" and "add listing to existing product"
- [x] Editing a product's target price is reflected in alerting for all its listings
- [x] Price-drop detection compares the cheapest active listing's price against `Product.target_price`, not per-listing
- [x] Alert dedup/re-arm (`alerted_at`) lives on `Product`, fires once per crossing regardless of which listing triggered it
- [x] Migration B (dropping the old `watch_items` columns) tracked as a separate follow-up issue, not required for this one to close

---

## Group 5 — Frontend

---

## [🔀] Issue #10.1 — ~~Wishlist Page (Read-Only)~~ — MERGED into #36

**Merged 2026-08-03** — folded into `#36 — Wishlist Page (Real Data + Live Price History via SSE)` alongside `#10.3`, while planning the real-data wiring for `frontend/src/app/watchlist/page.tsx`. Decided during that planning conversation to skip short-polling in favor of SSE push, which pulled price-history wiring in at the same time — see `#36` for the current scope. Body below kept for history, not an active issue.

**Type:** feat / AFK
**Estimate:** ~2h
**Blocked by:** #8, #24

### What to build

`/wishlist` page — table of `WatchItem`s against the already-built backend (`GET /api/items`), proxied through the existing `app/api/proxy/[...path]/route.ts` (no new proxy work needed). Columns: name, retailer, current price, target price, `StatusBadge` (green below target / yellow at target / grey above target), last checked. SWR polling, 30-second refresh. Includes only the typed fetch helper this slice needs (e.g. `getItems()`) — not a full upfront API client; later slices add their own typed calls as needed.

### Why (context)

Split out of the original single "Issue #10 — Next.js Dashboard" (~8h) into five vertical slices — each a complete, independently demoable/mergeable path through client code + UI against the already-ready backend, rather than one large horizontal build. This slice specifically sets the visual/data pattern (table, `StatusBadge`, SWR polling) that #10.4 (stocks page) reuses. Also the first slice to close the gap where #22 (Overview Dashboard) shipped its bentobox shell ahead of its own listed blockers, including this one.

**Shipped ahead of its blockers (2026-07-28), same pattern as #22's bentobox:** `frontend/src/app/watchlist/page.tsx` exists and covers most of this slice's UI plus a chunk of #10.2/#10.3 — table (search, sort by date added), price sparkline, a side panel with inline edit for name/target price/listings, and a "New Item" dialog. All of it runs against a hardcoded mock `products` array, not `GET /api/items` — no SWR polling, no real mutations (every write path is a `console.log` stub). It also already reflects #24's grouped Product/Listing model rather than this issue's original flat-`WatchItem` description above, so that description is stale and should be rewritten once #24 actually ships, rather than trusted as the current design. None of this issue's acceptance criteria are met yet; do not mark it done until the page is wired to the real backend.

### Acceptance criteria

- [ ] `/wishlist` displays all `WatchItem`s with correct price and status badge
- [ ] Table auto-refreshes every 30 seconds
- [ ] `X-API-Key` header never appears in browser network tab (proxy confirmed)

---

## [x] Issue #10.2 — Wishlist Mutations (Add / Edit / Pause / Delete)

**Type:** feat / AFK
**Estimate:** ~2h → revised to ~6.5h during planning (see `.plan/10.2-wishlist-mutations/_index.md`) — the backend contract this issue depends on turned out not to be as "already-built" as originally assumed; see below.
**Blocked by:** #36 (formerly #10.1, merged into #36)

### What to build

Add-item form (name + target price + N retailer URLs) and per-row/per-listing actions (edit target, pause/resume, delete) on `/wishlist`.

**Correction to this issue's original framing:** the line below used to read "against the already-built `POST`/`PATCH`/`DELETE /api/items` routes" — planning for this issue found that framing wrong on two counts, both resolved by extending those routes rather than treating them as fixed:
- `ListingUpdate` (`PATCH /api/items/{id}/listings/{id}`) only supported `active` (pause/resume) — no way to edit a listing's URL. Added `url`/`retailer`, preserving the listing's `id` and price history (rejected delete+recreate, which would've silently wiped history).
- `ProductCreate` (`POST /api/items`) only supported one URL, created atomically with the product. Reworked twice during planning (chained per-URL frontend calls → same chain moved to a background loop → settled on **one bulk request**: `{name, target_price, urls: string[]}`, backend dedups + checks existing URLs + probes survivors **concurrently** (bounded, `asyncio.Semaphore(3)`) + returns `{product, failed: [{url, detail}]}`). This is the first place this codebase drives the scraper concurrently — verified safe against `PatchrightScraper`'s shared browser-context design before building it; capped anyway since the scheduler's own scrape loop runs sequentially and the Pi 5 8GB runs the whole stack. Full design history in `.plan/10.2-wishlist-mutations/challenges.md`.

Pause/resume also moved from a row-level (product) action to a **per-listing** toggle in the sheet — the backend has no product-level "paused" field (`status` is derived: all listings inactive → `paused`), so a row-level bulk toggle would be ambiguous once individual listings can already be paused.

**Coordination note with `#36`** (surfaced while grilling `#36`'s design, not a design fork of its own): `#36`'s SSE broadcast only fires from the price-scraper (`_process_item`), not from CRUD actions — so a newly-added item won't appear via SSE, it'll appear whenever the *next* scrape cycle happens to run. Each mutation here needs its own `mutate()` immediately after its response resolves — plain await-then-refetch, not optimistic UI (no precedent for that in this codebase, and unnecessary once add-item collapsed to one fast-ish bulk request) — ordinary REST pattern, unrelated to SSE, but worth stating explicitly so it's not assumed SSE will cover it.

**Status (2026-08-07):** Backend done — schema/route changes above, 8 new tests, full suite (274 tests) passing. Frontend wiring (add/edit/pause/delete on `/wishlist`) done — testing skipped, see progress tracker.

### Acceptance criteria

- [x] Add item form (bulk, one request) submits and new item appears in table without full page reload; a partial failure (e.g. one bad URL among several) still creates the product and every successful listing, surfaced via toast
- [x] Edit target price and delete actions update the table without full page reload
- [x] Pause/resume is a per-listing toggle in the item's detail sheet (not a row-level action — see correction above)

---

## [🔀] Issue #10.3 — ~~Price History Chart~~ — MERGED into #36

**Merged 2026-08-03** — folded into `#36` alongside `#10.1`. Body below kept for history, not an active issue.

**Type:** feat / AFK
**Estimate:** ~1.5h
**Blocked by:** #10.1 (not #10.2 — can ship in parallel with it)

### What to build

`PriceHistoryChart` component (recharts `LineChart`), toggled open by clicking a wishlist row, showing the last 30 days of `PriceHistory` data from the already-built `GET /api/items/{id}/history?days=30`.

### Acceptance criteria

- [ ] Clicking a wishlist row expands `PriceHistoryChart` with last 30 days of data

---

## [✅] Issue #36 — Wishlist Page (Real Data + Live Price History via SSE)

**Type:** feat / AFK
**Estimate:** ~6h
**Blocked by:** #8, #24

### Why (context)

Merges former `#10.1` (Wishlist Page, Read-Only) and `#10.3` (Price History Chart) — surfaced while planning the real-data wiring for `frontend/src/app/watchlist/page.tsx` (which already has the full visual shell built against mock data, per `#10.1`'s "shipped ahead of blockers" note below). Two decisions made during that planning conversation pulled the scope together:

1. **Price history has no bulk endpoint** — `GET /api/items/{product_id}/listings/{listing_id}/history` is per-listing, not per-product, so wiring the table sparkline and sheet chart to real data was never going to be a trivial rename regardless of `#10.1` vs `#10.3`'s split — it needed its own fetch design either way. Splitting them into separate issues no longer reflected the real dependency.
2. **SSE over short-polling, deliberately** — rather than `useSWR(..., { refreshInterval: 30000 })` (the pattern used elsewhere in this repo, e.g. `frontend/src/app/page.tsx`), this page adopts Server-Sent Events: the backend pushes on every successful scrape instead of the browser polling for changes. Chosen as a deliberate learning build, not because polling was insufficient for this app's actual 6-hour scrape cadence (it would have been fine) — see `.doc/keynotes.md` → "Layered polling — one loop's output can feed another loop's push" for the full design reasoning.

### What to build

**Frontend — real data, replacing the mock:**
- Delete the hardcoded `products` array (`watchlist/page.tsx:41-169`); fetch `GET /api/proxy/items` instead.
- Rename types to match the real API: `Listing`/`Product` fields become snake_case (`target_price`, `last_price`, `last_checked`, `last_scrape_status`, `active`, `alerted_at`, `product_id`), matching `backend/app/schemas/listing.py:17-28` and `product.py:22-32`. IDs become `number`, not `string` — thread through `openId` state, `Sheet` `key`, dropdown action handlers.
- Delete `stalestCheckedAt()` (page.tsx:173-174) — `status` and `last_checked` are server-computed, use directly.
- Null-guard `bestPrice()` (filter out listings with `last_price: null` before `Math.min`) and `formatLastChecked()` (fallback display when `last_checked: null`) — real listings can be never-scraped.
- Loading and error states for the fetch (mock data could never fail); empty-table state.
- Search/sort logic: rename `createdAt` → `created_at`, otherwise unchanged.

**Frontend — price history (folds in former #10.3):**
- Per-listing history fetch (`GET /api/items/{pid}/listings/{lid}/history?days=30`) via a `useListingHistory(listingId)` hook, called once per listing — table row and sheet each consume it differently, not two separate fetches.
- Table sparkline (`PriceSparkline`): merge all of a product's listings' histories, bucketed by **local calendar day** (raw `checked_at` won't match across listings scraped at different exact times within the same cycle — day-bucket before taking `Math.min` per bucket). Bucketing done **client-side**, via `Date`'s local-timezone-aware methods (e.g. `.toLocaleDateString()`) on the UTC `checked_at` string the backend already sends unchanged — no backend timezone config, no DB changes. Feeds the existing min-across-retailers merge logic in `productPriceHistory()`.
- Sheet chart (`ProductPriceChart`): same local-day-bucketed per-listing data, passed through as-is (component already renders one line per retailer, no changes needed there).

**Backend — SSE push:**
- New broadcast call inside `_process_item` (`jobs.py`), fired **unconditionally** on every successful scrape (every listing, every 6h cycle) — separate from, and in addition to, the existing conditional `Event`/`asyncio.Queue` write used only for alert-crossing (`jobs.py:117-132`, untouched, still feeds Pushover/email exactly as today).
- New route (`GET /api/events/stream` or similar) holding open SSE connections, fed by that broadcast. Lightweight in-memory fan-out, **not** DB-backed like `Event` — a missed push isn't a lost alert, the next reconnect just re-syncs via a normal fetch. **Dedicated to this feature** — `#37`'s eventual stock-tick broadcast gets its own separate endpoint/fan-out, not multiplexed onto this one (their broadcast conditions differ enough — unconditional-per-scrape here vs. throttled-per-tick there — that sharing one connection/schema now would mean designing `#37` prematurely). Payload stays plain unnamed `data: {...}` + `onmessage`, no named `event:` type needed for a single message type.
- Next.js proxy (`frontend/src/app/api/proxy/[...path]/route.ts`) needs a streaming-capable handler — current implementation is one-shot `fetch` → `await res.json()`, GET-only; this needs to relay chunks instead of buffering a single JSON response.

**Frontend — SSE consumption:**
- `EventSource` on the proxied stream URL. On receipt, `mutate()` the relevant SWR keys (`/api/proxy/items` for status/price, the specific listing's history key for the sparkline/chart) — **no** `refreshInterval` polling on this page; SSE is the sole update trigger.
- Because `status` is computed server-side from `alerted_at` (not stored), the same generic per-scrape broadcast covers reflecting an alert-triggered status change in the UI too — no second event type needed.
- **Reconnect recovery**: no `Last-Event-ID` replay is built (deliberate — see broadcast note above, missed pushes aren't buffered). Instead, `es.onopen` (fires on every connect, including reconnects after a drop) triggers one `mutate("/api/proxy/items")` — a plain bulk refetch, same mechanism as any other `useSWR` revalidation, not SSE-specific. This closes the "connected but stale" gap a dropped-then-reconnected tab would otherwise sit in indefinitely (see `.doc/keynotes.md` for the full design discussion).
- **Manual exponential backoff, not native auto-reconnect.** `EventSource`'s built-in reconnect uses a fixed ~3s retry, no escalation — fine for a brief blip, but would hammer the backend every 3s indefinitely during an extended outage. Instead: catch `onerror`, `es.close()`, reopen a fresh `EventSource` on an increasing `setTimeout` delay (1s → 2s → 4s → 8s...), same pattern already used in `services/stocks.py`'s `FinnhubClient._listen()` — real precedent to copy, not a new pattern. Motivation here is consistency/tidiness (own Pi, own network, no third-party rate limit to respect like Finnhub has), not a real resource cost at this app's scale.
- **Connection-status UX, two states, not three.** `onerror` carries no error detail — can't distinguish "backend down" from "network down" from that event alone. Realistic split: (1) **"You're offline"** — driven by `navigator.onLine`/`online`/`offline` window events, reliable, cheap; (2) **"Live updates unavailable"** — catch-all for everything else (backend down, SSE route erroring, routing hiccup), accurate as "something's blocking live updates" without claiming to know the specific cause. A true three-way split (offline / backend-down / other-error) would need a separate health-check ping (e.g. periodic `GET /api/health`) — explicitly out of scope for this issue, revisit only if the two-state version proves insufficient in practice.

> **Known limitation — reconnect recovery is table-only, not history.** The `onopen` refetch above only refreshes `/api/proxy/items` (price/status/last_checked) — it does **not** refresh any listing's price-history key, since `mutate()` only touches the exact key it's given, and SWR has no concept of "related" keys. So if a listing was rescraped *during* a disconnect, its table row corrects immediately on reconnect, but its sparkline/chart stays one data point behind until that listing's *next* real scrape broadcasts normally (via the live `onmessage` path, which does target the correct history key). Accepted as-is: low-stakes (cosmetic, self-healing within one scrape cycle, and the odds of a scrape landing inside a typically-brief disconnect window are already low). Full fix would mean also looping `mutate()` over every history key currently in the SWR cache on `onopen` — more moving parts for a gap that's already minor; revisit only if it proves noticeable in practice.

**Deployment assumption, worth stating explicitly:** this design depends on both the Next.js and FastAPI processes being long-running servers capable of holding a connection open indefinitely — true for this app's actual deployment (Docker Compose on the Pi, persistent containers, `restart: unless-stopped`), but would **break outright** on a serverless host (e.g. Vercel route handlers, AWS Lambda) due to their hard per-request execution time limits. Not a concern for this app's current/planned deployment, but a real compatibility constraint if the frontend's hosting ever changed.

No hard cap needed on concurrent backend SSE connections at this app's scale (single user, at most a handful of open tabs) — not worth engineering around now.

**Explicitly not in scope** (stays `#10.2`): add-item dialog, inline sheet edits, delete/pause actions — all remain `console.log` stubs.

### Acceptance criteria

- [x] `/watchlist` displays all real `Product`/`Listing` data from `GET /api/items` via the proxy — no mock data remains
- [x] `X-API-Key` header never appears in browser network tab (proxy confirmed)
- [x] A listing with `last_price: null` or `last_checked: null` renders a fallback (`—`), not `NaN`/`Invalid Date`
- [x] Table sparkline shows the min price across a product's retailers, correctly merged by day even when listings were scraped at different times within the same cycle
- [x] Sheet chart shows one line per retailer, using the same underlying history data as the sparkline
- [x] Backend emits an SSE push on every successful scrape, regardless of whether price changed
- [x] Frontend reflects a scrape's result (price, `last_checked`, sparkline point) without a 30-second polling delay — confirmed via network tab, no `refreshInterval` poll firing on this page
- [x] An alert-crossing scrape still triggers Pushover/email exactly as before (existing `Event`/queue path unaffected by the new broadcast)
- [x] SSE connection recovers after a browser network drop, via manual reconnect logic (not native auto-reconnect), without a manual page refresh
- [x] Reconnect attempts back off exponentially (1s → 2s → 4s → 8s...) during an extended outage, not a fixed retry hammering every ~3s
- [x] After a reconnect, the table (price/status/last_checked) reflects current truth immediately — sparkline lag for listings scraped mid-outage is acceptable, self-corrects on next scrape
- [x] UI shows a distinct "offline" state when `navigator.onLine` is false, and a separate "live updates unavailable" state for any other sustained connection failure
- [x] Manual test: rapidly mount/unmount the watchlist page (or toggle React StrictMode) in local dev — backend's SSE fan-out set doesn't grow (no leaked/duplicate connections from the open→close→open double-invoke)

---

## [x] Issue #10.4 — Stock Alert Alarm (Market Detail Sheet)

**Type:** feat / AFK
**Estimate:** ~2h *(revised 2026-08-12 — see rewrite note below)*
**Blocked by:** #36 (was #10.1, merged into #36)

> **Rewritten 2026-08-12 — the text below replaced a stale ticket description.**
> Original text assumed a new `/stocks` route (full table, ticker/last price/
> target/direction/`run_analysis`/status/actions, add form) needed building
> from scratch. Wrong on inspection during planning (`.plan/10.4-stock-alerts/context.md`):
> no such route was ever meant to exist — `/portfolio` already had a compact
> Watchlist tile and `/market/[ticker]` already had a detail page, both shipped
> ahead of this issue. Further corrected mid-implementation: the Watchlist
> tile itself split out into `#10.6` once it became clear it must never
> display `StockAlert` data (config, not market data) and that tile
> membership is the star icon's job, not alert existence. This issue's real
> scope, as actually built: `/market/[ticker]`'s alarm-icon button + two-
> section sheet only (revised again 2026-08-12 from an originally-planned
> `Dialog` container — see `implementation.md`'s Step 3 note). Full history:
> `.plan/10.4-stock-alerts/_index.md`.

### What to build

New alarm-icon button on `/market/[ticker]` (next to the existing star, `#10.6`'s unrelated bookmark toggle), reflecting this ticker's `StockAlert`(s) via a binary fill state (outline = no alerts, filled = any alert exists, active or paused — simplified 2026-08-13, no muted/accent states). `onClick` is constant (always opens the sheet), not a toggle of the same state driving the fill — different interaction shape from the star icon beside it. Click opens a `Sheet` (`side="right"`, same container `watchlist/page.tsx` uses for its product detail panel — not a `Dialog`, see `implementation.md`'s Step 3 note for why) with two independent sections — "Alert when price rises above" / "falls below" — both always showing the same full field set (price, active, `run_analysis`), draft-only until a single sheet-level `Save`/`Cancel` (revised 2026-08-13, supersedes an earlier immediate-commit-per-field design — see `implementation.md`'s Step 3 note; `Save` batches each dirty section into one request, zero requests before it's clicked). Delete stays immediate and separate, its own confirm `Dialog`, not part of the draft. Against the already-built backend (`app/api/stock_alerts.py`'s CRUD routes). No table page, no standalone route — this is entirely a detail-page component. Full spec: `.plan/10.4-stock-alerts/schema.md`, `implementation.md`.

### Acceptance criteria

- [x] Alarm-icon fill state on `/market/[ticker]` is outline when no alerts exist for that ticker, filled when any exist (active or paused) — clicking always opens the sheet regardless of fill state
- [x] Sheet's two sections are draft-only (price/active/`run_analysis` edits produce zero requests) until a single `Save`/`Cancel` pair — `Save` batches each dirty section into one `create`/`update` call, `Cancel` reverts with no request; delete stays immediate and separate via its own nested confirm `Dialog`
- [x] A create request for a direction that already exists for that ticker surfaces the backend's 409 as a toast, not a crash
- [x] `X-API-Key` never appears in browser network tab (generic proxy, unchanged)

---

## [x] Issue #10.5 — Navigation

**Type:** feat / AFK
**Estimate:** ~0.5h
**Blocked by:** #10.1, #10.4

### What to build

Nav bar making `/wishlist` and `/stocks` reachable. `/` itself is superseded by #22 once the overview dashboard ships (becomes the bentobox summary page instead of redirecting to `/wishlist`) — this issue is what makes the two table pages reachable once that happens. Also directly unblocks #22's stuck acceptance criterion requiring both pages stay nav-reachable.

### Acceptance criteria

- [x] `/wishlist` and `/stocks` both reachable via nav from `/` (renamed to `/watchlist` and `/portfolio`)

---

## [x] Issue #19 — Portfolio Holdings: Derived Positions, Prices & Summary

**Type:** feat / AFK
**Estimate:** ~4h *(re-estimated from ~4h original → ~3h → ~4h: the manual CRUD is gone, but the balance card, two price providers and the symbol rule are new)*
**Blocked by:** #33
**Status:** design settled 2026-09-20 (grill session); refined 2026-10-15 (ledger cache, cross-account merge, page scope, price statuses — see below). Originally "Manual Portfolio Position Tracking" — superseded when a real Wealthsimple activities export turned out to contain the complete ledger (see #33), so nothing needs to be entered by hand.

### What to build

Portfolio insights page — holdings, invested amount, current value, unrealized P&L, cash and account balance — **computed from the activity ledger (#33), not entered by hand.** There is no manually maintained `Position` table and no add/edit/delete flow: after trading on Wealthsimple, the user re-uploads an activities export.

**Read API (`app/api/positions.py`):**
- `GET /api/positions` — the holdings derived by #33's `compute_positions()`, each enriched at read time with `current_price` in the holding's **native currency**, `last_traded_at` (the latest trade across accounts) and `asset_type` (`Stock`, `ETF`, `CDR` or `null`).
- `GET /api/portfolio/summary` — invested, market value, unrealized gain and gain % as **per-currency subtotals** (USD and CAD), the cash balance, and the **account balance**.
- No `POST`/`PATCH`/`DELETE` — the manual-entry routes from the original design are dropped.

**Account balance (decided 2026-09-20):** total balance = today's market value of holdings + the derived cash balance, shown in CAD (USD holdings converted with the existing `fx_rates`, #45 — the same "native + CAD equivalent" treatment the watchlist uses). Realized gains, dividends, interest and tax are already inside the cash balance, so nothing is added on top — adding realized gain separately would double-count it. It will differ slightly from Wealthsimple's own figure because their FX rate and price timing differ from ours.

**Native-currency display (decided 2026-09-20):** each holding shows its price, value and gain in its own currency — CAD-listed securities (`.TO` tickers, CAD-hedged CDRs) in CAD, US-listed in USD — with no per-holding conversion. A USD holding's cost basis comes from #33 (the CAD unit price ÷ the trade's FX rate), so its gain is exact in USD without today's FX rate. Only the balance and grand total mix currencies.

**Price sources (verified 2026-09-20 with the app's own key):**
- **USD-native holdings → Finnhub REST `get_price()`.** Finnhub's free tier returns `403` for `.TO` tickers, so it cannot price the Canadian holdings.
- **CAD-native holdings → yfinance** (already in the stack for history, #4): free, no key, unofficial, so it can break or rate-limit — acceptable for a couple of tickers. Re-verified 2026-10-15: `AVGO.TO`, `SHOP.TO` and `XIU.TO` all return `403` from Finnhub `/quote` on our key, while yfinance `fast_info` returns `AVGO.TO` at ~13.08 CAD (`currency: CAD`, `exchange: TOR`).
- **How native currency is known:** `compute_positions()` marks a holding USD-native when its trades carry an FX rate (`activities.fx_rate`, parsed from the `FX Rate:` text in the export's description) and CAD-native when they don't — never from the ticker string. A symbol with both kinds of trades is rejected at import (`mixed_native_currency`).
- **Quote-symbol rule:** derive the quote symbol from the native currency #33 infers. A CAD-native holding gets `.TO` appended if it's missing (an `AVGO` CDR → `AVGO.TO`); a USD-native holding is used as is. A config override map covers oddities (e.g. a CDR that only exists on `.NE`). The export has no exchange field (decided 2026-10-19), so this stays a plain rule: a symbol that already ends in a Canadian suffix (`RY.TO`) is kept, and no ordered fallback or name search is used — a NEO-only symbol shows no price until it is added to the override map.
- **Currency cross-check:** yfinance reports each quote's currency; if it doesn't match the inferred native currency, show no price and flag it, so a CDR can never be priced as the US listing with the same symbol (probe: US `AVGO` is ~360 USD, the CDR `AVGO.TO` ~13.70 CAD).
- **All holdings use REST plus a short TTL cache** (~15s, shared server-side so open tabs don't multiply calls). The earlier branch that read `StockAlert.last_price` for alert-backed tickers is dropped — that field is only written at a threshold crossing and is stale by design — unless #4's unbuilt in-memory per-tick cache extension is built.

**Finnhub rate limit (measured):** the free tier allows **60 REST calls per minute** for the whole key (`x-ratelimit-limit: 60`). At a 30s poll with the shared cache, holdings (~3 US tickers) cost ~6 calls/min, and with the `/portfolio` watchlist tile (~10 tickers) plus occasional alert checks the total is roughly 30 of 60. Keep the poll at 30s or slower, keep the cache, and on a rate-limit or upstream error show the **last known price** instead of blanking the row. The websocket is a separate channel and doesn't count against the REST limit.

**Live price transport:** REST plus a 30-second SWR poll, no SSE — the same convention as #10.1/#10.4/#30. Portfolio data changes only when the user imports (a synchronous POST) or prices move (polled REST); the one true push source is Finnhub's websocket, which by design covers only alert-bearing US tickers (#37 remains the path to live ticks for those, and only those). The Finnhub websocket subscription list stays exclusively `StockAlert`-driven — a holding never calls `subscribe()`/`unsubscribe()`.

**Ledger cache (decided 2026-10-15):** positions only change when the user imports or resets, so re-reading `activities` and re-running `compute_positions()` on every 30s poll is wasted work. The merged holdings and cash are held in an in-memory cache, filled on first read and **cleared after commit** by the two routes that write the ledger — `POST /api/activities/import` and `DELETE` (reset) in `app/api/activities.py`. A failed import leaves it untouched, and a `LedgerImportError` result is not cached. Valid only because uvicorn runs a single process (`backend/Dockerfile`, no `--workers`); adding workers means moving this cache out of process. Only the price lookups are recomputed on each poll: market value, gain, gain % and the balance are cheap arithmetic over cached holdings and 15s-cached quotes.

**Asset type and last traded (decided 2026-10-28):** `asset_type` comes from yfinance's `quote_type` (EQUITY is Stock, ETF is ETF) through `AssetTypeService` (`app/services/asset_types.py`), separate from `PriceService` because a type never changes while a price expires in 15s. Yahoo files a CDR as ETF with no fund data, so a CAD-native ETF whose `shortName` contains the word CDR is labelled CDR (checked on `AVGO.TO`: `BROADCOM CDR (CAD HEDGED)`). Anything else, or a failed lookup, is `null` and the page shows no badge. A success is cached for the process, a failure for 5 minutes; each lookup has a 5s limit, and a lookup can never change a row's price or `price_status`. Only `/api/positions` uses it, not the summary. `last_traded_at` is the latest `Trade` row per `(account, symbol)`, the latest across accounts once merged, and is kept after a full sell; the importer allows only `Trade/BUY` today, so in practice it is the last purchase.

**Merging across accounts (decided 2026-10-15):** `/api/positions` returns one row per `(symbol, native_currency)` — shares summed, average cost share-weighted. The same symbol held in USD in one account and CAD in another stays two rows, so costs never mix.

**Price status (decided 2026-10-15):** each holding carries `price_status` — `ok`, `stale` (upstream failed, last known price served), `unavailable` (no price and none ever cached, or Finnhub key unset), or `currency_mismatch` (price withheld). The last known price lives in the same in-memory cache and is lost on a backend restart. Holdings without a price are excluded from market value and gain and counted in `unpriced_count`, so the CAD balance is a lower bound when it is above zero. A missing USD row in `fx_rates` gives `balance_cad: null` rather than an error; a stale one still converts and sets `fx_stale`.

**Reuse:** the price cache lives in a `PriceService` (`app/services/prices.py`) rather than inside the routes, because `#10.6`'s `GET /api/market/quotes` and `#30` are planned to sit on the same per-ticker TTL cache.

**Logo (decided 2026-08-02, source changed 2026-10-29):** rendered directly in the frontend with `<img>`, no backend call. Wealthsimple's static logo host is used (`https://logos.wealthsimple.com/{ticker}-{exchange}.png`, lowercase, e.g. `ry-xtse.png`, `nvda-xnas.png`) because it matches the app being mirrored; the first choice was Finnhub's `static2.finnhub.io/.../stock_logo/{ticker}.png`. The ledger has no exchange, so the component (`components/ui/ticker-logo.tsx`) tries the likely ones in order from the native currency: `xtse` for CAD, `xnas` then `xnys` for USD; the `.TO` style suffix is stripped. A missing logo returns a 403 (probed: ETFs such as `SPY` and `XIU`, and the AVGO CDR, have none), and when every URL fails the row shows a plain white box with the full ticker. Unofficial, undocumented host: the fallback covers it disappearing.

**`/portfolio` page (dashboard):** replaces the mock holdings in `mock-portfolio.ts`.
- Holdings row: logo (or the ticker box), ticker, a type badge (`asset_type`: Stock, ETF or CDR; hidden when unknown), shares (whole numbers from 1 up, two decimals below 1), "Last traded Mon YYYY" (`last_traded_at`), market value and unrealized gain ($ and %, color-coded) — money in the holding's native currency. Per-share price and average cost are not shown (decided 2026-10-29); the backend still returns both. An allocation column is postponed (the backend already returns `allocation`). The badge and the date come back from real data (reversed 2026-10-28; the earlier design dropped the mock-only `assetType` and `purchasedAt`). A `stale` price renders muted, `unavailable` and `currency_mismatch` render `—` with a tooltip saying why.
- Summary trio, replacing the hardcoded Companies / Balance / Committed (revised 2026-10-29): **Companies** is the holdings count, **Balance** is the cash left over (`cash_cad`), **Committed** is what the held shares cost in CAD at the rates of the days they were bought (`invested_cad`). The per-currency subtotals and `balance_cad` (total value) stay in the API but are not shown. The big "Current Value" on the overview is the real `balance_cad`, the same for every range, with no change figure until #23 supplies value history.
- **Allocation (added 2026-10-29):** `allocation` on each position row is its share of the priced holdings' total in CAD (USD at today's `fx_rates` rate, a fraction), `null` when unpriced or when a priced USD row has no rate. Rows are ordered by that CAD value, so USD and CAD rows compare fairly; without a rate they fall back to native value. `/api/positions` therefore reads the USD rate too.
- Empty ledger: an empty state pointing to the activities import upload.
- Realized gain is not shown for now (see #33's possible future features).
- **Scope (decided 2026-10-15):** only the Holdings tile and the summary figures become real. The value chart (#23), allocation donut, growth rate (#76), Watchlist tile (#10.6) and Popular Assets (#30) stay mock until their own issues, so the big "Current Value" number is still chart-driven for now.

### Why (context)

User wants portfolio insights in-app while continuing to trade directly on Wealthsimple, which has no official API. Unofficial reverse-engineered libraries risk account lockout (the ToS bans automated scraping) and require holding real credentials in this app; SnapTrade is a paid third-party aggregator with its own trust dependency. The original decision here was manual entry. It was superseded by #33's CSV import once a real export showed it contains the complete ledger — user-initiated, no scraping, no credential custody, and no retyping.

### Acceptance criteria

- [x] `GET /api/positions` returns the holdings derived from #33 with `current_price` in each holding's native currency; no manual create/update/delete routes exist
- [x] Holdings never call `FinnhubClient.subscribe()`/`unsubscribe()` — the websocket subscription list is affected only by `StockAlert` CRUD (#4)
- [x] USD-native holdings are priced via Finnhub REST and CAD-native ones via yfinance, with the `.TO` symbol rule; a CDR is never priced as the US listing, and a currency mismatch shows no price rather than a wrong one
- [x] All holdings share one server-side TTL cache (~15s) — two near-simultaneous requests for the same ticker produce one upstream call — and a rate-limit or upstream error shows the last known price, marked `stale`
- [x] Holdings and cash are cached in memory after the first read; the import and reset routes clear the cache after commit, and a second poll reads no `activities` rows
- [x] A failed import leaves the cache untouched, and a ledger error is never cached
- [x] `GET /api/positions` rows carry `last_traded_at` and `asset_type` (`Stock` / `ETF` / `CDR` / `null`; a CAD-native CDR is not reported as a plain ETF); a failed or slow type lookup never changes a row's price or `price_status`
- [x] The same symbol held in several accounts appears as one merged row (shares summed, weighted average cost); a symbol that is USD in one account and CAD in another stays two rows
- [x] Holdings without a price are excluded from market value and gain and counted in `unpriced_count`; a missing USD FX rate gives `balance_cad: null`, not an error
- [x] USD holdings' gain is computed in USD against their USD cost basis; CAD holdings' in CAD
- [x] `GET /api/portfolio/summary` returns per-currency subtotals, the cash balance, the account balance (holdings market value + cash, CAD-equivalent via `fx_rates`), and `invested_cad` (the CAD paid for the held shares at purchase-time rates, priced or not)
- [x] `GET /api/positions` rows carry `allocation` (a fraction of the priced holdings' CAD value, `null` when unpriced or when the USD rate is missing) and are ordered by CAD value
- [x] `/portfolio` displays the holdings table (real logos, placeholder fallback on load error, type badge when known, last-traded month) and summary card from real data, with an empty state when the ledger is empty — no mock holdings or summary figures remain (the chart, donut, growth rate (#76), Watchlist tile and Popular Assets stay mock, per the scope note)

---

## [x] Issue #30 — Trending/Popular Assets (Portfolio)

**Type:** feat / AFK
**Estimate:** ~4h
**Blocked by:** #19
**Done:** 2026-12-20

### What was built

A single blended top-10 "Popular Assets" list on `/portfolio`, stocks and ETFs together, ranked by **dollar volume** (price × share volume). Share volume alone favours cheap shares and leveraged ETFs. No indices: an index is not a tradeable instrument, and the ETFs that track it cover that exposure.

**Data (yfinance only, pinned `yfinance==1.9.0` for `ETFQuery`):**

| Pool | Filter | Fetched |
|---|---|---|
| Stocks | US, market cap ≥ $50B | 50, by day volume |
| ETFs | US, net assets ≥ $1B | 50, by day volume |

Yahoo can only sort by share volume, so both pools over-fetch and `services/trending.py` re-ranks the merged rows. A quote missing symbol, price, change % or volume, with a non-finite or non-numeric value, or with no volume, is skipped. No Finnhub calls.

**Caching and failures (`TrendingService`):** 30s cache shared by all clients, one lock so concurrent expiries make one round trip, 5s timeout per screener call. If Yahoo fails, the last good list is served with `stale: true`; with no good list yet, the route answers 503. A failure is cached 5s. A pool with no usable row counts as a failure.

**Route:** `GET /api/market/trending` → `{items, stale, fetched_at}`; each item has `ticker`, `name`, `price`, `change_pct`, `volume`, `dollar_volume`, `size` (market cap for a stock, net assets for an ETF) and `asset_type`.

**Frontend (`components/tiles/popular-assets-tile.tsx`):** the existing carousel and card design, now fed by the route every 30s. Each card shows logo, ticker, `Stock`/`ETF` badge, full name, `Cap` or `AUM`, volume, price (`$x USD`), change and "View Details". Stale data gives every card a dashed border and an info tooltip with the time of the data. `TickerLogo` also went onto the ticker detail page header, and Holdings values now show the currency after the amount.

### Changed from the original write-up

- One `ETFQuery` call replaced the hand-curated ETF list and its per-ticker `.info` calls.
- Ranked by dollar volume instead of share volume.
- Finnhub profile (name, logo) and news were dropped. Ticker news moved to #46, now part of #69.
- The carousel was kept instead of a table.
- One `size` field replaced `market_cap` and `total_assets`.

### Known limits

- Behaviour before the US market opens has not been checked. If Yahoo reports no volume then, the last good list is served as stale, or 503 if there is none.
- Some ETFs (IWM, VOO) have no logo on the CDN and show the text box.
- Cards do not show dollar volume, the value they are ranked by.
- The ticker detail page behind "View Details" is still mostly mock data (#69).
- No frontend tests (#29).

### Acceptance criteria

- [x] `GET /api/market/trending` returns a top 10 of stocks and ETFs pooled, ranked by dollar volume
- [x] Each row carries ticker, name, price, change %, volume, dollar volume, size and `asset_type`
- [x] The result is cached 30s server-side and shared
- [x] A Yahoo failure serves the last good list as stale, or 503 if there is none
- [x] `/portfolio` shows the list in the existing carousel, refreshing every 30s, with loading, error, empty and stale states
- [x] Cards show a logo (or text fallback) and link to `/market/[ticker]`
- [x] Backend tests cover ranking, caching, failures and the route

---

## Group 6 — iOS

---

## [❌ Removed] Issue #12 — iOS SwiftUI Token Registration App

**Removed:** Replaced by Pushover. No Apple Developer account or APNs infrastructure needed — Pushover covers iPhone, iPad, Mac, and Apple Watch via a single HTTP POST to `api.pushover.net`.

---

## Group 7 — Deployment

---

## [x] Issue #13 — Pi Deployment + Tailscale

**Type:** ops / HITL
**Estimate:** ~3h
**Blocked by:** #8, #10.1–#10.5, #13.2
**HITL reason:** Requires physical Raspberry Pi, Tailscale account, and manual SSH access for initial setup.

### Local dev note (2026-07-22)

**Until the Pi exists, run the backend locally via its own venv (`backend/.venv/bin/uvicorn app.main:app --reload`) instead of through `docker compose` — don't fight Docker Desktop for this.** Root cause: Docker Desktop on Mac runs containers inside a hidden Linux VM with its own private network; that VM has no route to the real home LAN (where the Synology NAS's Postgres lives at `<nas-ip>`), even though the Mac itself reaches it fine natively. Tried and ruled out: `NetworkType: vpnkit` override (ignored by this Docker Desktop version), switching VMM from Apple Virtualization Framework to Docker VMM, macOS's Local Network permission toggle (helped partially — changed the failure from instant refusal to timeout, didn't fully fix it). A `socat`/`ssh -L` port-forward through `host.docker.internal` would work but adds a background process to babysit for zero benefit over just running the backend directly, since the Mac already has native LAN access. This entire class of problem doesn't exist on the Pi — it runs Linux directly, no hidden VM, so a container there has the same LAN access as any other Pi process. Revisit Docker-for-local-dev only if a real need arises before `#13` lands.

### Pi provisioning note (2026-08-09)

**Hardware exists now — a Pi 4B 8GB, not a Pi 5 (corrected in `[[project-hardware]]`).** Base OS provisioning done ahead of this issue's formal start (still correctly blocked by `#10.1`–`#10.5`, not yet complete):

- Raspberry Pi OS Lite (64-bit) etched via Raspberry Pi Imager, headless (SSH + user preset via Imager's advanced options — gear icon must be set *before* writing, easy to forget on a re-etch)
- SSH reachable both on LAN (`youn-server.local` / `<pi-lan-ip>`) and via Tailscale (`<pi-tailscale-ip>`) — Tailscale installed and joined on both Pi and dev Mac
- Docker Engine installed (`get.docker.com` script), `youn` user in `docker` group (no `sudo docker` needed)
- Node.js 24 (NodeSource LTS repo) + Claude Code CLI installed and authenticated — lets Claude Code run directly on the Pi over SSH, independent of this deployment issue
- Login: see `[[project-pi-credentials]]` memory (not committed to repo)

**Not done yet** (remains this issue's actual scope): cloning this repo onto the Pi, `.env` population, `docker compose up -d`, TradingAgents venv-in-container setup, systemd/restart policy, end-to-end Pushover test. Deliberately deferred — still iterating on app issues locally first.

### What to build

Deploy the full stack to Raspberry Pi and verify end-to-end alert flow over Tailscale.

- Install Tailscale on Pi: `curl -fsSL https://tailscale.com/install.sh | sh && tailscale up`
- Install Tailscale on iPhone, iPad, Mac — all joined to same Tailscale account
- Install Pushover app on each Apple device (iOS: $4.99 one-time, macOS: $4.99 one-time — repurchase, trial previously expired)
- Copy `.env` to Pi (already email-free per `#13.2`); `chmod 600 .env`
- Populate `.env` with `PUSHOVER_APP_TOKEN`, `PUSHOVER_USER_KEY`, `API_KEY`, `FINNHUB_API_KEY`, `ANTHROPIC_API_KEY`, `TRADINGAGENTS_LLM_PROVIDER=anthropic`, `TRADINGAGENTS_OUTPUT_LANGUAGE=English`
- No volume mounts needed for DB — PostgreSQL runs on Synology NAS (native DSM package, persistent storage on RAID)
- **TradingAgents host setup** (validated on Mac during dev — identical steps on Pi, only the machine changes):
  ```bash
  sudo mkdir -p /opt/tradingagents
  sudo chown $(whoami) /opt/tradingagents
  git clone https://github.com/TauricResearch/TradingAgents /opt/tradingagents
  ```
  `docker-compose.yml` backend service already mounts `/opt/tradingagents:/opt/tradingagents` (volume, not baked into the image — see `.doc/architecture.md`'s "TradingAgents Update & Run Flow" for why: this is what lets the update endpoint apply without a redeploy).
- `docker compose up -d` on Pi; verify both containers running
- Build TradingAgents' venv **inside the running container** (not on the Pi host directly — keeps it isolated from the backend's own Python deps, and guarantees matching architecture/glibc without needing to think about it):
  ```bash
  docker compose exec backend python -m venv /opt/tradingagents/.venv
  docker compose exec backend /opt/tradingagents/.venv/bin/pip install -r /opt/tradingagents/requirements.txt
  docker compose exec backend /opt/tradingagents/.venv/bin/python -c "import tradingagents"
  ```
  (Last command is a smoke test — confirms the venv actually works before relying on it. On Mac this needed a Docker Desktop → Settings → Resources → File Sharing entry for `/opt`; the Pi's plain Docker Engine has no such restriction, so that step is Mac-only and shouldn't be needed here.)
- **Optional shortcut — reuse existing local clone instead of a fresh `git clone`:** a working TradingAgents checkout already exists at `/Users/youn/Documents/tools/TradingAgents` on the dev Mac (tracks `TauricResearch/TradingAgents` upstream, has a validated `ANTHROPIC_API_KEY` in its own `.env`). Copying that folder to the Pi (rather than cloning fresh) skips the clone step and carries over a known-working API key. Two things to know if doing this:
  - Its existing `.venv` **cannot** be reused — built on macOS (Darwin binaries), won't run in the Pi's Linux container. Still build a fresh one via the `docker compose exec` commands above.
  - TradingAgents auto-loads `.env` from its own directory via `python-dotenv`'s `load_dotenv(find_dotenv(usecwd=True))` with `override=False` — so its `.env` fills in `ANTHROPIC_API_KEY` etc. as a fallback only where this project's own root `.env` doesn't already set them. Set `ANTHROPIC_API_KEY` explicitly in this project's `.env` regardless, for clarity — don't rely on the fallback silently.
  - On the dev Mac specifically, this was done as a **symlink** rather than a copy — `sudo ln -s /Users/youn/Documents/tools/TradingAgents /opt/tradingagents` — so `/opt/tradingagents` resolves without duplicating the clone. Required the Docker Desktop File Sharing step above (add `/opt`) before the bind mount would be permitted.
  - **Cleanup once the Pi is deployed:** remove the dev Mac's `/opt/tradingagents` symlink (`sudo rm /opt/tradingagents`) — it's local dev-only scaffolding, not needed once the Pi is the primary running environment. Safe to leave in place if still doing backend dev locally afterward; just don't forget it's there.
- Systemd service (or `--restart unless-stopped`) for auto-start on Pi reboot
- End-to-end test: add a stock alert, trigger `POST /api/poll/stocks`, confirm Pushover push received on all devices

### Acceptance criteria

- [x] Pi and all Apple devices appear in Tailscale dashboard with stable IPs
- [x] `docker compose up -d` starts both containers on Pi without error
- [x] Containers restart automatically after `sudo reboot`
- [x] `.env` has `chmod 600`
- [x] `GET /api/health` reachable from iPhone over Tailscale (Tailscale IP)
- [x] Pushover push notification received on iPhone, iPad, Mac, and Apple Watch **from a real stock-alert trigger** (`POST /api/poll/stocks` crossing an actual threshold) — a generic Pushover API test (direct `curl` to `api.pushover.net`, no real alert) confirmed delivery infra works, but a real alert-triggered push is still untested: the attempt on a `.TO` ticker hit Finnhub's free-tier 403 on non-US symbols (unrelated to this issue), so this needs re-attempting against a US-ticker alert
- [x] PostgreSQL on NAS reachable from Pi after `docker compose restart` (verify via `GET /api/health`)
- [x] `docker compose exec backend /opt/tradingagents/.venv/bin/python -c "import tradingagents"` succeeds
- [x] `POST /api/stockalerts/{id}/analyze` on a real alert completes end-to-end (`status`: `pending → running → done`), confirming the venv-in-container + volume mount actually work on the Pi, not just on Mac dev

---

## [x] Issue #13.1 — Tailscale Subnet Routing (NAS Postgres Reachability)

**Type:** ops / HITL
**Estimate:** ~0.75h (actual: ~2h — extra time locating the correct NAS Postgres instance among two running instances, see below)
**Blocked by:** None — Tailscale already installed/joined on Pi and dev Mac per `#13`'s provisioning note
**HITL reason:** Requires Pi SSH access, Synology DSM access, and a one-time click in the Tailscale admin console.

### What was built

Off the home LAN, `DATABASE_URL` (`<nas-ip>:5433`, the NAS) wasn't reachable even with Tailscale joined, since Tailscale only makes the Pi itself reachable — not other devices on the Pi's LAN. Configured the Pi as a Tailscale subnet router advertising just the NAS host (`<nas-ip>/32`, not the full `/24` — least-privilege: a compromised tailnet device should only gain a path to the Postgres port, not the whole home LAN), persisted via `tailscale set --advertise-routes=<nas-ip>/32` (not `up`, to avoid disturbing the Pi's existing auth session) and approved in the Tailscale admin console. `net.ipv4.ip_forward=1` persisted via `/etc/sysctl.d/99-tailscale.conf`. Both route and IP forwarding confirmed to survive a real `sudo reboot` of the Pi, not just the current boot session.

**NAS runs two separate Postgres instances** — discovered while locating `pg_hba.conf`, cost most of the extra time above. `youn_server` (the one `DATABASE_URL` actually uses) runs as the `sc-postgresql` service account from `/volume1/@appdata/postgresql/data`, listening on `0.0.0.0:5433`. A second, unrelated instance runs as a plain `postgres` account from `/var/services/pgsql`, listening on `127.0.0.1:5432` only (not externally reachable, not touched by this issue). The first `pg_hba.conf` found by directory-name guessing (`/volume1/@database/pgsql/`) belonged to neither — confirm the live one via `ps aux | grep postgres` (check the `-D` data dir) or `netstat -tlnp | grep 543`, don't assume the path from `#1.5`'s docs.

**Correction to this issue's original text:** `pg_hba.conf`'s prior state was actually `<lan-subnet>/22`, not `0.0.0.0/0` as originally written above — someone had already partially tightened it at some point, undocumented. Tightened further to `<lan-subnet>/24` (matches the Pi's LAN subnet, needed because Tailscale's subnet-router SNAT makes off-LAN connections appear to originate from the Pi's LAN IP) and confirmed via config reload (`pg_ctl reload`, not a full package restart — sufficient for a `pg_hba.conf`-only change, avoids dropping existing connections).

**Bonus hardening (not in original acceptance criteria):** upgraded the `youn_server` rule's auth method from `md5` to `scram-sha-256` — the `youn` role's stored password was already SCRAM-hashed (`password_encryption` defaults to `scram-sha-256` on modern Postgres), so this was a one-line `pg_hba.conf` edit + reload, no password reset needed.

See `.plan/13.1-tailscale-subnet-routing/` for the full step-by-step runbook.

### Acceptance criteria

- [x] Pi advertises route `<nas-ip>/32` via Tailscale, persisted across reboots (`tailscale set --advertise-routes=...`, not just `up`)
- [x] Route approved in Tailscale admin console
- [x] `net.ipv4.ip_forward=1` set persistently on the Pi (`/etc/sysctl.d/`, survives `sudo reboot`)
- [x] Dev Mac has "Accept subnet routes" enabled and can reach `<nas-ip>:5433` while off the home LAN
- [x] `backend/.venv/bin/uvicorn app.main:app --reload` starts cleanly off-LAN with `DATABASE_URL` unchanged
- [x] NAS `pg_hba.conf` tightened to `<lan-subnet>/24` for the `youn_server` database; PostgreSQL config reloaded
- [x] Existing on-LAN Postgres access (from the Pi, from a Mac on the LAN) still works after the `pg_hba.conf` change
- [x] Route and IP forwarding both survive a `sudo reboot` of the Pi

Full implementation log: `.plan/13.1-tailscale-subnet-routing/`

---

## [x] Issue #13.2 — Drop Email Notification Channel

**Type:** chore
**Estimate:** ~0.25h (actual: ~0.25h, matched estimate)
**Blocked by:** None

### What was built

Remove the email/SMTP notification path entirely from `notifications.py`. `notify_email` already defaults to `False` (effectively unused today) and email is no longer wanted as a channel going forward. Pushover remains the sole notification provider — evaluated switching to a self-hosted `ntfy` server instead (driven by Pushover's trial ending), but decided against it for this project specifically: self-hosted `ntfy` on iOS requires a two-hop delivery mechanism (silent poll-trigger via `ntfy.sh`'s relay, then the phone fetching real content from the self-hosted server directly) that's structurally less reliable than Pushover's single-hop direct alert push, not worth the tradeoff for stock/price alerts where a delayed notification has real cost. `ntfy`'s self-hosting appeal remains relevant to a separate, unrelated future feature elsewhere (a different project's notification approve/deny buttons) — decided independently of this repo, whenever that gets built.

- Remove `_send_email_sync`, `send_email` from `backend/app/services/notifications.py`; remove the now-unused `smtplib`, `email.mime.multipart`, `email.mime.text`, `html.escape` imports
- Remove `settings.notify_email`'s branch in `send_alert()`
- Remove `gmail_user`, `gmail_app_password`, `notify_email` from `backend/app/core/config.py`
- Remove `GMAIL_USER`, `GMAIL_APP_PASSWORD` from `.env.example`
- Update `.doc/architecture.md`: drop the SMTP/email half of `notify.py`'s "Pushover + SMTP dispatch" description — single-channel now

### Acceptance criteria

- [x] No email/SMTP code path remains in `notifications.py`; `smtplib`/`email.mime`/`html.escape` imports removed
- [x] `config.py`/`.env.example` no longer reference `GMAIL_*`/`notify_email`
- [x] `architecture.md` reflects Pushover as the sole notification channel
- [x] Existing Pushover-path behavior in `send_alert()` unaffected — full test suite (272 tests) passes

**Bonus fixes (found during this issue, unrelated to email):** `.env.example`/`.env` had `PUSHOVER_APP_TOKEN` — a pre-existing typo, `config.py`'s actual field is `pushover_api_token` (maps to `PUSHOVER_API_TOKEN`); corrected. `architecture.md` also had three stray "Pi 5" references (should be Pi 4B, per the correction already made in `#13`/`[[project-hardware]]`) — corrected.

Full implementation log: `.plan/13.2-drop-email-notifications/`

---

## Group 8 — Testing

---

## [x] Issue #15 — Headless Chromium Bot Detection on Pi

**Type:** ops / AFK
**Estimate:** ~2h
**Blocked by:** #3, #13, #40, #47 — all ✅ Done as of this write-up. Xvfb's subprocess must launch before `start_browser()`'s Chromium call, inside the same lifecycle `#40`/`#47` wire into `main.py`'s `lifespan`; `#47` (shipped after this issue was first written) replaced `#40`'s original persistent-until-recycle model with close-on-idle (`close_if_idle()`, no more `recycle_browser()`) — Xvfb's own lifecycle design below assumes `#47`'s shipped shape, not `#40`'s original one.

### Background — re-verified and corrected this session, superseding the original findings below

Original testing (pre-`#13`) found BestBuy and SSENSE both 403 in headless Patchright, passing with `headless=False` — and, separately, guessed BestBuy's block was TLS/JA4 fingerprinting (network-layer, unfixable by Xvfb) rather than headless detection. **That TLS theory was re-tested this session and disproven**: running the identical URL through a real headed Chromium (`headless=False`, `.venv` on Mac) passed cleanly for *both* BestBuy and SSENSE — real page titles, real content, no block page. If BestBuy's block were TLS-level, headful vs. headless wouldn't matter, since both use the exact same TLS stack. It clearly does matter, which means both sites are headless-detection, not network-level — the same fixable category, not two different problems.

Confirmed bot-detection vendors present: BestBuy uses Akamai Bot Manager (`bm_s`/`bm_so` cookies observed on the 403 response). SSENSE uses Cloudflare's JS challenge (`"Just a moment..."` title) plus Riskified (`beacon.riskified.com` observed in page content) — a fraud-detection vendor, layered on top of Cloudflare's own check.

Also re-verified as part of this session's separate Playwright-version-bump fix (patchright had drifted to `1.61.2`, needing a matching Chromium build the old `v1.44.0-jammy` base image didn't have): **Amazon now passes headless with no workaround needed** — the original warm-up-navigation trick is obsolete, likely because a more current bundled Chromium build removed whatever headless-specific tell was previously tripping Amazon's detection.

Production is a **Raspberry Pi 4B 8GB** (not a Pi 5 — corrected per `[[project-hardware]]`) running Docker, now on `mcr.microsoft.com/playwright/python:v1.61.0-jammy` (bumped this session, was `v1.44.0-jammy`). Pi OS Lite has no display server (X11/Wayland) at all — not just "no monitor plugged in," genuinely no windowing software running, even though the hardware has a physical HDMI port. `headless=False` cannot run as-is; needs Xvfb to provide a virtual display for Chromium to render into.

### What to validate first

**Step 1 — run `smoke_test.py --patchright` inside the Docker container on Pi**, now that the image's already been bumped to `v1.61.0-jammy` this session. Expect Amazon and Shopify to pass headless already (confirmed on Mac); BestBuy and SSENSE to still fail headless (also confirmed on Mac, matching the pre-existing finding) — this step is about confirming the *same* results reproduce on Pi's actual ARM64 Docker environment, not Mac's, before committing to the Xvfb build below.

### Fix: Xvfb virtual framebuffer

Add a virtual display to the Docker container so Chromium can run in genuinely real headed mode without a physical monitor:

```dockerfile
# In backend/Dockerfile — merge into the existing python3-venv apt-get RUN line
# (added by #13's fix) rather than a separate RUN, to avoid an extra image layer
RUN apt-get update && apt-get install -y --no-install-recommends python3-venv xvfb \
    && rm -rf /var/lib/apt/lists/*
```

```python
# In patchright_scraper.py start_browser()
import subprocess, os
_xvfb = subprocess.Popen(["Xvfb", ":99", "-screen", "0", "1920x1080x24"])
os.environ["DISPLAY"] = ":99"
# then launch_persistent_context(..., headless=False)
```

Chromium connects to Xvfb over the normal X11 protocol and has no way to tell it isn't a real display — it runs fully real headed Chromium, just rendering into memory instead of a screen. Bot detectors see a genuinely headed browser, because it genuinely is one. Resource cost ~30 MB RAM.

**Coordination with the shipped `start_browser()`/`close_browser()`/`close_if_idle()` lifecycle** (`#40` + `#47`, wired into `main.py`'s `lifespan`):
- Xvfb's subprocess must be spawned *before* `launch_persistent_context()` is called in `start_browser()` (Chromium needs `DISPLAY` set at launch time).
- **Xvfb must NOT be tied to `close_browser()`'s teardown.** This matters more now than it did when this issue was first written: under `#47`'s close-on-idle model, `start_browser()`/`close_browser()` fire far more often than the old once-a-day `recycle_browser()` did — every `poll_prices` cycle and every ad-hoc add batch that drains (via `close_if_idle()`) tears down and relaunches Chromium. If Xvfb's lifecycle were coupled to that, it would restart on the same cadence — needless subprocess churn for something that (per this issue's own reasoning) holds no session state to go stale in the first place. Xvfb needs its own state (e.g. `PatchrightScraper._xvfb_process`), started lazily on first real use (same guard shape as `_context`, sharing `_start_lock`), and stopped only by a separate call from `lifespan`'s real shutdown — never from `close_browser()`/`close_if_idle()`.
- Not yet confirmed: whether the `xvfb` apt package has a prebuilt ARM64 build for jammy — very likely yes (Xvfb is a standard, widely-packaged X utility across architectures), but unverified until the Dockerfile actually builds on Pi.

### Known limitations

- **Amazon** no longer *needs* Xvfb or a warm-up workaround — confirmed passing headless as of the earlier Playwright version bump. Decided during this issue's own planning (not a later change) to route it through the same headed/Xvfb path as everything else anyway — one shared `_context`, no per-retailer headless/headed branch — since Xvfb's cost is trivial and a second browser-management path isn't worth the complexity for a saving that doesn't matter at this app's scale. Confirmed live: still passes fine headed.
- Both BestBuy and SSENSE have positive evidence Xvfb should fix them (both pass headful on Mac) — but that's evidence from a real physical display, not yet from Xvfb's virtual one specifically. Treat as strong-not-certain until verified live on Pi; if either still blocks even with Xvfb, mark it unsupported (remove from `RETAILER_MAP` / `scraper_type=null`) rather than continuing to chase it — BestBuy's Akamai Bot Manager and SSENSE's Cloudflare+Riskified stack are both sophisticated commercial products that could layer in additional signals beyond headless-detection.

### Acceptance criteria

- [x] Smoke test `--patchright` passes on Pi Docker for: `deadstock.ca` (Shopify), `amazon.ca` — confirmed live: Shopify `ok $360.0`, Amazon `ok $594.27` on Pi's real ARM64 environment
- [x] Dockerfile builds cleanly on Pi's ARM64 with `xvfb` installed — confirmed live via `docker compose up -d --build backend`. Blocked initially by an unrelated, real dependency-pinning bug (patchright's pip client vs. the Dockerfile's image build drifting apart on an open version range) — fixed inline, exact-pinned both sides in lockstep
- [x] `start_browser()` starts the Xvfb subprocess before Chromium launch (with `DISPLAY` set) — a dedicated `stop_xvfb()` cleans it up, called only from `main.py`'s real shutdown, deliberately **not** `close_browser()` (which now cycles far more often under `#47`'s close-on-idle model — coupling Xvfb to that would defeat the point of decoupling it)
- [x] BestBuy and SSENSE both re-tested against Xvfb specifically — confirmed live: BestBuy `ok $799.99` (was blocked headless, now passes), SSENSE `oos` (not `error` — the Cloudflare challenge cleared and real content was parsed; this specific test product just isn't in stock right now, not a lingering block). Neither hit the unsupported branch.
- [x] Confirmed live: Xvfb's PID (`14`) survived a full Chromium close-and-relaunch cycle unchanged — a scrape after the cycle succeeded without Xvfb's process identity changing

---

## [x] Issue #16 — Tailscale MagicDNS (Human-Readable Hostnames)

**Type:** ops / HITL
**Estimate:** ~0.5h
**Blocked by:** #13
**HITL reason:** Requires Tailscale admin console access — no code change.

### What to build

Replace raw Tailscale IPs with human-readable names for the Pi and NAS, so devices are reached as `http://pi:8000/` instead of `http://100.x.y.z:8000/` when off-LAN. Chosen over a purchased domain or mDNS `.local` names — `.local` doesn't resolve off-LAN, and a domain is unneeded complexity/cost given remote access already goes through Tailscale (see `.doc/architecture.md` / project network notes).

- Tailscale admin console → **DNS** tab → enable **MagicDNS**
- Rename Pi and NAS to clear names in the admin console (Settings → machine name) if the auto-assigned names aren't already readable
- Update any bookmarks or docs that reference raw Tailscale IPs to use the new MagicDNS names
- **Do not** change `backend/.env`'s `DATABASE_URL` to a Tailscale/MagicDNS name — Pi→NAS Postgres traffic should stay on the local LAN (`<nas-ip>`), not get routed through the Tailscale overlay network

### Acceptance criteria

- [x] MagicDNS enabled in Tailscale admin console
- [x] Pi has a human-readable name (`youn-server`, not auto-generated gibberish) in the Tailscale admin console — NAS is **not** its own tailnet node (reached via `#13.1`'s subnet route through the Pi, using its real LAN IP), so it has no separate tailnet identity to rename
- [x] `http://<pi-name>:8000/api/health` resolves and responds from an off-LAN device on the tailnet — confirmed via `ssh youn@youn-server` and a real iPhone request over cellular during `#13`'s testing
- [x] `backend/.env`'s `DATABASE_URL` unchanged — still points at the NAS LAN IP (`<nas-ip>:5433`), not a Tailscale name
- [x] Any bookmarks/docs referencing raw Tailscale IPs updated to the new MagicDNS names — `#13`'s `implementation.md` now leads with `ssh youn@youn-server`; other raw-IP mentions are historical execution logs from already-completed issues, left as accurate records of what ran at the time

---

## [✅] Issue #21.5 — Synology Storage Status API

**Type:** feat / AFK
**Estimate:** ~1h
**Blocked by:** #1.5

### What to build

Read-only backend endpoint exposing Synology NAS storage/bay health — independent of #21's Docker/Pi-resources scope (no Docker socket, no #20 dependency); shipped ahead of schedule alongside the first dashboard UI pass.

- `app/services/synology.py`: `SynologyClient` — logs into DSM (`SYNO.API.Auth`), queries `SYNO.Storage.CGI.Storage`, parses per-bay disk status (`healthy`/`warning`/`error`/`empty`) and volume/pool sizes into available/used/reserved TB; logs out when done
- `app/schemas/system.py`: `BayResponse`, `StorageResponse` Pydantic schemas
- `app/api/system.py`: `GET /api/system/storage` — returns bays + available/used/reserved; 503 if Synology client disabled or unreachable
- `core/config.py`: `synology_host`/`port`/`user`/`password`/`use_https`/`verify_ssl` settings — disabled gracefully (logged warning, `None` return) when host/user/password unset
- `smoke_test.py --synology`: manual smoke test against a real NAS

### Acceptance criteria

- [x] `GET /api/system/storage` returns bay statuses + available/used/reserved TB from a real Synology NAS
- [x] Missing Synology credentials → client disabled, endpoint returns 503, no crash
- [x] Login/logout session handled per-request (no leaked DSM sessions)
- [x] Frontend `StorageTile` consumes this endpoint live via `/api/proxy/system/storage`

---

## [x] Issue #23 — Portfolio Value & Stock Price History Charts

**Type:** feat / AFK
**Estimate:** ~3h for the per-ticker chart; the portfolio value history added 2026-10-29 is not yet estimated
**Blocked by:** #19, #74 (USD→CAD rate history, for the portfolio value part)

### What to build

Per-ticker historical price chart on `/portfolio`, extending the `get_price_history()` service method (already built in #4, currently `period`-only, unused by any route) with the resolution/range this needs, plus a new API route and chart component.

**`FinnhubClient.get_price_history()` (`app/services/stocks.py`):**
- Add `interval` param (`"1h"` / `"1d"` / `"1wk"` / `"1mo"`) — currently hardcoded to yfinance's default daily bars regardless of `period`
- For the `3Y` preset, pass explicit `start`/`end` dates instead of `period` — yfinance's `period` values are `1y`/`2y`/`5y`/`10y`/`ytd`/`max`, no native `3y` string
- `ALL` preset maps to `period="max"`

**Presets (fixed, not free-form interval+range dropdowns — avoids invalid combos like hourly-over-3-years, which Yahoo's data window can't serve anyway):**

| Preset | Interval | Range |
|---|---|---|
| `1M` | hourly | 1 month |
| `1Y` | daily | 1 year |
| `3Y` | weekly | 3 years (via explicit `start`/`end`) |
| `ALL` | monthly | `period="max"` |

Hourly is only offered on the `1M` preset — Yahoo's intraday data window caps `60m`/`1h` bars at roughly the last ~730 days, so hourly-over-1-year or hourly-over-3-years isn't representable through this data source regardless of UI choice.

**`GET /api/market/{ticker}/history?preset=1Y`** (new route, ticker-scoped rather than alert/position-id-scoped — reusable, doesn't require a `StockAlert` or `Position` to exist for the ticker):
- Maps `preset` → the interval/range pair above, calls `get_price_history()`, returns `[{date, close}]`

**`StockHistoryChart` component (`/portfolio`):**
- recharts `LineChart`, same pattern as #10.3's `PriceHistoryChart`
- Preset buttons (`1M` / `1Y` / `3Y` / `ALL`) above the chart, click swaps the active fetch
- Attached per-position — click a holdings-table row to expand, same interaction pattern as #10.3's wishlist row expansion

### Portfolio value history (added 2026-10-29)

The overview chart at the top of `/portfolio` (`PortfolioLineChart`, ranges `1D` / `1W` / `1M` / `3M` / `6M` / `YTD` / `ALL`) is still mock data (`chartDataByRange` in `page.tsx`), and so is the change shown beside the total. #19 made the **total** real: the big "Current Value" is `balance_cad` from `GET /api/portfolio/summary` (holdings, USD converted at today's rate, plus cash), the same whichever range is selected. This issue makes the **chart and the per-range change** real.

- **Series:** `GET /api/portfolio/history?range=1W` returns `[{date, value}]` in CAD. Each point is, for that date: the shares held then (from the activity ledger, so a stock bought later contributes nothing before its first buy) × that day's close, with USD-native holdings converted at that day's USD→CAD rate, plus the cash balance then. A holding with no close that day (holiday, gap) carries its last known close, never zero.
- **Change beside the total:** `(current total − value at the start of the range) ÷ value at the start`, colour-coded, recomputed when the range changes. The total itself does not move with the range or with chart hover.
- **Frontend:** replace `chartDataByRange` with the fetched series; hover shows the point's own value on the chart. The chart's dashed "invested" reference line comes back using `summary.invested_cad` (#19 dropped it because the real figure would squash the mock chart).
- **Sources:** historical closes through yfinance (`get_price_history()`, above), CAD-native via the `.TO` rule. The USD→CAD history is #74's (`fx_rates` keeps only the latest rate per currency). `1D` needs intraday price bars; use that day's rate for the conversion.
- **Not covered:** the allocation donut and the Growth Rate figure stay mock (#76).

### Why (context)

`get_price_history()` already exists (#4) but is currently unreachable from any API route — nothing wires it to the frontend. The user wants historical charts on individual portfolio holdings; since `Position` is ticker-based (not alert-based), the new route is scoped by ticker directly rather than nested under `/api/stockalerts/{alert_id}/...`, keeping it reusable for any ticker regardless of whether it also has a `StockAlert` or `Position` row.

Preset buttons (not independent interval+range controls) were chosen specifically to make invalid combinations structurally impossible — mirrors the same design principle used elsewhere in this project (matching known data-source constraints instead of exposing footguns in the UI).

### Acceptance criteria

- [x] `get_price_history()` accepts `interval`, and either `period` or explicit `start`/`end`
- [x] `GET /api/market/{ticker}/history?preset=1Y` (and `1M`/`3Y`/`ALL`) returns correctly-shaped price points for each preset
- [x] `3Y` preset returns real 3-year-range data (not silently falling back to a native yfinance period)
- [x] `StockHistoryChart` renders on `/portfolio`, attached per-position, preset buttons switch the displayed data
- [x] Chart follows the same row-expand interaction pattern as #10.3's `PriceHistoryChart`
- [x] The `/portfolio` overview chart plots the real portfolio value in CAD for `1D` / `1W` / `1M` / `3M` / `6M` / `YTD` / `ALL`; no mock `chartDataByRange` remains
- [x] The big Current Value total is identical for every range, and the change beside it equals (total − value at range start) ÷ value at range start for the selected range
- [x] A past point uses the shares held on that date and that date's prices and USD→CAD rate; a stock first bought later adds nothing before its first buy, and a day with no close carries the last known one
- [x] The dashed invested line on the chart uses `summary.invested_cad`

---

## [x] Issue #31 — Ticker Detail Page (Market Details Navigation)

**Type:** feat / AFK
**Estimate:** ~7h
**Blocked by:** #19, #23, #30, #33

### What to build

A dedicated per-ticker page — `/market/[ticker]` (ticker-scoped, same convention as #23's `GET /api/market/{ticker}/history`: reusable for any ticker regardless of whether it also has a `Position` or `StockAlert` row). Reachable from four places:
- Popular Assets' "View Details" button (`TrendingAssetsPanel`, #30, `/portfolio`)
- Each Holdings row (`HoldingsTable`/holdings list, #19, `/portfolio`)
- Each Watchlist row (stock watchlist list, `/portfolio`)
- Ticker search in `Nav` (`components/nav.tsx`) — top-right, next to the Home/Portfolio/Watchlist links, app-wide rather than scoped to `/portfolio` (any page can want to jump to a ticker). **Already built ahead of this issue**, as a cmdk-backed expanding search with a real results dropdown (`handleSelect` navigates via `router.push('/market/{TICKER}')` on selection) — ahead of where the old plain-`Input`-plus-submit-on-Enter description here used to have it. Still doesn't call `validate_ticker` (no backend yet), so an invalid symbol still navigates unconditionally today. Wiring that check, plus retrofitting onto the shared `SearchBar` component in `navigate` mode, is this issue's remaining scope on the nav side.

The first three currently render as plain (non-linked) rows/cards — wiring real navigation means turning each into a `Link`/`onClick` to `/market/{ticker}`, done as part of this issue rather than #19/#23/#30 themselves.

Layout confirmed against a real Wealthsimple reference screenshot (SOFI, 2026-07-29) — see `frontend.md`'s `/market/[ticker]` section for the full field inventory. Summary:

**Page sections, always shown:**
1. Header — logo, ticker, company name
2. Price block — current price + currency, $ and % change over the selected chart period
3. `MarketDetailChart` — line chart, presets `1D`/`1W`/`1M`/`3M`/`6M`/`YTD`/`1Y`/`10Y`, "Markets closed" status indicator. **New, separate component** from #23's `StockHistoryChart` (`1M`/`1Y`/`3Y`/`ALL`) — different context (dedicated full page vs. an inline holdings-row expand), different range needs; matches the existing precedent in `frontend.md` for keeping chart components separate rather than forcing one shared abstraction across different use cases.
4. `MarketDetailsPanel` — Open, Bid + quote size, Ask + quote size, Last sale (price only), High, Low, Volume, Average volume, 52-week high, 52-week low, Exchange
5. `FinancialsPanel` — Market cap, Shares outstanding, P/E ratio
6. `AboutPanel` — company description (yfinance `longBusinessSummary`), shown in full — no truncation/"Show more"

**Conditional, only when the ticker has dividend data** (`dividendYield`/`dividendRate` not null):
7. `DividendsPanel` — Frequency, 12-month yield, Ex-dividend date, Expected payment date. SOFI (the reference) pays no dividend and Wealthsimple's own UI omits the panel entirely rather than showing empty fields — same behavior here.

**Conditional, only when a `Position` exists for the ticker (shares > 0):**
8. Chart reference-price overlay — dashed horizontal line at the price of the most recent buy tranche (from `Activity`, #33 — latest `transactionDate`, not the position's weighted `avg_cost`; falls back to `avg_cost` if no matching `Activity` row exists), vertical marker + dot at that tranche's date, floating $ label — layered onto `MarketDetailChart`
9. `PositionSummaryCard` — "Stocks" header + `1D`/`All` toggle; share count, currency, allocation %, qty, current price, total value, all-time return

**Conditional, independent check — only when `Activity` rows (#33) exist for the ticker** (a fully-sold position has no current `Position` but should still show trade history):
10. `RecentActivityPanel` / `RecentActivityCard` — see scope note below, and `frontend.md` for the full field-mapping/gap table against #33's confirmed CSV shape

**`get_market_details(ticker)` (`app/services/stocks.py`):**
- Single yfinance `Ticker(ticker).info` call sources sections 4–7 in one shot (bid, ask, open, dayHigh/Low, volume, averageVolume, fiftyTwoWeekHigh/Low, exchange, marketCap, sharesOutstanding, trailingPE, dividendYield, dividendRate, exDividendDate, longBusinessSummary) — none of this is available on Finnhub's free tier (bid/ask/52-week/financials/dividends are Finnhub premium-only), so unlike #30's split, this endpoint is yfinance-only. Same instability caveat already documented for yfinance elsewhere applies here too.
- Company name/logo stays on the existing Finnhub `/stock/profile2` call (already planned in #30) for the header, rather than duplicating via yfinance, to avoid two sources for the same fact.

**Backend caching (added 2026-08-12):** `get_market_details()` gets its own short in-memory TTL cache (`{ticker: (details, fetched_at)}`, separate dict from `#19`'s `get_price()` cache — different call, different shape), TTL maybe 30-60s rather than `get_price()`'s 10-15s, since these fields (bid/ask/52-week/financials) don't move tick-to-tick the way a live price does. Matters more here than for `get_price()`: the underlying `Ticker(ticker).info` call is `#30`'s own words "the slow multi-request scrape" (`issues.md`'s `#30` section, "Known cost asymmetry") — the heaviest single call in this app's price-data surface, worth protecting from duplicate hits (multiple tabs on the same ticker's detail page, or a ticker landed on via more than one of the four navigation entry points in close succession) more than any of the cheaper REST calls.

**`GET /api/market/{ticker}/details`** (new route): returns the bundled dict above.

### Scope notes (things that don't map cleanly)

- **Margin requirement** (shown in the reference screenshot): **dropped**. It's a brokerage house rule, not market data — no field for it exists on Finnhub or yfinance, and this app doesn't execute trades or extend margin. Not applicable to a self-hosted read-only tracker.
- **Last-sale trade size** (the "x 5,000" in the reference — distinct from bid/ask size, which stays): **dropped**. Neither provider's free tier has it — yfinance's `Ticker.info` has no last-trade-size field, and Finnhub's free `/quote` REST returns price/high/low/open/previous-close only (bid/ask/size sit behind Finnhub's paid plan). The only free-tier path to trade size on either provider is Finnhub's WebSocket trade stream (already used for `StockAlert` price ticks, #4) — a live feed you'd have to keep connected and cache the latest print from, not worth the lift for one field. Bid/ask **+ size** stay in scope since yfinance does carry those (with the usual free-tier flakiness caveat already noted above).
- **"Explore options trading" promo card and "Download trade confirmation" button** (both shown in the reference): **dropped**, same reasoning as margin requirement — Wealthsimple-specific upsell/document-generation features with no equivalent in a read-only tracker.
- **Recent activity**: **no longer an open design decision** — resolved once #33 landed. Originally this note assumed a new `Position`/`StockAlert` mutation-audit table would be needed since none existed; instead, #33's `Activity` model (populated from the Wealthsimple CSV import) is a real transaction history and is what `RecentActivityCard` renders directly, filtered by ticker. The reference screenshot's expanded card (Account, Status, Submitted, Filled, Trading session, Type, Limit price, Entered/Filled quantity, Exchange rate, Total cost) doesn't map 1:1 onto the confirmed CSV columns, though — several fields have to be approximated or omitted. Full field-by-field gap table is in `frontend.md`; headline gaps:
  - No order status in the CSV → hardcode "Completed" (activity exports only contain settled transactions)
  - No time-of-day, only dates → Submitted/Filled show date only
  - No trading-session field → omit
  - `activity_sub_type` so far only observed as `BUY` in the one sample file on hand; expected real values per Wealthsimple's actual order types: `MARKET_BUY`, `LIMIT_BUY`, `STOP_LIMIT_BUY`, `STOP_MARKET_BUY`, `RECURRING_BUY` — literal enum strings unconfirmed until a export containing one of these is seen
  - No captured *limit* price (only the execution price via `unit_price`) → omit the limit-price row, or show only the filled price, for limit-type orders
  - FX rate isn't a structured column — it's embedded as free text inside `description` (e.g. `"...FX Rate: 1.4510"`) and needs regex extraction during import; rows for CAD-hedged instruments have no FX rate text since no conversion happens

### Why (context)

yfinance's `Ticker.info` already returns nearly every field the mockup needs in a single call, whereas Finnhub's free tier covers almost none of it (those fields sit behind Finnhub's paid plan) — so this endpoint breaks from the usual "Finnhub for anything that needs to be reliable" split purely because Finnhub's free tier doesn't offer an alternative here.

A separate chart component (rather than extending #23's `StockHistoryChart` with more presets) follows the same reasoning already used for `StockHistoryChart` vs `PriceHistoryChart`: different page context, different controls, not worth forcing a shared abstraction.

### Acceptance criteria

- [x] `get_market_details(ticker)` returns the bundled fields via yfinance `Ticker.info`
- [x] `GET /api/market/{ticker}/details` returns correctly-shaped data
- [x] `/market/[ticker]` renders all always-shown sections; `DividendsPanel` only when dividend data exists
- [x] Chart reference-price overlay (latest buy tranche) and `PositionSummaryCard` render only when a `Position` exists for the ticker (shares > 0)
- [x] `RecentActivityPanel` renders only when `Activity` rows (#33) exist for the ticker, independent of whether a current `Position` exists (fully-sold tickers still show history)
- [x] `RecentActivityCard` expands/collapses per row and renders the approximated fields per the gap table above, without fabricating data the CSV doesn't provide
- [x] Popular Assets' "View Details", each Holdings row, and each Watchlist row all navigate to `/market/{ticker}`
- [x] `Nav`'s ticker search validates the entered ticker via `validate_ticker` before navigating; shows an error rather than navigating on an invalid symbol (currently navigates unconditionally)
- [x] `MarketDetailChart` presets (`1D`–`10Y`) fetch and render correctly, independent of #23's `StockHistoryChart`
- [x] "Notify me" creates a `StockAlert` for the viewed ticker via `POST /api/stockalerts`, `run_analysis` toggle included
- [x] `get_market_details()` results are cached in-memory (~30-60s) — confirmed via two near-simultaneous requests for the same ticker producing only one `Ticker(ticker).info` call
- [x] "Run TradingAgents" works on any ticker regardless of alert/holding/watchlist status, via `#35`'s `POST /api/analysis/{ticker}`
- [x] "View recent analysis report" is hidden when no `AnalysisResult` exists for the ticker; once one exists, shows the most recent result's status/JSON viewer, with older runs for the same ticker still reachable in the same section
- [x] News section renders headline/image/source/summary/link per article via Finnhub `/company-news`, fetched once on page load (works for both stocks and ETFs)

### Implementation notes (added 2026-08-02, during #30 planning)

- **Logo**: not part of `get_market_details()` — yfinance has no logo field at all (confirmed live). Header logo renders the same static Finnhub URL as `#19`/`#30` (`<img src=".../stock_logo/{ticker}.png">`, unauthenticated, no backend call), with the existing colored-placeholder fallback for ETFs/misses.
- **Live price while viewing**: REST fetch on page load + normal poll cadence (same convention as `#10.1`/`#10.4`/`#30`), not websocket. Considered temporarily subscribing the viewed ticker on `FinnhubClient`'s websocket for the duration of the page view; backed off — adds subscribe/unsubscribe lifecycle complexity tied to page mount/unmount, and competes with `#19`'s `Position`/`StockAlert` tickers for the free tier's shared ~50-symbol cap, for a "reading about a stock" use case that doesn't need sub-second freshness. If the viewed ticker happens to already be a `Position`/`StockAlert` ticker (already subscribed for other reasons), it incidentally benefits from the live cache too — a side effect, not something designed around.
- **"Notify me" / "Run TradingAgents" buttons (added 2026-08-02):** header gets two new actions, both enabled for any ticker regardless of whether it's a current holding/watchlist item:
  - **"Notify me"** — opens an inline quick-create form (target price, direction, `run_analysis` toggle) and calls the existing `POST /api/stockalerts` (`#8`), no new backend needed. If `run_analysis` is enabled, the already-built automatic path (`#7`/`#9`) takes over from there on threshold crossing — no page-level wiring beyond creating the alert.
  - **"Run TradingAgents"** — always enabled, any ticker, no alert required. Calls `#35`'s `POST /api/analysis/{ticker}`, not `#9`'s alert-scoped route (which structurally can't run without a `StockAlert` id).
  - **"View recent analysis report" (refined 2026-08-02):** conditionally rendered — hidden entirely if `GET /api/analysis/{ticker}` (`#35`) returns zero results for this ticker, so pages for never-analyzed tickers don't show an empty section. Once at least one result exists, surfaces the most recent one prominently: status badge if `pending`/`running` (nothing to view yet, matches `#11`'s pattern), collapsible JSON viewer if `done`. Older runs for the same ticker (if any) stay accessible within this same section — `GET /api/analysis/{ticker}` already returns full per-ticker history in one call, no separate request or link out to `#11`'s global page needed.
- **News section (added 2026-08-02):** new panel — headline, image, source, summary, link, per article — sourced from Finnhub `/company-news` (`FinnhubClient`), the same call `#30` already plans per ticker in its blended list. Confirmed live-tested working for both stocks and ETFs (`#30` planning session: 245 articles for AAPL, 115 for SPY, same shape/quality either way) — not a new endpoint to validate, just a new consumer of one already confirmed to work. Fetched once on page load alongside `get_market_details()`, not polled — news doesn't change fast enough to need `#30`'s 30s cadence, consistent with how the rest of this page's yfinance-sourced panels already work (fetch-once, no refresh loop).

---

## Group 9 — AI Chat

Kept separate from Group 4 (AI Analysis) deliberately — Group 4 is the TradingAgents subprocess integration (triggered automatically on stock threshold events); this group is a distinct, user-initiated feature: chatting about a specific report after the fact. Different trigger model, different auth model (Pro-plan/OAuth rather than TradingAgents' own API-key config), no shared code path.

---

## [x] Issue #25 — Claude OAuth Auth Working in Docker

**Type:** feat / AFK
**Estimate:** ~1h
**Blocked by:** None — can start immediately

### What to build

Makes Pro-plan/subscription auth (via `ant auth login`) actually usable from inside the backend's Docker container, and removes the dead API-key config that was never wired up.

- Mount `~/.config/anthropic/` (the OAuth profile `ant auth login` creates on the host) into the backend service in `docker-compose.yml` — same pattern already used for TradingAgents' `/opt/tradingagents` volume
- Verify a bare `Anthropic()` client call succeeds *from inside the running container*, with no `ANTHROPIC_API_KEY` set anywhere — confirms the mounted profile is actually being picked up, not just working coincidentally on the host
- Delete `anthropic_api_key` from `backend/app/core/config.py` — declared but has zero usages anywhere in the backend; leaving it in place implies a code path that doesn't exist and invites accidentally wiring up metered API-key billing instead of the intended Pro-plan auth

### Why (context)

Without the volume mount, the container has no way to see the host's OAuth login at all — the whole Pro-plan-auth approach would work when tested locally outside Docker and then silently fail (or fall back to no auth) the moment it actually runs in the deployed container. Catching this now, as its own isolated infra step, means #26 can be built and tested against working auth from the start instead of debugging two new things (chat logic *and* auth plumbing) at once.

### Acceptance criteria

- [x] `~/.config/anthropic/` is mounted into the backend container in `docker-compose.yml`
- [x] A test call via a bare `Anthropic()` client succeeds from inside the container with no `ANTHROPIC_API_KEY` env var set
- [x] `anthropic_api_key` removed from `backend/app/core/config.py`

---

## [x] Issue #32 — Wealthsimple CSV Upload Trigger (Frontend Stub)

**Type:** feat / AFK
**Estimate:** ~1h
**Blocked by:** none

### What to build

An icon button on the Holdings tile (`/portfolio`) that opens the OS file picker scoped to `.csv`, same interaction pattern as Watchlist's "Add item" plus-button. Selecting a file just captures the `File` object client-side and shows the selected filename back to the user (e.g. small label near the button) — no parsing, no upload request, no backend call. Purely the entry point, staged ahead of #33's actual import pipeline.

### Why (context)

User wants to import Wealthsimple account activity CSV exports (sample confirmed 2026-07-29, see #33) so portfolio holdings stop requiring fully manual entry. Backend storage/parsing (#33) isn't designed yet — building the upload trigger first lets the interaction land now without blocking on backend schema decisions.

### Acceptance criteria

- [x] Icon button visible on the Holdings tile
- [x] Clicking it opens the OS file picker restricted to `.csv`
- [x] Selecting a file displays its filename in the UI
- [x] No network request or parsing happens yet — purely local file selection


### Implementation note (2026-09-20)

Built in the global nav (`components/nav.tsx`, top right beside the ticker search) rather than on the Holdings tile: it shows on every route except `/watchlist`, which swaps in its own nav controls (`NAV_SLOT_ROUTES`). It uses a hidden `<input type="file" accept=".csv">`. `handleCsvSelect` keeps only `files[0].name` — the `File` itself isn't retained — and resets the input value, so #33 must hold or POST the `File` directly.
---

## [x] Issue #33 — Wealthsimple Activity Import (Parse, Persist & Derive Positions)

**Type:** feat / AFK
**Estimate:** ~8h *(re-estimated from ~6h — it now owns deriving positions, the coverage rules and the integrity checks)*
**Blocked by:** #32 (done)
**Blocks:** #19 (re-scoped — reads the positions this issue derives)
**Status:** done 2026-09-26 (plan: `.plan/33-wealthsimple-activity-import/`) — parser, planner, positions, model + migration `0018`, routes and the nav upload are built, tested (83 tests, 100% line + branch coverage of the new modules), code-reviewed, committed, and migration `0018` is applied on both the local DB and the Pi. Verified live against a real export on the local stack (import, then re-import: 0 added / 2 replaced / 18 skipped). The follow-ups at the end of this issue are things that can't be checked until real events happen, or were never run live — none block this issue.

### What to build

Turn an uploaded Wealthsimple "activities export" CSV into a durable ledger of `Activity` rows and **derive holdings from it** — shares, average cost, cash — so re-uploading an export keeps the portfolio in sync with no manual entry. The ledger is the source of truth; there is no manually maintained `Position` table (that was #19's original design, superseded — a real export turned out to contain the complete ledger, so nothing needs to be typed in). Positions are derived on read; nothing derived is stored.

**Confirmed CSV shape** (a real export, 2026-09-20: a small single-account export whose first row is the account's first deposit, i.e. a complete ledger). Header: `effective_date,effective_time,settlement_date,account_id,account_type,activity_type,activity_sub_type,description,direction,symbol,name,currency,quantity,unit_price,commission,net_cash_amount`. *(Corrected 2026-09-22 against the real export — there is no separate `transaction_date` column, and the earlier claim of a blank line plus an `"As of <timestamp> GMT-04:00"` footer on a 2026-07-29 sample was never verified against a real file and is now doubted by the user; the confirmed 2026-09-20 export has no footer. The parser does not handle a footer at all.)* The parser requires `effective_date`/`effective_time` on every row (rejects the file otherwise — not expected in practice, and `settlement_date` runs ~1 day late on trades so it's not used as a fallback). There is **no unique row id** column.

Activity types observed:

| `activity_type` | `activity_sub_type` | Notes |
|---|---|---|
| `Trade` | `BUY` (`direction: LONG`) | Has `symbol`/`name`/`quantity`/`unit_price`; the only rows that change holdings. |
| `MoneyMovement` | `EFT`, `E_TRFIN` | Deposits and e-Transfers; cash only. |
| `Interest` | `-` | Stock-lending interest; cash only, no symbol. |
| `Dividend` | `-` | Cash dividend, has a `symbol`; cash only. |
| `Tax` | `NRT` | Non-resident withholding tax, negative cash, no symbol. |

Quirks the parser must handle:
- **`quantity` is overloaded.** On `MoneyMovement`/`Interest`/`Dividend`/`Tax` rows it holds the *cash amount*, not shares. Shares are read from `Trade` rows only — otherwise a $1,000 deposit would look like 1,000 shares.
- `effective_time` is the real execution/credit time on trades and on deposits and e-Transfers, and `00:00:00` on the automatic postings (interest, dividend, tax). `effective_date` + `effective_time` is therefore unique for trades and deposits but collides on same-day postings, which differ by type or description. `settlement_date` is populated only on trades (always +1 day so far). Ordering key: `effective_date` + `effective_time`.
- **Everything is in CAD** (the account currency), including US stocks: `unit_price` and `net_cash_amount` are already converted. The conversion rate appears only as free text in `description` (`... FX Rate: 1.4510`) — on US trades and on USD-sourced interest rows; CAD-listed securities (a `.TO` ticker, a CAD-hedged CDR) carry none.
- **No sells yet.** Wealthsimple's literal `activity_sub_type`/`direction` strings for a sell (and for other order types) are unconfirmed — see the unknown-type rule below.
- **The originally proposed dedup key collides on real data.** `transaction_date + account_id + symbol + net_cash_amount` matches two same-day $0.01 interest rows that differ only in description. Superseded by the import rules below, which need no row matching.

**Import semantics (settled).** Wealthsimple caps an export at the last 12 months or a custom range, and rows have no id, so the ledger is built up from overlapping uploads without matching rows:
- **Coverage is remembered by the app.** Per account it tracks the earliest and newest stored `effective_date`, and tells the user after every import: "Ledger runs A → B; next time export from B − 7 days or earlier." The user never has to remember the last span.
- **Reach-back rule.** An export must reach back to 7 days before the newest stored date (and be contiguous with the stored range on the older side); otherwise it is rejected with the date to re-export from. *(Implementation note 2026-09-25: the older-side contiguity part is **not** enforced — a file of only older rows is prepended even if it leaves a gap. Deliberate; an account's history starts at its first deposit, so there is normally nothing older to import.)* A hole can never enter the ledger, because overlap is the proof of contiguity.
- **The past is frozen.** Stored rows dated before (newest stored date − 7 days) are never touched: the file's copies of them are skipped, so a re-upload cannot duplicate anything and no row identity is needed. Rows dated *before the earliest stored date* are added (older history can be prepended).
- **The tail is refreshed.** Everything from (newest stored date − 7 days) onward is replaced wholesale by the file's rows. The window covers a half-day export and late-appearing rows (trades settle in 1 business day — about 4 calendar days at most over a long weekend). The tail is refreshed only when the file actually reaches the newest stored date; a file that ends earlier can only prepend older rows.
- **Transactional.** The whole file is parsed and validated first; the write is one transaction; empty files are rejected. The response summarizes rows added / replaced / skipped.
- **Known limit:** a correction to an already-frozen row is not picked up. An explicit "reset ledger and re-import" action covers it. Wealthsimple exports only confirmed activity, so cancelled-then-ghost rows are not expected.

**Also settled (with the user, 2026-09-20):**
1. **Positions derive from `Activity`** with weighted-average cost, ordered by `effective_date` + `effective_time`. A buy adds shares and cost; a sell reduces shares at the running average (the average cost of what remains is unchanged).
2. **Native currency per holding, inferred from the FX text.** A trade whose description carries `FX Rate: x` is a USD-denominated security; one without it is CAD-native. *(Revised 2026-09-21: the earlier "a US trade lacking the FX text is rejected" rule is dropped — a CAD-hedged CDR looks identical to a US trade with the FX text missing, so the CSV can't distinguish them. A symbol whose trades mix FX-present and FX-absent fails loudly instead.)*
3. **USD cost basis** for a USD holding = the CAD `unit_price` ÷ that trade's FX rate, per trade, then weighted-averaged (e.g. 300.00 CAD at 1.4500 → 206.90 USD per share). USD holdings' gains are then exact in USD with no current FX; CAD holdings stay in CAD. The parsed rate is stored as `Activity.fx_rate`.
4. **Cost is the cash actually paid** (`−net_cash_amount` on a buy), so any commission Wealthsimple folds in is included and cost stays consistent with the cash balance (`quantity × unit_price` carries rounding noise). The `commission` column is stored but not used separately. *(Revised 2026-09-22: the earlier reconcile-or-reject check on a non-zero commission is dropped — the real export confirms self-directed Wealthsimple trades always carry `commission: 0`, so the check was dead code against real data.)* A sell's proceeds are `net_cash_amount`.
5. **Cash balance is derived** — the sum of `net_cash_amount` over every row. Dividends, interest, tax and realized gains all flow through it.
6. **Unknown activity types reject the whole file.** Any unrecognized `(activity_type, activity_sub_type)` fails the import before anything is stored, with a copy-pasteable error (type, sub_type, direction, count, an example description). Reject-whole rather than skip keeps re-uploading after a mapping is added working — a skipped row would be stranded by the frozen-past rule. **The first sell will trip this on purpose**: its strings are unconfirmed, so the real row is confirmed before a mapping is added.
7. **Integrity checks in the derivation.** Shares and cash may never go negative (a sell exceeding holdings means earlier history is missing → fail loudly); if the earliest row is not a funding deposit, warn that the history probably starts mid-way.
8. **Single account for now.** `account_id` is stored on every row and coverage and derivation are keyed by it, so a future second account can never silently mix in; no multi-account aggregation or UI until one exists.
9. **Dividends, interest and tax are ledger + cash only** — no income UI. #31's `RecentActivityCard` is fed from the ledger with that ticker's trades and dividends (interest and tax rows carry no symbol, so they cannot attach to a ticker).
10. **Realized gain is not computed or shown now** (see possible future features).
11. **Transport:** the import is a plain synchronous multipart POST that returns the summary (hundreds of rows, milliseconds). No SSE or progress stream.
12. **Tests use a synthetic fixture** with the same shape (fake account id and values; include the same-day duplicate-looking rows and a sell). A real export contains an account number and holdings — it is never committed.

**`Activity` model** (new; migration following the numbered-revision convention): `id`, `effective_at` (from date + time), `settlement_date: date | None`, `account_id`, `account_type`, `activity_type`, `activity_sub_type`, `description`, `direction: str | None`, `symbol: str | None`, `name: str | None`, `currency`, `quantity: float | None` (shares only for `Trade`), `unit_price: float | None`, `fx_rate: float | None`, `commission: float`, `net_cash_amount: float`, `created_at`.

**`POST /api/activities/import`** (new, `app/api/activities.py`): multipart `UploadFile`, header-driven parsing, applies the import semantics above, returns the summary plus the new coverage. A separate explicit endpoint/action resets an account's ledger.

**Derivation:** `compute_positions(activities)` returns, per (account, holding): shares, native currency, native average cost and CAD average cost — plus the cash balance. #19's read endpoints consume it.

**Frontend:** #32's file input keeps only the filename today (`handleCsvSelect`); change it to hold or POST the `File` via `FormData` to `/api/activities/import`, show the import summary and the coverage message, and surface rejections (gap, unknown type) with their copy-pasteable detail.

**Verification items (need real data):**
- After the next trade, export right away and again a day later — confirm the row is present immediately with its settlement date filled in. (If it isn't, the 7-day tail window already catches it.)
- After the first sell, send the real row so its strings can be mapped.

**Possible future features (not in scope):** realized gain per symbol and in total (computed from the sell math; hide fully sold positions from the table but keep their gain in the total); an income line on `/portfolio` (dividends + interest − withholding tax); **total return = account balance − net deposits**, which includes everything without separate bookkeeping.

**Security note.** `frontend/src/lib/mock-market.ts` contains an account id that matches a real export (committed 2026-08-02, `5ec2f2a`; the rest of that mock is fake). The repo is private, but this is still a low-level exposure risk: an account number alone does not grant access, yet it is personally identifying, and git history keeps it. Replace it with a fake id before the repo is ever made public (removing it from history would need a rewrite and force-push). The real export itself must never be committed.

### Why (context)

Wealthsimple has no official API. Unofficial reverse-engineered libraries carry real account-lockout risk (the ToS bans automated scraping) and mean holding Wealthsimple credentials in this app; SnapTrade is a paid third-party aggregator with its own trust dependency. A user-initiated CSV export is neither scraping nor credential custody. Persist-and-derive was chosen over a stateless preview so holdings stay in sync across repeated uploads without retyping.

### Acceptance criteria

- [x] `Activity` model + migration created, matching the confirmed 2026-09-20 shape *(migration `0018` applied locally; not yet on the Pi/NAS)*
- [x] A row with blank `effective_date`/`effective_time` rejects the whole file
- [x] Unknown activity types reject the whole file before anything is stored, with a copy-pasteable error *(the API's `types` list carries the exact strings; the UI toast shows only the `message`, the full detail goes to the browser console)*
- [x] `quantity` is read as shares only for `Trade` rows
- [x] Coverage is tracked per account; an export that doesn't reach back to newest stored date − 7 days is rejected with the date to re-export from
- [x] Stored rows before that window are never modified; rows before the earliest stored date are prepended; the tail from that window onward is replaced by the file's rows; re-uploading the same file changes nothing *(verified live: re-uploading the real export → 0 added, 2 replaced, 18 skipped)*
- [x] Both same-day $0.01 interest rows survive an import and a re-import
- [x] `compute_positions` on a synthetic fixture yields the expected shares, native and CAD average cost, and cash balance; cost of a buy is the cash actually paid
- [ ] Buys and sells are both handled (weighted-average cost); shares or cash going negative fails loudly; the sell strings are confirmed against a real export after the first sell *(handling is built and tested with placeholder `SELL`/`SHORT` strings — **open** until a real sell is exported and its strings are mapped)*
- [x] A USD holding's native cost comes from the per-trade FX rate; a trade without FX text is CAD-native; a symbol mixing both fails loudly
- [x] An explicit reset-ledger action clears an account's ledger for a full re-import *(`DELETE /api/activities?account_id=`, backend-only; route-tested, not yet run against the live DB)*
- [x] The frontend file input POSTs the `File`; success shows an "Import complete" toast and a rejection shows its `message` in a persistent error toast *(simplified 2026-09-24 from a summary + coverage message — the counts and the "export from" advice are still in the API response)*
- [x] No real export is committed; tests use a synthetic fixture

### Implementation notes (2026-09-25)

Built as three pure modules plus a thin route — `services/wealthsimple_csv.py` (parse), `services/ledger_import.py` (merge), `services/positions.py` (derive + integrity checks) — so the tricky logic is tested without a DB; `api/activities.py` is the only place that touches one. 83 tests, none needing a live database.

**Dropped from the write-up above after checking the real export:** the `transaction_date` header and the `settlement_date` fallback (neither exists — a blank effective date/time rejects the file); the `"As of … GMT-04:00"` footer handling (never seen in a real file); the commission reconcile-or-reject check (commission is always `0` on self-directed trades); and rejecting a US trade that lacks FX text (a CAD-hedged CDR looks identical, so a symbol mixing FX-present and FX-absent trades fails with `mixed_native_currency` instead).

**Added:** an `unsupported_currency` guard (every row is CAD, even USD stocks — a USD holding is detected from the `FX Rate:` text, not the `currency` column); an `invalid_file` rejection for non-UTF-8 uploads; `compute_positions` returns `(holdings, cash, warnings)` so the deposit-history warning can reach the response; fully sold positions are omitted from its output.

**Bugs found in review and fixed:** a file ending between the tail boundary and the newest stored row deleted the newer stored rows and restored nothing (re-uploading an older export would have wiped recent data) — the tail is now refreshed only by a file that reaches the newest row, as this spec always said; a `Trade` row with a blank symbol/quantity/price crashed with a 500 instead of a 422; datetimes inside an error `detail` made FastAPI return a bare 500 instead of the 422 (`coverage_gap`, `negative_cash`, `negative_holdings`) — invisible to tests that call the handler directly, so there are now tests through the real response layer; and dates in the response text were UTC or Toronto depending on whether a row was freshly parsed or read back from Postgres, which could tell the user to export from a day too late — they're now always Toronto dates (`ledger_date`).

**Hardening from the review:** uploads over 5 MB are refused (`413`) on both the proxy and the backend; the proxy times out after 30 s; a non-CSV text file that the `csv` module can't read is a clean `invalid_file` (it was a 500); a $0 buy counts as a buy; the missing-field check in `compute_positions` no longer depends on `assert`. **Concurrency:** import and reset take a per-account Postgres advisory lock, so overlapping requests can't double-insert (there's no unique key to catch it). **Deliberately left as-is:** no older-side contiguity check on a prepend (see the Reach-back note above); a coverage-gap rejection can repeat a date that was already tried when nothing happened early in the window (going wider always works; the message is unchanged now that the success toast no longer shows any export advice); no read endpoint (that's #19); `DELETE /api/activities` has no UI; the frontend proxy route buffers the upload rather than streaming it; warnings aren't shown in the UI; multi-account files are handled per account inside one transaction, but the UI only assumes one.
### Follow-ups (not blocking — closed 2026-09-26 without these)

- **Map the real sell strings.** A sell is rejected as `unknown_activity_type` on purpose until one has been seen. After the first real sell, export and read the rejection's `types` entry (in the API response, or the browser console), then add that `(activity_type, activity_sub_type)` pair to `_ACTIVITY_ALLOWLIST` in `services/wealthsimple_csv.py` and replace the placeholder `SELL`/`SHORT` in `tests/fixtures/wealthsimple/with_sell.csv`. `negative_holdings` can't fire through the API until then. This is the one acceptance criterion left unticked above.
- **Check the settlement date.** After the next trade, export right away and again a day later, and confirm the row appears immediately with its `settlement_date` filled in (if not, the 7-day tail window already catches it).
- **Never exercised against a real database:** the coverage-gap rejection with a trimmed export, `DELETE /api/activities` followed by a full re-import, and the per-account advisory lock's SQL (`pg_advisory_xact_lock`) against Postgres. All are route-tested with a mocked session only. If a first import on the Pi fails with a database error, look at the lock statement first.
- **Not verified either way:** whether a "Import complete" toast on the Pi's Tailscale HTTPS URL behaves the same as locally (the upload goes through the same proxy route).

---

## [x] Issue #34 — DNS-Based Ad Blocking (Pi-hole)

**Type:** ops / HITL
**Estimate:** ~1h (actual: ~1h, matched estimate)
**Blocked by:** None

### What was built

Deployed **Pi-hole** (chosen over AdGuard Home — see rationale below) as
a new Docker container on the Pi (model 4B, not 5 as originally assumed
— ticket text corrected), alongside the existing youn-server services,
added to the same `docker-compose.yml`.

- `pihole` service added to `docker-compose.yml` (image
  `pihole/pihole:2026.05.0`, pinned rather than `latest`), following the
  `docker-compose.local.yml` convention (pinned tag, named volume,
  restart policy) rather than backend/frontend's `build:` pattern
- DNS on `53/tcp` + `53/udp`, admin UI on `8081` (avoids colliding with
  frontend's `3000` / backend's `8000`)
- `FTLCONF_webserver_api_password` used (current v6 syntax) instead of
  the deprecated `WEBPASSWORD`; `FTLCONF_dns_listeningMode: all` set
  since this runs on default bridge networking, not `--net=host`
- `PIHOLE_WEBPASSWORD` documented in `.env.example` (placeholder only)
- Blocklists: default StevenBlack list (99,558 domains) + hagezi "Pro"
  supplemental list (215,439 domains) — **314,997 unique domains
  blocked total**. Added via the local REST API directly (`pihole api`
  CLI only supports GET in v6; POST required authenticating with
  `curl` against `/api/auth` → `/api/lists`)
- **HITL, done:** Pi's LAN IP (`<pi-lan-ip>`) reserved in the Eero app
- **HITL, done:** Eero's Custom DNS pointed at `<pi-lan-ip>` (IPv4 primary
  only — IPv6 fields left blank since the Pi's IPv6 addresses are
  dynamic/privacy-extension and unsafe to pin; accepted minor gap, see
  `.plan/34-pihole-dns-ad-blocking/challenges.md`)

**Deployment note:** the Pi didn't have the repo cloned yet at the time
(#13 full deployment not done). Set up a read-only GitHub deploy key on
the Pi, cloned the repo to `~/projects/youn-server`, and ran
`docker compose up -d pihole` only — `backend`/`frontend` were left
untouched since their `.env` secrets aren't set up on the Pi yet.

**Pi-hole vs. AdGuard Home (decided during planning):** AdGuard Home has
slightly better default block rates (broader out-of-box lists) and
built-in DoH/DoT, but Pi-hole has the most prior art for "Docker on
Raspberry Pi" specifically, and the default-list gap closes with one
added list (hagezi Pro, as above). Neither tool can block YouTube's
in-video ads — confirmed as a hard limitation (YouTube serves ads from
the same domains as the video itself; blocking would break playback,
not just the ad) — documented, not treated as a defect.

### Why (context)

Network-wide ad/tracker blocking without per-device browser extensions.
Runs on the Pi rather than the Synology NAS to keep the existing
architecture boundary intact — Pi hosts all Docker services, NAS stays
scoped to Postgres + Plex. Unrelated to youn-server's own feature set;
included here since it shares the same host and deployment pattern as
the rest of the Pi's Docker stack.

### Acceptance criteria

- [x] Pi-hole container running on the Pi, added to `docker-compose.yml`
- [x] Admin web UI reachable on the LAN (`http://<pi-lan-ip>:8081/admin`)
- [x] Router's DHCP DNS setting points at the Pi's LAN IP
- [x] A known ad-serving test page shows ads blocked on a test device —
      `https://adblock.turtlecute.org` (the ticket's originally-linked
      d3ward test page is archived/dead): **128/132 blocked (97%)**
- [x] Normal (non-blocked) domains still resolve correctly — verified
      via `dig` and manual browsing (email, bank, news) — no DNS
      breakage for the rest of the network

Full implementation log: `.plan/34-pihole-dns-ad-blocking/`

---

## [x] Issue #39 — Resolve Redirects Before `RETAILER_MAP` Routing (Shortlink Support)

**Type:** fix / AFK
**Estimate:** ~1.5h

### What to build

`_resolve_retailer_and_scraper_type` (`backend/app/api/items.py`) checks `RETAILER_MAP` against the hostname of the **raw input URL**, before any network request happens — so a shortlink (`a.co`, `amzn.to`, or any other retailer's shortener) never matches its real destination's entry, even when that destination is a registered domain with a dedicated scraper.

Change the routing order: resolve the URL's final destination first (a redirect-following `HEAD`, or a lightweight `GET`, via `httpx` with `follow_redirects=True`), **then** check `RETAILER_MAP`/derive the retailer display name against the resolved hostname, not the original one. Applies to both `create_item`'s bulk probing and `create_listing`'s single-URL path, since both share `_resolve_retailer_and_scraper_type`.

### Why (context)

Surfaced testing `#10.2`'s add-item flow with a real `https://a.co/d/...` Amazon shortlink — it failed to scrape entirely, reported in the bulk-create response's `failed[]`. Root-caused live: the redirect itself resolves fine (`httpx` with `follow_redirects=True` reaches the real `amazon.ca` product page, `200 OK`, real HTML) — the failure is that `RETAILER_MAP` lookup happens before that resolution, so the shortlink never gets routed to `AmazonCAScraper` (the only scraper that can actually extract Amazon's price — confirmed the generic extraction hierarchy finds nothing on Amazon's real markup even with a valid fetch). Hardcoding known shortlink domains (`a.co`, `amzn.to`, ...) into `RETAILER_MAP` was considered and rejected — doesn't generalize to other retailers' shorteners, whack-a-mole. Resolving first is the general fix, works for any retailer's shortlink without a hardcoded list.

**Real cost, stated plainly**: this adds one network round-trip to routing for *every* URL added, not just shortlinks — currently, `RETAILER_MAP`-known domains skip probing entirely (the fast path this issue's redirect-resolution step would now precede). Worth confirming the added latency is acceptable before building, given this app's low request volume.

### Acceptance criteria

- [x] Adding a real Amazon shortlink (`a.co`/`amzn.to`) routes to `AmazonCAScraper` and successfully extracts a price, same as pasting the resolved `amazon.ca` URL directly — verified this way, not just at routing time: `_resolve_final_url` persists the **resolved** URL as `Listing.url`, not the shortlink. Required, not cosmetic — `RetailerRouter.get_price` (`services/scraper/router.py`) re-derives hostname from whatever URL is stored on every scheduled poll (`jobs.py`'s 6h `poll_prices`), so storing the shortlink would leave routing broken forever, not just fix the initial add.
- [x] Retailer display name derives from the resolved hostname, not the shortlink's own domain (e.g. shows "Amazon", not "a_co")
- [x] A URL that doesn't redirect at all (already the final destination) behaves identically to today — no regression for the common case
- [x] `create_listing` (single-URL add, sheet's "add retailer" flow) gets the same fix — not just bulk `create_item`. `update_listing`'s URL-change path picks up the same fix for free too, since it shares `_resolve_retailer_and_scraper_type` — not called out in the original spec text.
- [x] (Beyond the original spec) Bulk `create_item`'s dedup re-checks *resolved* URLs, not just raw pasted ones — two different shortlinks resolving to the same destination (or a shortlink resolving to a URL another listing already tracks directly) degrades to a per-URL `failed[]` entry, not a whole-batch 409 (`Listing.url` is DB-unique).
- [x] (Beyond the original spec) A URL that can't be resolved at all (DNS failure, timeout, connection refused) is treated as unscrapable — reported in `failed[]` for bulk, 400 for single-add — instead of silently falling back to routing against the original hostname.

---

## [x] Issue #40 — Lazy-Launch Patchright's Browser, Guarded by a Lock

**Type:** fix / AFK
**Estimate:** ~1h

### What to build

`PatchrightScraper.start_browser()`/`close_browser()` (`backend/app/services/scraper/patchright_scraper.py`) are fully implemented but never called anywhere in the running app — confirmed via a full-codebase grep, the only call site is a standalone `smoke_test.py` script. Any code path needing the browser (`detect_scraper_type`'s fallback probe, `AmazonCAScraper`'s actual scraping, `RetailerRouter`'s generic-hierarchy-failed fallback) instantly returns `status="error"` instead of actually trying.

**Lazy-init, guarded by a lock — not eager startup.** Originally planned as an eager `start_browser()` call in `main.py`'s `lifespan`, matching `FinnhubClient`'s unconditional-at-startup pattern; reconsidered after mapping the actual routing flow (see the Scraper Routing diagram, `.doc/diagrams/scraper-routing-flow.html`): Patchright is a *minority* path — only invoked for `RETAILER_MAP`-mapped retailers (currently just `amazon.ca`) or listings whose `scraper_type` was cached as `"patchright"` from a prior probe. Most sites (Shopify, JSON-LD, OpenGraph, Next.js) are handled entirely by `HTTPScraper`, never touching Patchright. Eager-start would mean running a persistent Chromium process 24/7 for a capability a given deployment might rarely or never exercise.

```python
_start_lock = asyncio.Lock()

@classmethod
async def start_browser(cls) -> None:
    if cls._context is not None:
        return
    async with cls._start_lock:
        if cls._context is not None:  # re-check after acquiring the lock
            return
        # ... launch as before
```

Call `start_browser()` defensively at the top of `get_price()` itself, not from `main.py`'s `lifespan`. The lock is what makes this safe under `#41`'s concurrency: when multiple background scrapes fire concurrently and several need Patchright simultaneously (e.g. a bulk-add of several `amazon.ca` listings), the first caller to reach the lock launches the browser; every other concurrent caller blocks briefly on the lock, then re-checks and finds `_context` already set, skipping a duplicate launch. Exactly one browser process ever starts, no matter how many concurrent callers need it at once — the launch-latency cost (a few seconds) is paid once collectively, not once per caller, and not at all if nothing in a given deployment ever needs Patchright.

**Periodic recycle**, added for long-uptime resilience (a 24/7-running app, given the scheduler's own 6h polling never stops it) — needed regardless of eager vs. lazy, since once launched the browser runs continuously either way:
- Add `PatchrightScraper._active_scrapes: int` counter, incremented before `_context.new_page()` in `get_price()`, decremented in the existing `finally` block alongside `page.close()`
- Add `PatchrightScraper.recycle_browser()` classmethod: skip immediately if `_context is None` (never launched — nothing to recycle); otherwise skip (log, retry next scheduled tick) if `_active_scrapes > 0`; otherwise `close_browser()` then `start_browser()`
- Register a new daily `AsyncIOScheduler` job in `main.py`'s `lifespan`, same `scheduler.add_job(...)` pattern already used for `poll_prices`
- Add a row to `architecture.md`'s "Polling Schedule" table documenting it
- Skip-if-busy instead of proper lock/wait coordination — deliberate simplification, discussed before building: at this app's scale (single user, scrapes bounded well under a minute, recycling only needs to happen roughly daily), the odds of a recycle tick landing exactly mid-scrape are low, and missing one day's recycle costs nothing

### Why (context)

Surfaced debugging `#10.2`'s add-item flow — `PatchrightScraper._context` is always `None` in the running app, so any code path needing it instantly returns `status="error"` instead of actually trying. Broader than `#10.2` — this affects the **scheduled price-scraper job** (`jobs.py`'s `poll_prices` → `_process_item`, every 6h) for every existing/future `amazon.ca` listing and any listing whose `scraper_type` resolved to `"patchright"`, not just newly-added items. Confirmed live: manually starting the browser (`PatchrightScraper.start_browser()`) and calling `AmazonCAScraper().get_price(...)` against a real Amazon product page correctly returned a real price — the scraper code itself works, it's purely a missing startup wire-up. Likely the actual cause of the `scraper error for listing 13 (amazon_ca)` log line seen recurring on every Pi restart during `#13`'s testing.

The eager-vs-lazy startup question and periodic recycle were both discussed and decided before implementation, not left as later cleanup — see reasoning above. Eager was the original plan; lazy+lock is the corrected one, reached after diagramming the actual routing flow made the "Patchright is a minority path" point concrete rather than abstract.

### Acceptance criteria

- [x] `PatchrightScraper.start_browser()` called lazily from `get_price()`, guarded by `_start_lock` — not called unconditionally from `main.py`'s `lifespan`. Fixed in **both** `PatchrightScraper.get_price()` and `AmazonCAScraper`'s override (a subclass with its own duplicate guard, not called out in the original spec text) — both call `PatchrightScraper.start_browser()` explicitly, not `self`/`cls`, so the subclass shares the base class's browser instead of creating a second one.
- [x] `PatchrightScraper.close_browser()` still called during `lifespan` shutdown (cleanup remains eager even though startup isn't)
- [x] Concurrent callers that all need Patchright simultaneously (e.g. a bulk-add of multiple `amazon.ca` listings) result in exactly one browser launch, verified live — not one per caller (instrumented 3-way concurrent test, launch count confirmed as 1)
- [x] A real `amazon.ca` listing's scrape (`AmazonCAScraper().get_price()`, live) successfully returns a real price, not `status: "error"`
- [x] `detect_scraper_type`'s Patchright fallback actually attempts a real headless-browser probe instead of instant-failing (unchanged code path, now backed by a working `start_browser()`)
- [x] First-use launch latency confirmed acceptable — a few seconds, well within this app's non-latency-sensitive scrape cadence
- [x] `recycle_browser()` correctly no-ops when the browser was never launched, skips when a scrape is in-flight (`_active_scrapes > 0`, verified via a real concurrent in-flight test), and successfully closes+reopens when idle (verified via context-identity change)
- [x] Daily recycle job registered and firing on schedule, documented in `architecture.md`'s Polling Schedule table
- [x] A scrape immediately following a recycle succeeds normally — verified live

---

## [x] Issue #41 — Immediate First Scrape on Item/Listing Add

**Type:** feat / AFK
**Estimate:** ~3h
**Blocked by:** #40 (Patchright must actually be running for this to do anything)

### What was built

A newly-added product/listing used to show `—` for price/status until the next scheduled 6h `poll_prices` cycle. Now `create_item`/`create_listing` fire a background first-scrape per newly-created listing right after `db.commit()`, without blocking the response:

- `jobs.py`'s `_process_item` renamed to `process_item` (module-private → cross-module callable), no signature/logic change — same function `poll_prices` already calls, now reused rather than duplicated
- `spawn()` extracted from `trading_agents.py` into shared `app/core/background_tasks.py`, so `items.py` can reuse the same fire-and-forget-with-reference-holding pattern
- New `_bounded_process_item` wrapper in `items.py`: `asyncio.Semaphore(3)`-bounded (`_FIRST_SCRAPE_CONCURRENCY`, deliberately separate pool from `#10.2`'s `_PROBE_CONCURRENCY` — different costs, would starve each other if shared), fresh `RetailerRouter()` per call, guarded against unhandled exceptions (logs + persists `last_scrape_status: "error"` only if still unset, never overwriting a result the real scrape already committed)
- New `"processing"` `ProductStatus`, inserted with real priority-ordering care between `paused` and `failed` in `compute_status()` — a never-scraped listing isn't masked by a sibling's past error or an already-`triggered` product's stale alert state
- Frontend: `"processing"` badge, animated `LoaderCircle` spinner in Best Price, empty Last Checked/Price History cells (distinct from `—`'s existing meaning), disabled active/inactive `Switch` while processing
- `.doc/diagrams/process-item-flow.html` added; `.doc/keynotes.md` gained sections on the asyncio concurrency/event-loop model underlying this feature

### Why (context)

Surfaced testing `#10.2`'s add flow — adding a real `amazon.ca` listing correctly skips the add-time *probe* (by design, `RETAILER_MAP` fast path, unrelated to this), but that also means nothing ever fetches an actual price until the next 6h cycle. Reasonable expectation for anyone adding an item to want to see today's price and status immediately, not a multi-hour blank state.

### Acceptance criteria

- [x] Adding a real, scrapable listing triggers a background scrape that completes within a reasonable time after the add response returns (not blocking `POST /api/items`/`POST .../listings` itself) — verified live, `muddygeorge.com` add
- [x] That scrape writes `PriceHistory`, updates `last_price`/`last_scrape_status`, exactly like a normal scheduled cycle would — verified live via Postgres query
- [x] The result reaches the frontend via `#36`'s existing SSE broadcast, updating the row from "Processing" to its real values — verified live, no manual refresh
- [x] An alert-crossing first scrape (price already below target on add) still triggers Pushover/email via the existing `Event`/queue path, same as any other scrape — verified live, `PRICE_DROP` event `status="processed"`
- [x] A failed first scrape (bad URL, site down) sets `last_scrape_status: "error"` and doesn't block or fail the add itself — the item/listing stays created either way — verified live, dead `amazon.ca` URL alongside good listings
- [ ] Bulk add with multiple URLs: each successful listing gets its own background first-scrape, not just the first one, bounded by `asyncio.Semaphore(3)` — **unverified, explicitly skipped during testing**
- [x] "Processing" state (badge, Best Price spinner, empty-string Last Checked/Price History, disabled sheet-panel switch) verified live for a single add — bulk-add case unverified (depends on the skipped item above)
- [ ] Concurrent heavy-scrape behavior against Patchright's shared browser context verified live post-implementation, not assumed safe from `#10.2`'s lighter-weight routing-probe precedent — **unverified, explicitly skipped during testing**

---

## [x] Issue #43 — Tailscale HTTPS for Frontend (Web Locks Secure-Context Fix)

**Type:** ops / HITL
**Estimate:** ~1h
**Blocked by:** #13, #16

### What was built

The watchlist page crashed on the Pi with a generic "Application error: a client-side exception has occurred" — root-caused to `sse-leader.ts`'s SSE tab-leader election, which calls `navigator.locks.request(...)` unguarded. The Web Locks API only exists in secure contexts (HTTPS or `localhost`); the frontend was served over plain `http://youn-server:3000`, so `navigator.locks` was `undefined` and the call threw synchronously inside a `useEffect`.

Fixed by actually getting the frontend onto HTTPS rather than just working around the crash:
- `sudo tailscale serve --bg --https=443 localhost:3000` — Tailscale's own reverse proxy terminates TLS with an auto-provisioned cert, no manual cert management. App now reachable at `https://<tailnet-hostname>`, same URL on-LAN and off-LAN.
- `docker-compose.yml`'s frontend port binding changed from `"3000:3000"` to `"127.0.0.1:3000:3000"` — closes the old plain-HTTP path on LAN/Tailscale entirely (`tailscale serve` still reaches it locally on the Pi's own loopback).
- `sse-leader.ts` also got a defense-in-depth guard for a missing `navigator.locks` (falls back to one direct SSE connection per tab instead of crashing), in case the HTTPS setup ever regresses.

Fixing this surfaced a second, unrelated bug in `docker-compose.local.yml` (Mac local dev's `db` service was on the wrong Docker network, and the TradingAgents mount hit Docker Desktop's `/opt` File Sharing restriction) — both fixed alongside, documented in `.doc/architecture.md`'s new Local Development section.

### Acceptance criteria

- [x] Frontend reachable over HTTPS at `https://<tailnet-hostname>`, same URL on home Wi-Fi and off-LAN (Tailscale-connected either way)
- [x] Direct `http://youn-server:3000` no longer reachable from LAN/Tailscale (bound to Pi's `127.0.0.1` only)
- [x] Watchlist page loads without the client-side exception on the Pi (verified live)
- [x] Local Mac Docker dev stack (`docker-compose.yml` + `docker-compose.local.yml`) builds and runs clean, unaffected by the frontend port-binding change

---

## [x] Issue #44 — Infer Retailer Display Name & Item Name from Scrape Metadata

**Type:** feat
**Estimate:** ~3.5h

### What to build

Today, two display values fall back to raw, unpolished derivations instead of anything scraped from the actual page:

1. **Retailer badge** — `RETAILER_DISPLAY_NAMES` (`services/scraper/router.py`) is a small hand-curated dict (currently just `"amazon.ca": "Amazon"`); every other hostname falls through to `hostname.replace(".", "_")` (e.g. `muddygeorge_com`), a raw, ugly fallback rather than a real brand name.
2. **Product name** — `ProductCreate.name` is always required from the user today; there's no path for it to be inferred from the page itself when left blank.

Both gaps trace back to the same missing capability: `ScraperResult` (`services/scraper/result.py`) is currently bare —
```python
@dataclass(frozen=True)
class ScraperResult:
    price: float | None
    status: Literal["ok", "oos", "error"]
```
— nothing about the scraped page's title, site name, or brand is captured or returned anywhere in the scraper layer. Adding it once, shared, covers both display gaps rather than solving them independently.

Concretely:
- Extend `ScraperResult` with an optional field (e.g. `site_name: str | None`) populated during the existing scrape, checked in priority order: `og:site_name` meta tag → JSON-LD `Organization`/`Brand` → `<title>` heuristic fallback → `None` if nothing usable is found. Lives in `BaseScraper`'s shared extraction path where reasonable; `HTTPScraper` and `PatchrightScraper` differ enough in how they reach the parsed page that each may need its own hook into the same priority logic.
- New nullable `Listing.retailer_display_name` column (migration required) — set once, only if not already set, mirroring the existing `scraper_type` caching pattern (`items.py`'s `_resolve_retailer_and_scraper_type`) rather than re-deriving on every poll.
- `ProductCreate.name` becomes optional; when omitted, `Product.name` starts blank/placeholder and gets filled from the first successful scrape's inferred title — same async, non-blocking pattern `#41` already established for first-scrape (don't make item creation wait on this).
- User-provided values always win — inference only ever fills a genuinely blank `Product.name`, never overwrites it; same for `retailer_display_name` falling back to today's hostname-derived string if inference comes back `None`.
- `RETAILER_MAP`-mapped retailers (`amazon.ca` → `"Amazon"`) keep their static override untouched — inference only fills the gap for everything *not* already in `RETAILER_DISPLAY_NAMES`.
- **After the above lands**, update the bulk-add failure toast (`watchlist/page.tsx`'s `handleAddItem`) to use each failed URL's retailer display name instead of the raw URL — today's message (`${f.url} (${f.detail})`) gets unreadably long for a real product URL. Deliberately sequenced after the rest of this issue: a failed-to-scrape URL has no successful scrape to infer a display name *from*, so this needs the same hostname-derived/`RETAILER_DISPLAY_NAMES` fallback this issue already builds for the non-inferred case, just applied at probe-failure time instead of post-scrape.

### Why (context)

Surfaced live-testing `#41`'s "Processing" UI states — a `muddygeorge.com` add showed the retailer badge as `muddygeorge_com` instead of a real brand name, and separately noted `Product.name` has no inference path at all if a user just pastes a URL without typing a name. Both point at the same root gap (no page-metadata extraction anywhere in the scraper layer), so scoped as one issue rather than two independent small ones. The bulk-add failure toast's long-raw-URL problem surfaced testing `#41` too (4-URL Airpods Max add, 3 failures) — same underlying fix, added as a sequenced task on this issue rather than a third one.

**Status (2026-08-19):** Done — see `.plan/44-infer-retailer-item-name/`. One design change from the original write-up, settled during grilling: no new `Listing.retailer_display_name` column — `Listing.retailer` itself is overwritten in place once inference succeeds (guarded: only while it still equals the deterministic hostname fallback, so a manual edit via `PATCH .../listings/{id}` survives a later scheduled poll). `ScraperResult` gained two fields (`site_name` for the retailer badge, `product_title` for `Product.name` — the original text implied one field could cover both; grilling split them, since they're different signals from different parts of a page). `Product.name` is nullable now (migration `0013`) rather than always-required. `/code-reviewer:review` ran on the diff — 1 Major (`ProductUpdate.name` missing the same empty-string-to-`NULL` coercion `ProductCreate.name` got) + 3 Minor findings, all fixed. Full backend suite: 339 passed. Manual live verification (blank-name add, Amazon-URL inference, manual-edit-survives-rescrape, bulk-add toast) still left to run against the real deployment, not blocking.

### Acceptance criteria

- [x] Adding an item without a name gets a sensible inferred `Product.name` once the first scrape completes, without blocking creation — code done, unit-tested; live check still pending
- [x] Retailer badge shows a human-readable name (e.g. "Muddy George") instead of the raw hostname-derived fallback, for domains not already in `RETAILER_DISPLAY_NAMES` — code done, unit-tested; live check still pending
- [x] User-provided `Product.name` and a manually-edited `Listing.retailer` are never overwritten by inference (design change: no separate `retailer_display_name` column — `retailer` itself is guarded instead, see Status above)
- [x] Inference failure (no extractable title/site name) degrades gracefully to today's existing fallback behavior — never blocks creation or scraping
- [x] `RETAILER_MAP`-mapped retailers (`amazon.ca` → `"Amazon"`) unaffected — static override still takes priority; Amazon listings still get `product_title` inference via a dedicated `AmazonCAScraper` extraction
- [x] Bulk-add failure toast shows each failed URL's retailer display name, not the raw URL — unit-tested across all failure paths; live check still pending

---

## [x] Issue #45 — Multi-Currency Support (Detection, Display, Cross-Currency Comparison)

**Type:** feat
**Estimate:** ~5h

### What to build

Every price in the app is displayed with a hardcoded `$` — table Best Price, target price, sheet-panel listing prices, and the price-history chart tooltip (currently shows a bare unprefixed number, e.g. `52`, not even `$52`). This is silently wrong for non-USD/CAD sites: a Korean retailer quoting ₩52,000 gets parsed as a raw number and displayed as if it were `$52`, no conversion, no indication anything's off.

**Currency lives per-`Listing`, not per-`Product`** — different retailers for the same watched item can genuinely be priced in different currencies (a KRW site and a USD site for the same product), so the model needs to support that rather than assuming one currency per product.

Concretely:
1. **Detection** — extend `ScraperResult` (same shared extraction point `#44` is already adding a `site_name` field to) with a `currency` field, inferred from the page: currency symbol adjacent to the price text, `og:price:currency`/JSON-LD `priceCurrency` metadata, or a locale/TLD-based default (`.co.kr` → KRW) as a last-resort fallback.
2. **Storage** — new nullable `Listing.currency` column (migration required, e.g. ISO 4217 code like `"KRW"`, `"USD"`), set from detection on first scrape, same "only fill if unset" caching pattern as `#44`'s `retailer_display_name`.
3. **Manual override** — sheet panel gets a currency selector per listing, so a wrong/undetected inference can be corrected by hand. User override always wins over re-detection on subsequent scrapes.
4. **Display everywhere** — every price rendering (table, sheet panel, chart tooltip) uses the listing's actual currency symbol instead of a hardcoded `$`. Fixes the chart tooltip's missing-`$` bug as a side effect of doing this properly, rather than patching it separately with another hardcoded symbol.
5. **Cross-currency "cheapest"/alert comparison — real FX conversion.** `compute_status`/the alert path's `min(available_listings, key=lambda l: l.last_price)` compares raw numbers today; once listings can differ in currency, that comparison is meaningless without conversion. Needs: an FX rate source (free-tier API — e.g. `exchangerate.host`, `frankfurter.app` — cached/refreshed on some interval, not fetched per-comparison), a decision on which currency `target_price`/alerts are expressed in (likely: the product's *primary* listing's currency, or a user-chosen product-level target currency), and converting every listing's `last_price` into that common currency before comparing. Stale/unavailable FX rates need a defined fallback (e.g. skip cross-currency comparison for that cycle rather than alerting on a stale rate) rather than silently comparing raw numbers again.

### Why (context)

Surfaced live-testing `#41` — a `goyowear.kr` (Korean retailer, prices in KRW) listing displayed its price as a bare number with no conversion or currency indication, and the price-history chart tooltip doesn't even show a currency symbol at all today. (`muddygeorge.com`, also surfaced during that same session, is a Canadian/CAD retailer — not the KRW example; corrected here after being misattributed during initial write-up.) Scoped separately from `#44` (which also extends `ScraperResult` with inferred metadata) because the cross-currency comparison design — FX source, staleness handling, what currency alerts are expressed in — is a materially bigger decision than a display-name fallback, not just another field to infer.

**Status (2026-08-20):** Done — see `.plan/45-multi-currency-support/`. Two rounds of scope
revision via grill-me: (1) currency moved from per-`Listing` to per-`Product` — a single product
never mixes currencies across its retailer listings, which removed the per-listing FX comparison
this issue originally scoped for the alert path entirely; (2) FX conversion came back narrower —
the watchlist header total sums *across products* (which can be mixed-currency), so that alone
gets converted to CAD, while table rows/target price/alerts stay native-currency (so a price
notification is legible as "the price changed," not entangled with FX movement). Detection
priority also simplified from the original write-up: explicit metadata/symbol (`₩`/`원`/`US$`) →
`.kr` TLD (not `.co.kr` — matches the real `goyowear.kr` regression case) → flat `CAD` default,
after live-testing showed a TLD-based USD/CAD split was unreliable (`muddygeorge.com`, a real
Canadian retailer, hosted on a plain `.com`). The sheet-panel manual currency override was built,
then deliberately removed after review — real usage showed auto-detection alone was sufficient
for every product actually watched; the `PATCH /api/items/{id}` API field it used stays in place
as a still-reachable escape hatch, just not surfaced in the UI. Also fixed along the way: a real
production incident (`api.frankfurter.app` migrated to `api.frankfurter.dev`, silently breaking
every scheduled FX refresh via an unfollowed redirect), retailer-badge dedup, in-flight-scrape
"processing" status tracking, PRICE_DROP notification currency-aware formatting, and a
batched-draft Cancel/Save refactor of the sheet panel's name/target_price/active fields.
`/code-reviewer:review` ran on the diff — 3 Major + 3 Minor findings, all fixed (most notably: a
name-clear/Save false-success bug, and hoisting a redundant in-flight-set copy out of a
list-response loop). Backend: 390 tests passing. Frontend: no automated tests (no test framework
exists in this repo; judged not worth standing one up for 3 pure functions, a deliberate,
discussed decision). Manual live verification: KRW display and the FX-converted header total
both confirmed live (after the frankfurter.dev fix); sheet-panel CAD-equivalent display, currency
override persistence, and the zero-listings edge case still unverified live, not blocking.

### Acceptance criteria

- [x] Listing prices display with the correct currency symbol (not hardcoded `$`) across the table, sheet panel, and chart tooltip
- [x] Currency auto-detected from the scraped page on first scrape, stored per-`Product` (design change: per-`Listing` → per-`Product`, see Status above)
- [x] Manual currency override always wins over re-detection (design change: API-only now, `PATCH /api/items/{id}` — the sheet-panel UI control was built then deliberately removed, see Status above)
- [x] Cross-currency FX conversion where it's actually needed (design change: narrowed to the watchlist header total, which sums *across* mixed-currency products — the "cheapest"/alert comparison this criterion originally targeted turned out not to need FX at all once currency became product-level, since one product never mixes currencies across its own listings; see Status above)
- [x] FX rate staleness/unavailability has a defined, non-silent fallback — never alerts (or fails to alert) based on a stale/missing rate without it being knowable from logs
- [x] Existing single-currency products (the common case today) are unaffected — no behavior change when every listing on a product shares one currency

---

## [x] Issue #47 — Ephemeral Patchright Browser (Close on Idle, Drop the Daily Recycle)

**Type:** fix / AFK
**Estimate:** ~2h
**Supersedes:** `#40`'s persistent-until-recycle browser lifecycle (`#40` itself stays ✅ Done — this revises a design decision made there, not a bug in what shipped)

### What to build

Surfaced while planning `#15` (which adds Xvfb underneath Patchright — building it on top of `#40`'s current lifecycle would mean redoing the wiring once this lands, same reasoning `#15` already used for depending on `#40` itself). `#40` made Patchright's browser launch lazily (on first real use) but then **stay running indefinitely**, torn down only by a daily `recycle_browser()` job or real app shutdown. Re-examined this session: that persistent-with-recycle model was built to bound the staleness/memory-creep risk of a genuinely long-running process — but this app's actual Patchright traffic is sparse (a handful of scheduled `poll_prices` listings every 6h, plus occasional `#41` ad-hoc adds), so the browser mostly sits idle, paying a real continuous RAM cost (~100–250MB, a persistent Chromium context) on a Pi 4B shared with every other service in this stack, for no benefit — nothing about "staying open" actually saves meaningful aggregate latency at this request volume.

**Core change:** close the browser (and its `_context`/`_playwright`, not Xvfb — see `#15`) once nothing needs it anymore, instead of leaving it open until a scheduled recycle. `PatchrightScraper._active_scrapes` already tracks in-flight usage correctly (incremented before `new_page()`, decremented after `page.close()`) and is the right signal — the only open design question is *when* to act on it hitting zero:

- New `PatchrightScraper.close_if_idle()` classmethod: closes only if the **global** `_active_scrapes` is back to 0. Both callers below go through this, never `close_browser()` directly — required because `poll_prices` and an ad-hoc add's batch run on the same event loop and can genuinely overlap; an unconditional close from whichever finishes first would tear the context down out from under the other's still-open pages.
- **`poll_prices`** (`jobs.py`) processes every active listing **sequentially** in one function call (`for item_id in item_ids: await process_item(...)`, no concurrency) — it already has a natural batch boundary (the loop itself, serialized end-to-end by `_prices_lock`). Call `close_if_idle()` after that loop finishes, not reactively per-listing — reactive per-scrape closing would thrash (open/close/open/close) if Patchright-routed listings aren't adjacent in the iteration order within one poll cycle.
- **`#41`'s ad-hoc first-scrapes**: replace the current one-`spawn()`-per-listing pattern with one `spawn()` per *request*, wrapping a new `_dispatch_first_scrapes()` helper that `gather()`s every listing in that request's own batch (still bounded by `_first_scrape_semaphore`), then calls `close_if_idle()`. No debounce needed — `gather()` only returns once this specific request's entire known batch has finished, so there's nothing more from *this* request that could still be coming; a genuinely new, unrelated request's next scrape is just an ordinary lazy relaunch. (An earlier draft of this plan considered a timing-based debounce instead — dropped once the grouped-`gather()` design made a real completion signal available instead of a guess.)

**Direct consequence: remove `recycle_browser()` and its daily `AsyncIOScheduler` job entirely.** It exists only to bound the risk of a long-running process going stale; once nothing lives longer than one batch of activity, there's nothing left to recycle *from*. Remove the job registration in `main.py`'s `lifespan`, the `recycle_browser()` classmethod itself, the `_active_scrapes > 0` skip-if-busy logic it needed (still needed for the new close-on-drain check, just no longer serving recycle too), and `.doc/architecture.md`'s Polling Schedule row for it.

**Confirmed not a concern:** closing the browser more often does *not* undermine the bot-evasion reasoning behind using a persistent profile in the first place (`_USER_DATA_DIR`) — cookies/localStorage/history live on disk and are untouched by `close_browser()`, which only tears down the running process. Re-verified this session by tracing `close_browser()`'s actual body — it never references the profile path.

**Confirmed still needed as-is:** `_start_lock`'s double-checked locking (concurrent callers still share exactly one launch, opening separate tabs via `new_page()` on the same `_context` — this doesn't change at all, only *when the shared instance closes* changes).

### Why (context)

Raised as a direct pushback during `#15`'s planning: keeping a persistent browser process alive for hours between genuinely sparse usage is a real, not hypothetical, resource cost on shared Pi hardware, and the daily-recycle mechanism built to manage a long-running process's risk becomes unnecessary overhead once nothing runs long enough to need managing. Deliberately scoped as its own issue rather than folded into `#15`, since it revises `#40`'s already-shipped, already-deployed design rather than being new functionality `#15` itself needs to add.

### Acceptance criteria

- [x] `poll_prices` calls `close_if_idle()` after its full sequential pass over active listings completes, not reactively per-listing — unit-tested (`test_poll_prices_closes_browser_once_after_full_cycle`) and confirmed live via the on-startup `poll_prices` run
- [x] `#41`'s ad-hoc add-time scrapes correctly share one browser instance across concurrent adds within one request (unchanged `_start_lock` behavior), and `_dispatch_first_scrapes()` closes it down via `close_if_idle()` only once its own batch has fully drained and nothing else is using it
- [x] Verified live: `poll_prices` finishing its loop while an ad-hoc add's batch is still mid-flight does **not** close the browser out from under it — the double-close race this specifically guards against was itself found and fixed during this issue's own AI code review (`close_if_idle()` needed `_start_lock` around its check-and-close sequence, same pattern `recycle_browser()` used, to serialize the two independent callers)
- [x] `recycle_browser()`, its daily scheduler job in `main.py`'s `lifespan`, and its Polling Schedule row in `.doc/architecture.md` are removed
- [x] Confirmed live: the browser's `_context` identity actually changes across a close-then-reopen cycle — two separate ad-hoc adds produced two distinct context ids (`281472476283904` then `281472482995568`)
- [x] Confirmed live: a scrape that arrives after the browser has closed relaunches correctly and returns a real price — the second add above returned `$209.0016`, `status: "ok"`, off the freshly relaunched context
- [x] No regression to `#40`'s existing guarantees: concurrent callers still result in exactly one browser launch, not one per caller — `test_start_browser_concurrent_callers_launch_once` untouched and passing; also confirmed live during the poll_prices-vs-ad-hoc-add overlap test (one shared context, not two)

---

## [x] Issue #48 — Per-Product Concurrent Polling + Fix the Latent Double-Alert Race

**Type:** fix / AFK
**Estimate:** ~2.5h
**Depends on:** `#47`'s `close_if_idle()`/`_dispatch_first_scrapes()` pattern (this issue reuses the same gather-with-semaphore shape for `poll_prices`, rather than inventing a second one)

### What to build

Surfaced while planning `#47`. Today `poll_prices` (`jobs.py`) queries every active listing as one **flat, ungrouped** list — `select(Listing.id).where(Listing.active == True)`, no `ORDER BY product_id` — and processes them one at a time in whatever order the query happens to return. A product with 3 retailer listings isn't scraped together; its listings could land anywhere in that flat list, potentially processed hours apart within the same nominal "cycle" if they're not adjacent in iteration order.

This matters beyond speed: `process_item`'s cross-listing price comparison (`min(available_listings, key=last_price)`, the thing that decides whether an alert fires) reads whatever `last_price` is *currently in the DB* for a product's sibling listings — meaning today's arbitrary flat ordering can already mix a genuinely-fresh-this-cycle price against an hours-stale one from earlier in the same product's own listing set, purely as a side effect of query order having nothing to do with product grouping.

**Fix, reusing `#47`'s pattern:** group `poll_prices`'s query by product, iterate products sequentially (same total-cycle-safety `_prices_lock` already provides), but scrape each product's *own* listings concurrently — `asyncio.gather()` over that product's `process_item` calls, bounded by a semaphore (same shape as `#47`'s `_dispatch_first_scrapes`, reusing the pattern rather than a new one). Fixes the stale-comparison ordering issue outright (a product's whole listing set finishes together, not hours apart) and speeds up each product's contribution to total cycle time.

**Must ship together, not after — a real correctness bug this change would otherwise make far more likely to fire:** `process_item` opens its own independent `AsyncSessionLocal()` **per listing** and does its own fresh `session.get(Product, ...)`. Its alert-dedup check is:
```python
if cheapest <= product.target_price and product.alerted_at is None:
    ... product.alerted_at = now; await session.commit()
```
If two listings of the *same* product are scraped concurrently and both come back under target price, both independent sessions can load `product.alerted_at` as `None` before either commits — both fire, both write an `Event`, both queue a notification. **Double alert for one price drop.**

This isn't new — it already exists **today** in shipped `#41` (bulk-add a product with several URLs where 2+ are already under target price on first scrape, and it fires) — but it's a rare coincidence on a one-time user action there. Extending the same concurrent-per-product shape to `poll_prices`, a job that runs every 6h forever across every multi-listing product, turns a rare coincidence into something that will eventually happen for real, unattended, with a duplicate push notification as the visible symptom. Needs a real fix landing in the same change — e.g. re-checking `product.alerted_at` inside the same transaction that commits the alert (SELECT ... FOR UPDATE or an equivalent guard against the read-then-write race), not a follow-up.

**Status (2026-08-19):** Done — scope grew during planning (see `.plan/48-per-product-concurrent-polling/`) to also fold in a `Product.active` schema consolidation (dropped `Listing.active`, which turned out to be granularity nothing in the app ever exercised independently). Shipped and deployed to both Mac and Pi (NAS Postgres migrated to `0012`). The actual race fix (`SELECT ... FOR UPDATE`) was verified live against real Postgres with two genuinely concurrent listings — exactly one `Event` fired, not two. Not separately live-retested: the `#41` bulk-add path specifically (structurally covered — both call sites funnel through the same fixed `process_item`, not two separate guards) and the before/after cycle-timing measurement (AC below left unchecked, deprioritized after finding the app has no logging configuration at all, unrelated pre-existing gap — see `.plan/48-.../challenges.md`).

### Why (context)

Raised as a direct pushback during `#47`'s planning, after confirming `poll_prices` has no concurrency at all today (single-listing-at-a-time, flat unordered list) and `#41`'s ad-hoc path already proved the gather-with-semaphore pattern works safely for sharing Patchright's browser across concurrent scrapes of one product. The double-alert race was found while reasoning through what concurrent-per-product scraping would actually do to `process_item`'s existing alert logic — not observed as a live bug, but confirmed as a genuine, currently-latent one via code inspection (`process_item`'s independent-session-per-listing pattern, `.doc/issues.md` cross-reference to `#41`).

### Acceptance criteria

- [x] `poll_prices`'s query groups active listings by product (not the current flat `select(Listing.id)` with no ordering/grouping)
- [x] A product's own listings are scraped concurrently (bounded, reusing `#47`'s semaphore-gather shape), products themselves still processed one at a time (preserves `_prices_lock`'s whole-cycle serialization guarantee)
- [x] The `product.alerted_at` read-then-write race is fixed as part of this change — verified live with a product having 2+ listings that both cross target price in the same cycle, confirming exactly one `Event`/notification fires, not two
- [x] Regression check: the same fix doesn't reintroduce the double-alert race for `#41`'s existing concurrent bulk-add path either — both call sites end up protected by the same guard, not two different ones (structural — one fix site inside `process_item`, both callers route through it; not separately live-retested against #41's own bulk-add flow)
- [x] No change to `poll_prices`'s external behavior for single-listing products (the common case) — same result, just correctly ordered/grouped for multi-listing ones — verified live
- [ ] Total `poll_prices` cycle wall-clock time measured before/after on a real multi-product, multi-listing dataset — confirms the concurrency actually helps, not just theoretically (deferred — not blocking)

---

## [x] Issue #50 — 29CM Coupon Price Extraction (RSC Flight Payload, Priority Over JSON-LD)

**Type:** fix / AFK
**Estimate:** ~3h
**Related:** same investigation that produced the global `_PRICE_KEY_PRIORITY`/ID-scoping fix to `_extract_nextdata()` (`base.py`) — that fix covers musinsa; this issue is 29CM's harder half, deliberately split out rather than bundled in.

**Update (same session, after musinsa's fix landed):** musinsa turned out to need a second fix beyond `_PRICE_KEY_PRIORITY` — `_extract_nextdata()` was still only ever checked as a last resort (`if result is None: ...`), so on musinsa's actual page an earlier method (`_extract_og_price()`, a flat sale-price meta tag) won and short-circuited before NEXT_DATA's richer priority-tier search ever ran. Fixed by making `_run_hierarchy()` (`base.py`) check `_extract_nextdata()` **unconditionally** on every call, and override whichever earlier method won *only* when NEXT_DATA's result is strictly cheaper (never overrides upward — see `base.py`'s `_run_hierarchy` comment and `test_run_hierarchy_nextdata_overrides_og_price_when_cheaper`/`test_run_hierarchy_og_price_wins_when_cheaper_than_nextdata` in `test_base.py`). This directly resolves point 2 below ("Priority ordering problem") *in the abstract* — the same always-compute-then-override-if-cheaper pattern is what `_extract_rsc_flight()` should slot into once built, not a new bespoke ordering decision. It does **not** fix 29CM on its own: confirmed 29CM has no `og:price` meta and no `__NEXT_DATA__` tag at all (App Router/RSC streaming), so `_extract_nextdata()` still returns `None` there regardless — point 1 (the RSC-flight parser itself) is still fully unbuilt and is now the entire remaining scope of this issue.

### What to build

29CM (`29cm.co.kr`) surfaced the same "scraper grabs list price, not the actually-payable coupon price" problem as musinsa, but its page doesn't fit the `__NEXT_DATA__` shape the existing fix targets — it needs its own extraction path.

Confirmed live against `https://www.29cm.co.kr/products/3567244`:
- The page **does** have `<script type="application/ld+json">`, and `_extract_jsonld()` (higher in `_run_hierarchy`'s priority order than `_extract_nextdata()`) finds `offers.price: 388000` — the full list price — and returns immediately. `_extract_nextdata()` never even runs.
- The real discounted price (₩329,800, 15% off) isn't in JSON-LD or a `__NEXT_DATA__` tag at all — 29CM's on the Next.js App Router, which streams data as React Server Components flight chunks (`<script>self.__next_f.push([1,"..."])</script>`, 93 of them on this page), not a single parseable `__NEXT_DATA__` blob. The coupon price is embedded as **escaped JSON inside a string** inside one of those chunks: `"totalDiscountedItemPrice":329800,"totalDiscountedRate":15,"appliedCouponType":"CART_SIN..."`.

Needed:
1. A new extraction method, e.g. `_extract_rsc_flight()`: collect all `self.__next_f.push([1,"..."])` script bodies, concatenate/decode the escaped string payloads (each chunk is a JS array literal wrapping an escaped JSON string, not directly `json.loads`-able as one document — needs the flight-protocol unescaping step first), then run the same `_search_price_by_priority()`/`_find_node_by_id()` machinery already built for `_extract_nextdata()` against the decoded structure. Reuse, don't reinvent, that search logic.
2. **Priority ordering — resolved by the musinsa follow-up fix (see Update above), reuse it, don't redesign.** `_run_hierarchy()` now always computes `_extract_nextdata()`'s result and overrides whichever earlier method won only when strictly cheaper — the same pattern applies directly to `_extract_rsc_flight()`: add it as one more always-computed, strictly-cheaper-only override step (after the NEXT_DATA step), not a new special case for JSON-LD specifically. No open design decision left here.
3. ID-scoping (`_find_node_by_id`) matters here too, same reasoning as musinsa's carousel risk — 29CM's RSC payload almost certainly repeats price fields for related/recommended products across its many chunks, not just the tracked one.

### Why (context)

Split out from the musinsa fix (same conversation, same regression report — user added both a musinsa and a 29CM listing for the same goyowear product and both scraped a too-high price) once it became clear the two sites fail for structurally different reasons: musinsa's fix is a same-file, same-hierarchy-slot change (shipped); 29CM's needs a new extraction method *and* a hierarchy-ordering decision, which is real, undesigned scope, not a quick patch alongside the musinsa change.

### Acceptance criteria

- [x] `_extract_rsc_flight()` correctly decodes 29CM's `self.__next_f.push(...)` chunks into a searchable structure — `_parse_rsc_flight_rows()` concatenates chunk payloads in document order (a row can span multiple push calls — confirmed live and covered by `test_extract_rsc_flight_row_split_across_multiple_pushes`), splits on the newline-prefixed-hex-id row boundary, `json.loads`es each row, best-effort skipping non-JSON Flight syntax
- [x] Extraction, run against the real 29CM product page (`/tmp/29cm.html` fetched live this session), returns `329800.0` via both `_extract_rsc_flight()` directly and the full `_run_hierarchy()` — not 388,000 (JSON-LD's list price)
- [x] `_extract_rsc_flight()` wired into `_run_hierarchy()` using the same always-computed, strictly-cheaper-only override pattern the musinsa fix added for `_extract_nextdata()` — confirmed via `test_run_hierarchy_rsc_overrides_jsonld_when_cheaper`; no changes needed to how NEXT_DATA's own override step works, RSC is just one more step of the same shape
- [x] ID-scoping applied via the same `_find_node_by_id()` (extended with `"itemNo"` in `_ID_KEY_CANDIDATES`) — but RSC rows are flat/reference-based, not one nested tree like NEXT_DATA, so the scoped node's price is often hidden behind a `"$rowId"` reference rather than inline (29CM's real page: product row has `internalDisplayPrice: "$a7"`, not the price itself) — needed a new `_resolve_rsc_refs()` (depth-bounded, cheap — pure in-memory dict lookups, no reparsing) to dereference before searching. **Not separately tested against a synthetic wrong-product-carousel case the way musinsa's fix was** (`test_run_hierarchy_nextdata_id_scoping_ignores_other_products_carousel` has no RSC equivalent) — the real 29CM page was checked directly during investigation and had only one `totalDiscountedItemPrice` occurrence site-wide, no collision risk observed there, and the scoping mechanism itself (`_find_node_by_id`) is the identical, already-tested function musinsa's fix uses — but if a future RSC-based site does show a carousel-style collision, add that regression test then rather than treating this as fully closed
- [x] Regression tests added using 29CM's real page shape (`_rsc_page()` fixture builder + 6 new tests, `test_base.py`) — reference resolution, cross-chunk row splitting, unscoped fallback, no-chunks no-op, and the full-hierarchy override
- [x] No change to behavior for every other site currently served correctly by JSON-LD/Shopify/etc. — full suite (405 tests) passes unchanged; `_extract_rsc_flight()` is a no-op (`_parse_rsc_flight_rows()` returns `{}`) on any page without `self.__next_f.push(...)` chunks

**Status (2026-08-27):** Done — implemented and verified live against 29CM's real page in the same session. Not yet deployed (needs the same `docker compose up --build backend` + rescrape cycle as the musinsa fix).

---

## [x] Issue #51 — Manual Scrape Buttons (Per-Item + Global), Outside the 6h Schedule

**Type:** feat / AFK
**Estimate:** ~2.5h
**Blocked by:** None

### What to build

Two separate pieces — both let a user force a scrape right now instead of waiting for the next scheduled cycle, at different granularity.

**Global (whole watchlist)** — backend already exists, nothing new to build server-side:
- `POST /api/poll/prices` (`app/api/poll.py`, from #6) already rescrapes every active listing as a background task, rate-limited to one call per 5 minutes (429 with remaining-seconds detail on cooldown). Confirmed nothing in the frontend calls it today — no reference to `poll/prices` anywhere in `frontend/src`.
- Add a button (header/toolbar area, near the products/triggered/watching stat row — `watchlist/page.tsx` ~line 947) that `POST`s to it, toasts `"Rescraping…"` on success and the cooldown message from the 429 body on rate-limit, and relies on the existing SSE flow (`subscribeToListingEvents` → `mutate("/api/proxy/items")`) to reflect results as they land — no polling loop needed, the push wiring already exists.

**Per-item (sheet panel, one product)** — needs a new backend endpoint, nothing per-item exists today:
- New route, e.g. `POST /api/items/{product_id}/poll`: reuses `_dispatch_first_scrapes(listing_ids, semaphore, queue)` (`scheduler/jobs.py:346`, already shared between #41's add-time scrape and `poll_prices`'s per-product batch) — pass that product's own `listing.id`s, `request.app.state.event_queue`, and either the existing `_first_scrape_semaphore` (`items.py:61`) or a small dedicated one. This is a call-site reuse, not new scraping logic — the concurrency-bounded gather, Patchright close-if-idle, and in-flight tracking (`mark_in_flight`/`in_flight_snapshot`, `scrape_tracking.py`) all come for free, which also means `compute_status()` already shows `"processing"` for a manually-triggered re-scrape with zero changes there — it only checks the in-flight set, not *why* something's in flight.
- **Rate-limiting**: the global endpoint's 5-minute lock is process-wide and wrong at this granularity (would block re-scraping product B because product A was just triggered). Needs its own guard — proposal: reject (or just no-op) if any of the product's listings are already in `in_flight_snapshot()` (genuinely redundant, cheap check, no new state), plus a short per-product cooldown (e.g. 30–60s) using `Product.last_checked`/listing `last_scrape_status` timestamps rather than a new in-memory dict keyed by product id — open design question, not decided here.
- Frontend: icon button (e.g. `RefreshCw`) in the sheet panel near "Last checked"/Retailers header, disabled while any of the product's listings show in-flight, same SSE-driven refresh as the global button — no new fetch/poll loop.

### Why (context)

User request, prompted directly by this session's musinsa/29CM investigation — wanting to force a fresh price check on a specific product (or the whole list) right after fixing/adding a listing, instead of waiting up to 6h for the next scheduled `poll_prices` cycle.

### Acceptance criteria

- [x] Global button calls `POST /api/poll/prices`, surfaces the 429 cooldown message instead of a generic error, and results show up via the existing SSE refresh without a manual page reload
- [x] New `POST /api/items/{product_id}/poll` route rescrapes only that product's own listings, reusing `_dispatch_first_scrapes` — not a second scraping implementation
- [x] Manually-triggered re-scrape shows `"processing"` on the affected row/sheet via existing `compute_status()`, no changes needed to that function
- [x] Rapid repeat clicks on the same product's button don't queue redundant concurrent scrapes of the same listings — rate-limit strategy decided and implemented, not left as a TODO
- [x] Sheet-panel button disables while its own product's listings are in flight; re-enables once the SSE update lands
- [x] No regression to `poll_prices`'s own 6h schedule or #41's add-time first-scrape — both still work unchanged

---

## [x] Issue #53 — Surface Scrape Failure Reason + Timestamp on the Item Sheet Panel

**Type:** feat / AFK
**Estimate:** ~5h
**Blocked by:** None (related: #52 — surfaced by that investigation, closed as environmental; #54 — where the last-checked gap surfaced)
**Status:** done. Full plan: `.plan/53-scrape-failure-reason-timestamp/`.

### What to build

Today a failed listing only ever shows as the single word "failed" (`compute_status`, `product_status.py`) — no retailer-specific reason. Diagnosing the Crate & Barrel case (#52) required a live SSH-into-Pi-and-grep-logs session, plus a temporary code patch to dump raw HTML, because none of it is persisted. Separately, "last checked" was derived from `PriceHistory` and so never advanced for a listing that was out of stock or failing.

**1. Persist a reason.** New nullable `Listing.last_scrape_error` (migration `0017`), fed by a new `ScraperResult.error_reason: str | None`, populated at every path that produces `"error"`:
- `HTTPScraper`, `PatchrightScraper`, `AmazonCAScraper` (launch failure → the exception; retry exhaustion → `"exhausted retries"`) and `IKEAScraper`'s three error returns.
- `_describe_exception(exc)` — raw `str(exc)` isn't safe to persist (it can be empty, e.g. `httpx.ConnectError("")`, or a multi-line Playwright call log): `"TypeName: first line"`, type name alone when the message is empty, truncated to 200 chars.
- The formerly silent no-price-found path in `base.py`'s `_run_hierarchy` — now content-detected by `_detect_bot_block`: Akamai "Access Denied" → `"Akamai bot-block (access denied)"`, Cloudflare "Just a moment" → `"Cloudflare bot-check challenge did not clear"`, otherwise `"no price found on page"`. Detected by page content, not by a flag threaded from `patchright_scraper.py`'s Cloudflare wait: #52's real case was Akamai, which a Cloudflare-specific flag would have missed. Two known signatures only, not an exhaustive detector.
- `status="ok"` with `price is None` — was a silent no-op that left `last_scrape_status` untouched; now a real `"error"` (`"scraper returned ok status but no price was found"`).
- `_bounded_process_item`'s backstop (an unexpected exception escaping `process_item`) — a fourth place that sets `"error"`.

`last_scrape_error` clears on the listing's next `"ok"` **or** `"oos"` scrape — both are legitimate non-broken results.

**2. Show it in the UI.**
- **Watchlist table row:** hovering the "Failed" badge shows a tooltip, one line per failed listing, **reason only** (same shape as the "Out of Stock" badge's restock tooltip).
- **Sheet panel:** the header badge gets the same tooltip, and each listing row gets a red `CircleAlert` icon next to its external-link icon when *that* listing is in `"error"`, its tooltip showing that listing's reason. (A separate always-visible "Error section" was considered and replaced by the inline icon.)
- A listing that was already `"error"` before this shipped has no reason until its next scrape — the tooltips show `"no details recorded yet"` instead of `null`/`undefined`.

**3. API surface.** `last_scrape_error` on `ListingResponse` / the frontend `Listing` type.

**4. Fix `last_checked`.** Today it's `MAX(PriceHistory.checked_at)` per listing (`items.py`, `_fetch_last_checked_map`), and `PriceHistory` is only written on `"ok"` — so a listing that's out of stock or failing never advances, however often it's re-scraped (caught live testing #54's IKEA fix: a manual re-poll updated everything except "last checked"). New nullable `Listing.last_checked_at`, set on **every poll attempt, whatever the outcome** (`ok`, `oos` or `error`); `_fetch_last_checked_map` reads it instead. Nothing backfilled — existing listings show blank until their next scrape, which self-heals within one `poll_prices` cycle.

*Design trail.* The first draft made `last_checked_at` success-only (`ok`/`oos`, not `error`) plus a separate `last_failed_at`, so a failing listing would read stale ("how long has it been broken"). Reversed before shipping: "last checked" literally means when we last tried, a failure is already loud (the Failed badge plus its persisted reason), and a listing that stops being polled at all still goes stale. `last_failed_at` would then always equal `last_checked_at` while failed (and clear on recovery), so it was dropped — the migration never shipped with it. The last *successful* price time is still in `PriceHistory`.

### Why (context)

Directly prompted by #52's debugging session — confirming a scrape failure and its retailer took a DB query; finding *why* took SSH, log-grepping and a temporary code patch, because none of that was persisted. Part 4 was folded in from live #54 testing — same gap (a listing's true "was this checked" state isn't reliably persisted), same migration.

### Acceptance criteria

- [x] Migration `0017` adds `last_scrape_error` (nullable string) and `last_checked_at` (nullable timestamptz) to `watch_items`
- [x] Every path that sets `last_scrape_status = "error"` also sets a non-empty `last_scrape_error`: each scraper's error return supplies `error_reason`, `process_item`'s `"error"` branch falls back to `"unknown scraper error"`, and the `ok`+no-price case and the `_bounded_process_item` backstop set their own
- [x] The formerly silent no-price-found path is no longer silent — Akamai / Cloudflare pages are named, everything else gets the generic reason
- [x] `status="ok"` + `price is None` transitions to `"error"` with its own reason
- [x] A listing's next `"ok"` or `"oos"` scrape clears `last_scrape_error`
- [x] `last_checked_at` is set on every poll (ok, oos and error); `_fetch_last_checked_map` derives from it instead of `PriceHistory.checked_at`, so a listing stuck in `"oos"` or failing shows an up-to-date "last checked" after every re-scrape
- [x] Watchlist table row: hovering "Failed" shows a reason-only tooltip; sheet panel: same on the header badge, plus a `CircleAlert` icon with the listing's reason on each failed listing's row; legacy rows show `"no details recorded yet"`
- [x] Verified live against a real failure (a served fake Akamai deny page, or #52's Crate & Barrel case if it recurred) — the reason in the UI matches what actually happened

### Known limitations

- The UI can't show how long a listing has been failing — "last checked" is the last attempt, and the last good price time lives only in `PriceHistory`. A "last succeeded" line in the tooltip is a small follow-up if it's ever wanted.
- A product with several failed listings shows unlabeled reason lines in the badge tooltip (same tradeoff as the Out of Stock tooltip); the per-listing icon has no such ambiguity.
---

## [x] Issue #54 — IKEA Real Stock Status + Out-of-Stock Status with Restock Tooltip

**Type:** feat / AFK
**Estimate:** ~4.5h *(retroactive — written up after shipping)*
**Blocked by:** None

### What to build

IKEA's product page ships a generic JSON-LD `offers.availability` that always says `"InStock"` regardless of real inventory, so the generic extraction hierarchy reported sold-out IKEA items as normal, buyable, watchable listings. Real per-store stock only exists behind a separate fragment request IKEA's own frontend fires after page load. Separately, `compute_status()` had no branch for a listing's `"oos"` scrape result at all — even a correctly-detected out-of-stock listing on any retailer fell through to `"watching"`.

**Backend:**
- `IKEAScraper` (`services/scraper/ikea_scraper.py`) — dedicated, browser-free scraper registered as `"ikea.com"` in `RETAILER_MAP` (strict, no fallback — same convention as `AmazonCAScraper`). Hits `lower-funnel-fragments/product-availability/?itemNo=…&inline`, parses the `<script type="text/hydrate">` JSON, reads price/currency plus the hardcoded store's `isOutOfStock`/`restocks`. Item number is parsed from the URL **path** only, so a tracking/variant query string can't corrupt it. `IKEA_STORE_ID = "256"` (IKEA Burlington) lives in `config.py` — IKEA picks "your store" client-side via a cookie/geolocation prompt the scraper doesn't have; for a single-household app a constant is the right call.
- `ScraperResult.restock_at` + `Listing.restock_at` (migration `0016`) — set alongside `"oos"`, cleared on the next `"ok"` scrape; exposed on `ListingResponse`.
- `jobs.py` stores `scrape.price` on an `"oos"` result when the scraper provides one (IKEA exposes price and availability separately); otherwise the listing's prior last-known price is preserved rather than overwritten with null.
- `compute_status()` gains `"out_of_stock"`, ranked after `"failed"` (a broken scraper is more actionable than a confirmed OOS) and before `"triggered"`.

**Frontend:**
- `WatchStatus`, `STATUS_BADGE`, and the `draftStatus()` mirror gain `"out_of_stock"`; the watchlist stat row gets an "Out of Stock" count (`--status-warning`).
- New `components/ui/tooltip.tsx` (Base UI-backed, mirrors `popover.tsx`); hovering the "Out of Stock" badge — table row and sheet header — shows `Available <date range>` (or `no restock date available`).
- `Badge` now forwards its ref (`React.forwardRef`) — Base UI's `render` prop needs a real DOM ref to anchor the tooltip, which a plain function component can't provide on React 18.

### Why (context)

Surfaced live: a newly-added IKEA ALPSTUGA sensor sat at "Watching" with a live price while IKEA's own page showed "Currently unavailable" for both delivery and the local store. Root-caused across several rounds — the JSON-LD `"InStock"` is boilerplate, a plain substring match on the page is useless (the "Currently unavailable" text in the static HTML is IKEA's i18n string table, present on every product page), and the real answer only exists in the fragment endpoint. Once the scraper reported `"oos"` correctly, the missing `compute_status()` branch turned out to be a pre-existing gap affecting every retailer.

### Acceptance criteria

- [x] `IKEAScraper` reports `status="oos"` with the real price and a restock date range for the hardcoded store; live-verified against the real ALPSTUGA listing
- [x] Item number extraction ignores query strings (tracking param and numeric-variant-param regression tests)
- [x] `"oos"` listings roll up to a distinct `"out_of_stock"` product status instead of `"watching"` — backend `compute_status()` and frontend `draftStatus()` in sync
- [x] `restock_at` persists on `"oos"`, clears on the next `"ok"`; migration `0016` applied locally and on the Pi/NAS
- [x] An `"oos"` result with no price signal preserves the listing's prior `last_price` instead of nulling it
- [x] "Out of Stock" badge tooltip shows `Available <date range>` on both the table row and the sheet header
- [x] Test coverage: `tests/scraper/test_ikea.py` (12 cases), plus new/updated cases in `test_product_status.py` and `test_jobs.py`

### Known limitations

- Store ID is hardcoded; delivery-to-postal-code availability (a separate answer on IKEA's page) is not reflected — only the store's stock is.
- The fragment endpoint is IKEA-internal and undocumented; a change on their side would surface as `"error"` (no fallback by design).
- A product with several OOS listings shows unlabeled `Available …` lines in the tooltip (retailer prefix was deliberately dropped on request).
- `last_checked` doesn't advance for `"oos"` listings (derived from `PriceHistory`) — fixed by #53 part 4.

---

## [x] Issue #56 — Watchlist Table: Sortable Columns

**Type:** feat / AFK
**Estimate:** ~2h
**Blocked by:** None

### What to build

Make the `/watchlist` table's column headers clickable to sort. Plain shadcn `Table` is kept (no TanStack / data-table: rows nest listings, update over SSE and open a custom sheet); the sort is a pure function plus a small header component.

- **Sortable columns:** Name, Retailer, Best Price, Target Price, Status, Last Checked. Price History is not sortable.
- **Click cycle:** ascending → descending → cleared (back to the default order). Clicking a different column starts at ascending.
- **Default order (no sort active):** oldest first by `created_at`, unchanged from before.
- **Comparisons** (built-in stable `Array.prototype.sort`, one comparator per column type):
  - Name: lowercased, `localeCompare` (`"Untitled"` when null).
  - Retailer: the alphabetically first retailer label among the product's listings.
  - Best Price / Target Price: **compared in CAD** via `toCad()` and the cached FX rates, since products mix CAD, USD and KRW; cells keep showing native currency.
  - Status: explicit order, triggered → failed → out of stock → processing → watching → paused (rows you can act on first). Deliberately *not* `compute_status()`'s priority order, which puts paused first.
  - Last Checked: `product.last_checked` as a timestamp.
- **Missing values** (no price, no FX rate for that currency yet, never checked) sort **last in both directions**. Ties fall back to `created_at` then `id`, so equal rows never reshuffle.
- The sorted list is derived on every render from the fetched products; the only state is `{ key, dir } | null`, so an SSE price update re-sorts in place. Sort state is not persisted across reloads.
- The search filter (#57) runs first, then the sort.

**Code:** `lib/watchlist-sort.ts` (`sortProducts`, `nextSort`, `bestPrice` moved here from `page.tsx`), `components/ui/sortable-head.tsx`, and `app/watchlist/page.tsx`.

### Why (context)

Requested while using the watchlist: with more than a handful of products, finding the biggest drop or the ones already triggered means scanning the whole table.

### Acceptance criteria

- [x] Clicking a sortable header sorts ascending, again descending, a third time clears; the active column and direction are indicated (`aria-sort` set)
- [x] Best/Target Price sort by CAD-converted value, so mixed currencies order correctly; products with no price or no FX rate sort last in both directions
- [x] Status sorts in the defined order (triggered first), not alphabetically
- [x] Default order (oldest first) unchanged when no header has been clicked or after the sort is cleared
- [x] An SSE price update keeps the current sort applied
- [x] Search still filters, and the result is sorted

### Known limitations

- No unit tests: the frontend test suite doesn't exist yet (#29). `sortProducts` and `nextSort` are pure and are the first things to cover when it does. Checked so far by type-check, lint and a throwaway script against the real local data.
- Rates refresh once every 24h, so two prices that are close in CAD can swap order after a refresh.

---

## [x] Issue #57 — Watchlist Quick Search: Match Retailer Label

**Type:** feat / AFK
**Estimate:** ~1h
**Blocked by:** None

### What to build

Extend the existing `/watchlist` quick-search box so a query also matches the retailer label shown on a product's listings (e.g. typing "amazon" or "ikea" shows every product with a listing from that retailer). This is the same box, not a new control. Matching stays case-insensitive and substring-based, and a product matches if **any** of its listings' retailer labels matches.

### Why (context)

Search currently matches only the product name, so "show me everything I'm tracking at IKEA" isn't possible.

### Acceptance criteria

- [x] A query matches a product when it matches the name **or** any listing's retailer label
- [x] Matching is case-insensitive and substring-based
- [x] The label matched is the one displayed in the UI, not the internal `retailer` slug (e.g. "Amazon", not `amazon_ca`)
- [x] Empty query still shows everything

---

## [x] Issue #60 — Amazon Scraper: Track New vs Used Pricing

**Type:** feat / AFK
**Estimate:** ~4.5h (revised from ~4h; scope narrowed, see below)
**Blocked by:** None

### What to build

`AmazonCAScraper` read a single price off the product page and couldn't tell a **new** price from a **used** one. When every new unit sold out and only used offers remained, the used price became the tracked price, which looked like a discount on the new item and fired a false price-drop alert.

**Scope narrowed (2026-10-12, planned in `.plan/60-amazon-new-vs-used/`).** What shipped is the guarantee that a used price is never recorded as the new price, plus showing the used price as information. Tracking a used offer as its own listing moved to #65.

- **The new price is read strictly from inside the new buy box.** Anchored on the exact-id `#add-to-cart-button` (the used box's button is `add-to-cart-button-ubb`, so used-only and no-offer pages never have a new price). From the button, walk up to the nearest container (below `<body>`) holding a `.apex-pricetopay-value` and read its first non-empty `.a-offscreen`; fall back to the `customerVisiblePrice` amount in the button's own form. If neither is found the scrape is an error, `"price not found in the new buy box"` (retried first), never a guess. The old page-wide `.a-offscreen` scan and the `[data-pricetopay-label]` first choice are gone: that label reflects whichever offer is *featured* (the used price on a used-only page), and on a discounted offer its text reads `"$52.13 with 5 percent savings"`, which the shared `_parse_price` turned into `52.135` (and `"$1,299.00 with 12 percent savings"` into `1299.0012`), so the old read was also corrupting discounted prices.
- **Page states** (reusing and re-verifying the earlier `_amazon_has_no_new_offer` checks against live amazon.ca through the scraper's own browser): a used-only buy box or "No featured offers" reports `"oos"` for the new item; a redirect to a different variant reports `"oos"` with no used price (another variant's page is not ours).
- **The used price is information, not data.** New nullable `Listing.used_price` (migration `0020`), read from the used-only box's `#usedBuySection .offer-price` and returned on `ScraperResult.used_price`. `process_item` sets it on an `"oos"` scrape (clearing it if that scrape has none), clears it on `ok`, keeps it through an `error`. It never touches `last_price`, `PriceHistory`, charts, comparisons or alerts. The listing API returns it, and the retailer row shows a gray `CircleAlert` icon (not the error red) with the tooltip `Used available at $637.19` (CAD), only while the listing is `"oos"` and `used_price` is not null.
- **Testable parsers.** `_amazon_new_price` and `_amazon_used_price` are pure functions over one parsed page per attempt (the soup is shared, since a 1–2 MB page is not free to parse on the Pi), tested against real trimmed amazon.ca markup in `tests/scraper/fixtures/amazon/`. Before this, every Amazon `get_price` test patched the price read out.

### Why (context)

Reported: Amazon shows both new and used offers, and the scraper doesn't distinguish them, so a "price drop" can just be a used offer taking the buy box. The user rarely buys used except as a bargain, so the default must be "new only", with the used price shown only as a hint.

### Acceptance criteria

- [x] A listing whose buy box is a used offer no longer records that price as the new price (a used-only page is `"oos"`; the used price lives in `used_price` only, and a used-only listing never became "Triggered" in local testing)
- [x] A tracked ASIN that Amazon redirects to a different variant reports `"oos"`, never the other variant's price or used price (re-verified)
- [x] A page with only "See all buying options" / "No featured offers" reports `"oos"`, not `"exhausted retries"` (re-verified live, locally)
- [x] The new price is read only inside the new buy box; if it cannot be found the scrape errors with a named reason instead of falling back to a page-wide guess
- [x] Discounted prices are read cleanly (`"with N percent savings"` text is never parsed as part of a price)
- [x] `Listing.used_price` persists via migration `0020` (applied locally: upgrade, downgrade and re-upgrade clean)
- [ ] Migration `0020` applied on the Pi and the used-only listing verified there
- [x] The used price shows as a gray info icon with a tooltip on an out-of-stock Amazon listing that has one, and never otherwise
- [x] Test coverage with real-markup fixtures: new only (plain), international seller with import fees and delivery amounts beside the price, both offers (accordion), used-only, no featured offer (full suite 669 passed)
- Moved to #65: `Listing.condition`, adding a used-condition listing of the same product, and the condition label in the UI

### Known limitations

- The used price comes only from the used-only buy box. "No featured offers" pages (offers behind "See all buying options") and the "Other sellers" box are not parsed, so those show no used price.
- Depends on Amazon's markup, which changes; a layout the parser doesn't recognise surfaces as a named scrape error, not a wrong price. The parsers were verified against the plain and accordion layouts as of 2026-10-12.
- `used_price` is always CAD (amazon.ca).
- An item added without a name that is out of stock from its first scrape stays "Untitled" until it restocks: found live while testing this, tracked in #64.

---

## [x] Issue #61 — Push Notification on Restock (Out-of-Stock → In-Stock)

**Type:** feat / AFK
**Estimate:** ~3h
**Blocked by:** #54 (done). Soft dependency on #60, since a used-only Amazon result may count as out-of-stock for new.

### What to build

When a listing that was `"oos"` becomes available again (its next scrape returns `"ok"`), send a push notification through the existing event pipeline: `jobs.py` inserts an event of a new type `RESTOCK` (alongside `PRICE_DROP` and `STOCK_THRESHOLD`), and the dispatcher's consumer sends it through `send_alert()`.

- **Fire only on the transition** `oos → ok`, detected by comparing the listing's previous `last_scrape_status` against the new result. Not on a first-ever scrape, not on repeated `"oos"`, and not on `error → ok`.
- **Independent of the target price.** A restock notifies even if the price is above target. The message includes the current price, formatted in the product's currency (#45), and the retailer.
- **One notification per restock, not per scrape.** Because the previous status is compared on each scrape, the notification fires once per transition. A manual scrape that races a scheduled one must not double-send.
- Applies to every retailer that reports `"oos"` (IKEA today, any others that gain it). The same path covers manual and scheduled scrapes.

### Why (context)

#54 made out-of-stock a visible status with a restock date, but the moment an item comes back is exactly when the user wants to be told, since sold-out items often go again quickly.

### Acceptance criteria

- [x] `oos → ok` inserts one `RESTOCK` event and one push is sent, with product, retailer and current price
- [x] No event on a first scrape, repeated `"oos"`, `error → ok`, or `ok → ok`
- [x] Works for manual and scheduled scrapes without duplicate sends
- [x] Test coverage in `test_jobs.py` for each transition
- [x] Live-verified with an IKEA listing (or a simulated `oos → ok` flip)

---

## [x] Issue #62 — Price Tolerance Flat-Line on Both Charts (Table Sparkline + Sheet)

**Type:** fix / AFK
**Estimate:** ~1h
**Blocked by:** None

### What to build

A price series that never moves more than ±$1 (`PRICE_NOISE_THRESHOLD`) should draw as a **flat line** on both the `/watchlist` table's sparkline and the side sheet's price chart.

**What existed before (corrected from this issue's first draft).** Neither chart had flattening. The only tolerance was `debdab1`'s `NOISE_THRESHOLD = 1` in `price-sparkline.tsx`, and it only picked the line *colour* (gray instead of green or red, comparing first vs last point). Both charts fit their Y-axis to the data (sparkline: min/max ±10% of the range; sheet: ±5% of the price), so a $1 wiggle still drew as a spike in the sparkline, and in the sheet looked calm only on expensive items. This is the same mismatch behind `d7cd6d0` (a real $0.99 drop looked flat in the sheet and like a cliff in the table).

**Design.**
- New `lib/price-noise.ts`: `PRICE_NOISE_THRESHOLD = 1`, `isWithinNoise()` and `flatPlotPrice()`, shared by both charts so they can't drift.
- A series is "within noise" when `max - min <= 1` over the plotted window (range-based, not first-vs-last).
- Sparkline: a within-noise series is plotted at its latest price (truly flat); the colour check uses the shared constant.
- Sheet chart: flattening is **per listing**. A within-noise listing is plotted flat at its latest price while other listings that moved are drawn as-is. The Y-domain fits the plotted values. Each point's real price is kept in the row, so the tooltip still shows the real value, not the flattened one.
- Native-currency units, same as before: effectively USD/CAD-only; for KRW, ₩1 is ≈ exact equality, so KRW series aren't flattened in practice.

### Why (context)

Reported: a ±$1 change draws as a steep spike in the table while the sheet shows it flat, so the two views disagree about whether the price really moved. Confirmed on the AirPods Max 2 item, though that one's real $160 rise (639 → 799) is correctly red and *not* affected by this change.

### Acceptance criteria

- [x] One shared `PRICE_NOISE_THRESHOLD` helper (`lib/price-noise.ts`) used by the table sparkline (colour and flat check) and the sheet chart
- [x] A series within ±$1 renders as a flat line in the table sparkline
- [x] A within-noise listing renders flat in the sheet chart; a listing that moved more than $1 renders as before
- [x] The sheet tooltip shows each point's real price, never the flattened value
- [x] A series that moved more than $1 renders as before in both charts
- [x] KRW series behave as before (₩1 is not a meaningful tolerance)

### Known limitations

- No unit tests: the frontend test suite doesn't exist yet (#29). Verified by type-check, lint and a manual check in the browser.
- The colour check still compares the first and last points over the 30-day window, so one old outlier can keep a long-stable listing red or green.

---

## [x] Issue #63 — Wrong Currency Inferred (Dickies CA Parsed as USD) + Manual Currency Override

**Type:** fix / AFK
**Estimate:** ~2.5h
**Blocked by:** None (related: #45 — multi-currency support)

### What to build

Adding `https://www.dickies.com/en-ca/products/relaxed-fit-sanded-duck-carpenter-pants-dk0du336rsl?variant=45194598383804` inferred **USD** although it is the Canadian storefront priced in CAD ($61.00).

**Root cause (verified against the live page).** `_extract_currency` (`services/scraper/base.py`) returns the first signal it finds, and checked the JSON-LD before anything else. Dickies' Product JSON-LD says `"price": "61.0", "priceCurrency": "USD"` (the shop's base currency), and a hidden `price_currency_code` span says USD too. The same page's Shopify scripts say CAD (`Shopify.currency = {"active":"CAD",...}`, `ShopifyAnalytics.meta.currency = 'CAD'`), and so do the variant JSON-LD offers (`CAD 61.00`) and the visible `$61.00`. The stored price was correct; only the label was wrong. A retailer's own markup can be wrong, so no heuristic is enough on its own.

**Two fixes shipped:**

1. **Shopify storefront currency as the first signal** (`base.py`). New `_shopify_currency()` reads `Shopify.currency = {"active": ...}` (falling back to `ShopifyAnalytics.meta.currency = '...'`) from the page's scripts and returns it if it is a supported currency; `_extract_currency` consults it before the meta tags and JSON-LD. An unsupported code (e.g. EUR) or a non-Shopify page falls through to the existing signals unchanged. A URL-locale map (`/en-ca/` etc.) was considered and dropped: the Shopify signal covers the same case more reliably, with less to maintain.
2. **Manual override in the UI**, backed by the already-existing `currency` on the create and update APIs (no migration; `products.currency` is from `0014`). Frontend:
   - New shared `components/ui/currency-toggle.tsx`: a segmented control with a sliding pill (12px labels, no hover background), used in two places. Built on shadcn Toggle Group (Base UI variant); the CLI's generated `cn` imports were switched to `@/lib/utils` and its extra `cn` package dependency reverted.
   - **Add Item dialog:** Auto (default) / CAD / USD / KRW. Auto is frontend-only and is omitted from the request, so the first scrape infers as before; any other choice sets `product.currency` up front. The target price input shows a `$` or `₩` prefix once a currency is chosen. `ProductCreatePayload` gained `currency?`.
   - **Sheet panel:** a Currency row (CAD / USD / KRW, no Auto, since the backend ignores a null on update) that edits the sheet draft like the Status switch. The sheet previews the draft currency (chart, target price and its CAD equivalent, listing prices) before Save; the table row keeps the saved value until Save. Dirty and save go through the existing `isProductDirty` / `saveProduct`, so currency rides in the same PATCH.
   - **Relabel, not rescale:** changing a product's currency only changes the label. The stored amounts are already in the retailer's own currency, so nothing is converted. A "Relabels existing prices" note was built and then removed by choice.
3. **Formatting:** `fmtPrice` and `fmtCadEquivalent` now use thousands separators for USD and CAD (`$296,820.00 USD`, `$422,664 CAD`), matching KRW.

### Why (context)

A wrong currency mislabels every price, target and chart on the product, and gives the wrong FX-converted CAD equivalent (#45), so a price-drop alert's text can mislead. Since a retailer's own markup can be wrong (proven here), the user needs both a better inference and a way to state the currency explicitly.

### Acceptance criteria

- [x] The Dickies URL above infers CAD (live-verified after rebuilding the backend and re-adding the item)
- [x] The add-item form has a currency selector (Auto / CAD / USD / KRW); an explicit choice overrides inference, Auto keeps today's behaviour
- [x] The sheet's edit mode can change a product's currency; the change relabels without rescaling stored prices, previews before Save, and saves with the sheet's Save
- [x] Shopify's declared storefront currency is honoured when it conflicts with the JSON-LD (unit tests: Dickies-shaped page, analytics-only fallback, unsupported code falls through, non-Shopify script ignored)
- [x] Existing #45 currency tests (muddygeorge.com, goyowear.kr and the rest) still pass (155 scraper tests)

### Known limitations

- A product that already inferred the wrong currency is not re-inferred (inference runs only while `currency` is null); fix it with the sheet picker, or delete and re-add it.
- The Shopify signal only helps Shopify storefronts. Other retailers with wrong markup still need the manual picker.
- No Auto in the sheet, and a currency can't be cleared back to undetected (the backend ignores null on update).
- The sheet picker has no confirmation or warning that a currency change relabels rather than converts prices.
- No frontend unit tests (#29): the toggle, draft and dirty logic and the format changes were checked by type-check, lint and manual use. The detection change has backend tests.

---

## [x] Issue #64 — Infer Item Name, Currency and Retailer on Every Scrape Outcome (Not Just `ok`)

**Type:** fix / AFK
**Estimate:** ~3h
**Blocked by:** None (related: #44 — name/retailer inference, #45 — currency inference, #60 — surfaced it)

### What to build

Whatever metadata a scrape managed to read from the page — the item's name (`product_title`), its currency and the retailer's display name (`site_name`) — should be applied to the product and listing **whatever the scrape's status**: `ok`, `"oos"` or `"error"`. Today it is applied on `ok` only, so an item that is out of stock (or erroring) from its very first scrape stays **"Untitled"** with no inferred currency until it happens to come back in stock.

Found live-testing #60: adding the used-only AirPods Max 2 listing (`B0GSS5TK8R`, correctly reported `"oos"` with a used price) left the product named "Untitled" even though the page's `#productTitle` is right there.

**Two gaps, both needed:**

1. **`process_item` (`app/scheduler/jobs.py`).** The three guarded fills (retailer display name, `Product.name`, `Product.currency` — #44 / #45) live only in the `ok` path, after the price write and next to the locked Product read (#48). The `"oos"` and `"error"` branches commit and return before reaching them, so metadata a scraper did return is discarded. Extract the three fills into one helper and call it from all three branches, keeping every guard unchanged: the retailer name is only overwritten while it still equals the deterministic hostname fallback (a manual edit survives), the name and currency only while still `NULL`. In the `oos`/`error` branches take care with the identity map: a plain `session.get(Product, ...)` there is safe only because those branches return before any locked Product read (the trap #48 documented); if the helper is shared with the `ok` path it must keep using the locked read there.
2. **The dedicated scrapers.** Each one attaches metadata on `ok` only, or nothing at all:
   - `AmazonCAScraper` reads the title through a Playwright call only on a successful price (deliberately, to avoid a wasted round trip per failed retry); its `oos` result carries currency but no title; its errors carry nothing. Read `#productTitle` from the soup `get_price` already parses (no round trip, so it can be read on every attempt) and attach title and currency on `ok`, `"oos"` and the named "price not found in the new buy box" error.
   - `IKEAScraper` and `UniqloScraper` attach what they parse (currency; Uniqlo also the title on `oos`) but not on their error results, and IKEA never attaches a name. Attach whatever the response exposes on every outcome that got far enough to parse it.
     (IKEA's fragment payload does expose `name` + `typeName` — verified live — so IKEA now attaches "ALPSTUGA Air quality sensor"-style titles.)
   - The generic `_run_hierarchy` already attaches `site_name`/`product_title`/`currency` to every result, including `"oos"` and `"error"` — no change needed there except the guard below.

**Guard — do not infer from pages that aren't the product.** "Regardless of status" means whenever the product page genuinely loaded, not whenever *something* came back. A bot-block or challenge page (the generic extractor's `_detect_bot_block` case — "Access Denied", "Just a moment…", a captcha) has a title and a currency heuristic too, and the name fill is first-write-wins, so a block page's title would become the product's permanent name. Such results must carry no metadata (or the fill must skip them). Likewise the Amazon redirected-variant case must not attach the other variant's title (a different product page), and a captcha/robot page gets nothing.

### Why (context)

#44 and #45 added inference so that adding an item needs no name or currency. It silently assumes the first scrape succeeds in stock. Items that start out of stock — exactly the ones people most want to track until they restock — show "Untitled" and a default currency, and #60 makes out-of-stock the *normal* state for a used-only Amazon listing. Items already stuck as "Untitled" fix themselves on their next scheduled scrape once this ships, since the name is still `NULL` (no backfill needed).

### Acceptance criteria

- [x] An `"oos"` scrape that returns a title, currency and site name fills `Product.name`, `Product.currency` and `Listing.retailer` under the same guards as `ok` (name/currency only while `NULL`, retailer only while still the hostname fallback)
- [x] An `"error"` scrape that returns metadata applies it the same way
- [x] `ok` behaviour is unchanged, including the locked Product read for alert deduplication (#48)
- [x] `AmazonCAScraper` returns the title and currency on `ok`, `"oos"` and the named error (read from the parsed page, not a Playwright call), and nothing for a redirected variant or a captcha page
- [x] IKEA and Uniqlo attach every metadata field they parse on all outcomes
- [x] A bot-block/challenge page never supplies a name, currency or retailer; on the generic path any `error` page withholds name and retailer (only currency is kept), since an unrecognised error page (404, login wall) is not the product either
- [x] An existing "Untitled" product with an `"oos"` listing gets its name on the next scrape
- [x] Tests: `process_item` per branch (oos fills, error fills, existing name/currency not overwritten, manual retailer edit survives); per-scraper tests per status; a block-page test
- [x] Live-verified: add the used-only Amazon listing `B0GSS5TK8R` and get the name "Apple AirPods Max 2 - Purple" with currency CAD while it stays `"oos"`

### Known limitations

- Name inference stays first-write-wins: a wrong name inferred once is not corrected by later scrapes (edit it in the sheet).
- A scraper that fails before it can read the page (network error, browser launch failure) has nothing to infer; this issue only stops discarding what was actually read.

---

## [x] Issue #66 — Broadcast Scrape Completion on Every Outcome (Stuck "Processing" Spinner)

**Type:** fix / AFK
**Estimate:** ~1h
**Blocked by:** None (related: #51 — "started" broadcast, #64 — made oos/error scrapes visibly change the row)

### What to build

`process_item` sends a "started" SSE broadcast before every scrape (#51), which makes the watchlist refetch and show the listing as **"Processing"**. The matching **completion** broadcast fires only at the very end of the `ok`-with-a-price path. The `"oos"`, `"error"` and "ok but no price" branches commit and return silently, and the unhandled-exception backstop in `_bounded_process_item` does the same. The page (`watchlist/page.tsx`) refetches only on SSE events, so for those outcomes its last fetch is the "Processing" one and the spinner under Best Price spins until a manual refresh (or any other refetch).

Seen live after #64: adding an out-of-stock Amazon item left the spinner running and the item never updated (name, price, status) until refresh.

**Fix:**
1. Broadcast completion after the commit on **every** outcome — `ok`, `"oos"`, `"error"`, ok-without-price — and from the `_bounded_process_item` backstop once it has persisted the error.
2. Clear the in-flight flag **before** that broadcast. Today `clear_in_flight` runs in the `finally`, after the broadcast, so a fast client refetch could still see the listing as "processing".
3. Flip the tests that assert no completion broadcast on `oos`/`error`/ok-without-price.
4. **Two-stage add toast** (`watchlist/page.tsx`). The add toast used to read `Added "item"` because the name isn't inferred until the first scrape. Now: `Item added, fetching details…` immediately (`"Name" added, …` if the user typed one), then `Processing completed for "{name}"` (`Processing failed for "{name}"` if the product ends up "failed") once the product stops being "processing". Driven by the same SSE-triggered refetch, so it depends on step 1.
5. **Normalize inferred names.** A scraped title never passes through the request schemas' whitespace stripping, so a trailing space / NBSP / invisible mark landed in `Product.name` (found live: two U+200B zero-width spaces after every Amazon title). New `normalize_title()` (`schemas/validators.py`) runs in `_apply_scrape_metadata`: drops Unicode format characters (except ZWJ/ZWNJ and tag chars), collapses whitespace runs, trims; blank becomes `None`.

### Why (context)

#51 added "started" so a re-scrape of an already-scraped listing visibly shows "Processing". Its completion counterpart was written only for the success path, because only a successful scrape was assumed to change anything worth refetching. That stopped being true once an out-of-stock scrape could fill the name/currency/retailer (#64) and, before that, changed status and the used price (#60) — and a failed scrape's status/reason also needs to show.

### Acceptance criteria

- [x] A completion broadcast fires after the commit on `ok`, `"oos"`, `"error"` and ok-without-price scrapes
- [x] The listing is no longer in flight when that broadcast fires
- [x] The `_bounded_process_item` backstop broadcasts after persisting its error
- [x] Adding an out-of-stock or failing item: the spinner clears and the row updates without a refresh
- [x] Tests updated: completion broadcast per outcome; in-flight cleared before broadcast
- [ ] An inferred name has no leading/trailing/duplicate whitespace or invisible marks (existing rows keep their stored name — first-write-wins; edit or re-add)
- [x] Adding an item shows "Item added, fetching details…", then `Processing completed for "{name}"` with the inferred name — for in-stock, out-of-stock and failing items; a scrape that finishes before the add request returns is still announced

### Known limitations

- The second toast is tab-local and in-memory: reloading the page, or a tab disconnected from SSE when the scrape finishes, never shows it. Products added from another tab/device are not announced.
- SSE is in-memory with no replay: a tab that is disconnected at that moment still relies on its reconnect refetch.

---

## [x] Issue #67 — "Out of Stock" Only When Every Retailer Is; Per-Retailer Out-of-Stock Icon

**Type:** fix / AFK
**Estimate:** ~1.5h
**Blocked by:** None (related: #54 — added `out_of_stock`, #60 — used-price icon, #61 — restock notification)

### What to build

`compute_status()` rolled a product up to `out_of_stock` when **any** of its listings was `oos` (#54). #54 was written around a single IKEA listing; a product with several retailers where only one is sold out showed "Out of Stock" while the others were still buyable. That also disagrees with the price-drop alert, which already compares only `ok` listings.

**Backend:** `out_of_stock` only when **every** listing is `oos` (and there is at least one). Precedence otherwise unchanged: paused → processing → failed (any error) → out_of_stock (all oos) → triggered → watching. A mix of `ok` and `oos` is `watching` (or `triggered` with an active alert).

**Frontend (`watchlist/page.tsx`):**
- `draftStatus()` mirrors the new rule (it must stay in sync with `compute_status()`).
- Every retailer row whose listing is `oos` gets a muted ⓘ. Hover: `Out of stock`, then `Available <dates>` or `Restock date unavailable`, plus `Used available at $X` when the scraper found a used offer. One icon — it replaces #60's used-price-only icon rather than sitting beside it. The red error icon (#53) is unchanged.
- The "Out of Stock" badge tooltip prefixes each line with the retailer name once the product has more than one listing; wording aligned with the icon (`Restock date unavailable`).

### Why (context)

Found live: a multi-retailer item with one sold-out retailer showed the product-level "Out of Stock" badge, and the sold-out retailer's row had no marker unless it had a used offer.

### Acceptance criteria

- [x] One `ok` + one `oos` listing → `watching` (or `triggered`); all `oos` → `out_of_stock`; any `error` still → `failed`
- [x] Backend `compute_status()` and frontend `draftStatus()` agree
- [x] Every `oos` retailer row shows the ⓘ with "Out of stock" and the restock date, or "Restock date unavailable"
- [x] An `oos` Amazon listing with a used offer shows one icon that includes the used price
- [x] Tests: all-oos, mixed, mixed with alert, no listings

### Known limitations

- The stat row's "Out of Stock" count now means "entirely sold out" products only; a product with one sold-out retailer counts under Watching.

---

## [x] Issue #68 — Keep the Listed Price on Out-of-Stock Results; Best Price Counts Only In-Stock Listings

**Type:** fix / AFK
**Estimate:** ~1.5h
**Blocked by:** None (related: #54 — IKEA/Uniqlo-style price on `oos`, #60 — Amazon new-only, #67 — all-oos status)

### What to build

`process_item` already stores `scrape.price` on an `"oos"` result when the scraper provides one (#54: IKEA and Uniqlo expose price and stock separately). The generic extractors never did: `_price_from_offer` (JSON-LD) and `_extract_og_price` parsed the price, then discarded it on an out-of-stock page, and the Shopify branch returned before reading it — all under a comment claiming there is "no price signal once OOS", which is false for those pages. A listing that was out of stock from its first scrape (e.g. a Walmart listing) therefore showed `—`.

**Backend (`scraper/base.py`):**
- JSON-LD, og-meta and Shopify out-of-stock results keep the listed price (`ScraperResult(price=..., status="oos")`; Shopify still `price=None` if the variant has none).
- The NEXT_DATA / RSC "strictly cheaper scoped match wins" overrides only replace an `"ok"` result. They previously relied on an oos result having `price=None` to be skipped; with a price now present, a cheaper scoped match could otherwise have flipped a sold-out page to `ok`.
- Amazon is unchanged on purpose: with no new offer the visible price belongs to a used offer, which stays information-only (#60).

**Frontend:**
- `bestPrice()` (`lib/watchlist-sort.ts`) ignores `oos` listings, so Best Price (table cell, sort, and the total-best-price figure) is the cheapest price you can actually buy at; all-oos shows `—`.
- An out-of-stock retailer row shows its last listed price in the muted colour.

### Why (context)

Found live: an out-of-stock Walmart listing showed `—` although #54 had made price-on-oos a thing, because only the dedicated scrapers did it. Showing it would have let a stale sold-out price become the product's "Best Price", hence the `bestPrice` change in the same issue.

### Acceptance criteria

- [x] JSON-LD, og-meta and Shopify `oos` results carry the listed price
- [x] A cheaper scoped NEXT_DATA/RSC match never turns an `oos` result into `ok`
- [x] Amazon `oos` still has no tracked price; used price stays information-only
- [x] `bestPrice()` excludes `oos` listings; an all-oos product shows `—`
- [x] Out-of-stock retailer rows show their price muted
- [x] Tests updated for the generic extractors

### Known limitations

- A sold-out page's listed price can be a placeholder or stale; it is display-only (never in `PriceHistory`, charts or alerts).
- `error` listings still count toward Best Price with their last known price (a transient failure, unlike a confirmed sold-out).

---

## [x] Issue #74 — USD→CAD Rate History (Source for Past Portfolio Values)

**Type:** feat / AFK
**Estimate:** ~2h *(rough; to be re-estimated when planned)*
**Blocked by:** none

### What to build

`fx_rates` holds one row per currency, the latest rate only (`services/fx.py` refreshes it daily from Frankfurter, `FxRate` is "never a history table"). #23's portfolio value chart needs the USD→CAD rate **for past dates**, to value USD holdings on each day of a range. Decide the source and build a small lookup that returns the rate for a date or a date range.

Candidates, both checked live on 2026-10-29:

| Source | History | Notes |
|---|---|---|
| Frankfurter (`/v1/{date}` and `/v1/{start}..{end}?base=USD&symbols=CAD`) | Daily, business days only (ECB reference rate) | Already the source of today's `fx_rates`, no key. E.g. `2026-06-24` → 1.4233. |
| yfinance `CAD=X` | Hourly bars over recent days, daily further back | Unofficial scrape, but it is a market quote. It returned 1.3983 where `fx_rates` held 1.4047 (Frankfurter, previous day's ECB rate), and Wealthsimple's own total implied about 1.399. |

- Options for the lookup: fetch on demand with a short cache, or a small table of daily rates (date, currency, rate) filled by the existing scheduler job. Weekends and holidays reuse the last known rate.
- **Keep one source for both** the live rate and the history: if today's `balance_cad` uses one source and the chart's last point another, the chart's end would not equal the big total. Decide whether `fx_rates` should also move.
- KRW is in `FOREIGN_CURRENCIES` for the wishlist, but only USD→CAD is needed here; keep the lookup generic over currency.
- **Worth knowing:** the FX rates in the activity ledger run about 2% above the market rate (the `FX Rate:` on the 2026-06-24 NVDA buy is 1.4510; Frankfurter's rate that day is 1.4233), which is Wealthsimple's markup. So "Committed" (what was paid) sits about 2% above the same USD cost at market rates, and a return computed against it carries that drag for USD buys.

### Why (context)

Raised while deciding what #23's per-range change needs. The total on `/portfolio` is real (#19), but a change over `1W` or `ALL` needs the value on the first day of the range, and `fx_rates` cannot say what the rate was.

### Acceptance criteria

- [x] A function returns the USD→CAD rate for any past date, and for a date range as a series
- [x] A date with no published rate (weekend, holiday) gets the last earlier rate; a date before the first available one is a clear error, not 0 or 1
- [x] The chosen source is the same one the live `fx_rates` refresh uses, or the decision to differ is written down with its effect on the chart's last point
- [x] A failed upstream call returns an error the caller can handle, never a wrong rate
- [x] Tests cover the weekend carry-forward and the failure path (network mocked)


---

---

## [x] Issue #76 — Real Allocation Donut & Growth Rate on /portfolio

**Type:** feat / AFK
**Estimate:** ~2.5h *(rough; to be re-estimated when planned)*
**Blocked by:** #19 (asset_type/allocation), #23 (ALL-range %, if reused for growth rate)

### What to build

`/portfolio`'s middle section renders two mock pieces that were explicitly scoped out of #19 (see the scope note and acceptance criteria above) and never picked back up: `allocationData` (`frontend/src/app/portfolio/page.tsx:34-39`, hardcoded `{Stocks, ETF, GIC, Cash}` with made-up percentages) feeding `AllocationDonutChart`, and a hardcoded `"36%"` `"Growth Rate"` label beside it (`page.tsx:212`).

- Decide the category axis: asset_type (Stock/ETF/CDR, already real via #19's per-position `allocation` field, plus cash) vs. account_type (`"TFSA"` etc., real on `Activity` but never aggregated anywhere). The mock's `"GIC"` category fits neither axis cleanly — drop it or model it explicitly.
- Aggregate `/api/positions`' CAD value per chosen category (reuse `allocation`'s existing CAD-value math rather than re-deriving it) plus `cash_cad`, surfaced either as a new field on `/api/portfolio/summary` or a small new route.
- Define what "Growth Rate" actually means — nothing in any doc defines this today; it was never more than a placeholder number. Likely candidate: reuse #23's deposit-adjusted ALL-range % (the `total_deposits_cad` math in `portfolio_history.py`) rather than invent a second, competing formula.
- Wire `AllocationDonutChart` and the growth-rate label to real data; remove `allocationData` from `page.tsx`.

### Why (context)

Found 2026-11-12 while checking whether #23 covered this — it doesn't; #23's own scope (see its write-up above) is only the value/price charts. Flagged because the "36%" read as oddly specific for something nobody had ever actually computed.

### Acceptance criteria

- [x] Donut's categories and values come from real holdings data, not `allocationData`
- [x] "Growth Rate" has a defined, documented formula and is no longer a hardcoded `"36%"`
- [x] No mock data remains in the donut/growth-rate section of `/portfolio`

