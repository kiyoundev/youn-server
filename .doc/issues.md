# youn-server — Issue Backlog

Generated from: `.doc/PRD.md`, `.doc/architecture.md`, `.doc/database.md`, `.doc/api.md`, `.doc/scraping.md`, `.doc/notifications.md`, `.doc/security.md`

All issues are AFK unless marked HITL (requires manual action or external decision outside the codebase).

---

## System Flow

```
APScheduler (price poll every 6h)
    └── scrape WatchItem URLs → write PriceHistory → detect price drop
            └── INSERT events { type: "PRICE_DROP", status: "pending" }

FinnhubClient WebSocket (persistent connection, started on lifespan)
    └── price tick received → check active StockAlert thresholds
            └── threshold crossed → INSERT events { type: "STOCK_THRESHOLD", status: "pending" }

Single dispatcher (asyncio.Queue listener, started in lifespan)
    ├── PRICE_DROP → send_alert() → mark processed
    └── STOCK_THRESHOLD → send_alert() → if run_analysis=true
                            → create AnalysisResult { status: "pending" }
                            → (Issue #9) spawn TradingAgents subprocess
                                       → store result → follow-up push
```

---

## Issues by Feature Area

Quick-jump index, grouped by what part of the app each issue touches — not the same axis as the Group 0–9 sections further down (those reflect *build dependency order*; this reflects *feature domain*, for scanning "what's left on the watchlist" etc. without reading the whole backlog in build order). Search this file for `Issue #N` to jump to a write-up.

**Watchlist / Price Scraping**
✅ #3, ✅ #24, 🔀 #10.1 (→#36), ✅ #10.2 (testing skipped), 🔀 #10.3 (→#36), ✅ #36, ✅ #39, ✅ #15,  ✅ #40, ✅ #41, ✅ #44, ✅ #45, ✅ #47, ✅ #48, ✅ #50, ✅ #51, ⬜ #52, ✅ #53, ✅ #54, ⬜ #56, ✅ #57, ⬜ #58, ⬜ #59, ✅ #60, ⬜ #61, ⬜ #62, ✅ #63, ⬜ #64, ⬜ #65

**Stocks / Portfolio**
✅ #4, ✅ #10.4, ⬜ #10.6, ⬜ #11, ⬜ #19, ✅ #23, ⬜ #30, ✅ #31, ⬜ #35, ⬜ #37, ⬜ #38, ⬜ #46, ⬜ #76, ⬜ #77

**TradingAgents / AI Chat**
✅ #9, ✅ #17, ⬜ #42, ✅ #25, ⬜ #26, ⬜ #27, ⬜ #28, ⬜ #49

**Wealthsimple Import**
✅ #32, ✅ #33

**Infra / Deploy / Ops**
✅ #1.5, ✅ #13, ✅ #13.1, ✅ #13.2, ✅ #16, ⬜ #20, ⬜ #21, ✅ #21.5, ✅ #34, ✅ #43

**Core Backend Foundation** (shared plumbing + cross-cutting frontend shell, not owned by one domain)
✅ #1, ✅ #2, ✅ #5, ✅ #6, ✅ #7, ⬜ #18, ✅ #8, ✅ #10.5, ⬜ #22, ⬜ #14, ⬜ #29, ⬜ #55 (optional)

---

## Progress Tracker

| Status | ID | Description | Type | Est. | Blocked by |
|---|---:|---|---|---|---|
| ✅ Done | #1 | Project Scaffolding + Docker Compose | feat / AFK | ~3h | None |
| ✅ Done | #1.5 | Synology NAS — PostgreSQL Setup (native DSM package) | ops / HITL | ~1h | None |
| ✅ Done | #2 | Database Models + Alembic Migrations | feat / AFK | ~2h | #1, #1.5 |
| ✅ Done | #3 | Scraping Layer | feat / AFK | ~6h | #1, #2 |
| ✅ Done | #4 | Stock Price Service (Finnhub WebSocket + REST) | feat / AFK | ~3h | #1, #2 |
| ✅ Done | #5 | Notification Service (Pushover + Email) | feat / AFK | ~2h | #1, #2 |
| ✅ Done | #6 | APScheduler Jobs + Event Queue Writes | feat / AFK | ~3h | #2, #3, #4 |
| ✅ Done | #7 | Event Consumers (Notify + Analysis stub) | feat / AFK | ~3h | #5, #6 |
| ✅ Done | #8 | FastAPI Routes + Auth | feat / AFK | ~4h | #2, #3, #4, #5, #7 |
| ✅ Done | #9 | TradingAgents Integration | feat / AFK | ~5h | #7, #8 |
| ✅ Done | #24 | Wishlist Product/Listing Model (Multi-Retailer Grouping) | feat / AFK | ~6h | #8 |
| ✅ Done | #10.1 | ~~Wishlist Page (Read-Only)~~ | feat / AFK | ~2h | #8, #24 |
| ✅ Partially Done (Testing Skipped) | #10.2 | Wishlist Mutations (Add/Edit/Pause/Delete) | feat / AFK | ~2h | #36 |
| ✅ Done | #10.3 | ~~Price History Chart~~ | feat / AFK | ~1.5h | #10.1 |
| ✅ Done | #10.4 | Stock Alert Alarm (Market Detail Sheet) | feat / AFK | ~2h | #36 |
| ✅ Done | #10.5 | Navigation | feat / AFK | ~0.5h | #10.1, #10.4 |
| ⬜ Open | #10.6 | Ticker Watchlist (Star, Persisted) | feat / AFK | ~2h | #10.4 |
| ⬜ Open | #11 | Analysis Results UI | feat / AFK | ~3h | #9, #10.1–#10.5 |
| ~~❌ Removed~~ | ~~#12~~ | ~~iOS SwiftUI Token Registration App~~ | ~~feat / HITL~~ | ~~#8~~ | ~~Replaced by Pushover~~ |
| ✅ Done | #13 | Pi Deployment + Tailscale | ops / HITL | ~3h | #8, #10.1–#10.5 |
| ✅ Done | #13.1 | Tailscale Subnet Routing (NAS Postgres Reachability) | ops / HITL | ~0.75h | None |
| ⬜ Open | #14 | Integration Tests | test / AFK | ~4h | #3, #4, #5, #7, #8 |
| ✅ Done | #15 | Headless Chromium Bot Detection on Pi | ops / AFK | ~2h | #3, #13 |
| ✅ Done | #16 | Tailscale MagicDNS (Human-Readable Hostnames) | ops / HITL | ~0.5h | #13 |
| ✅ Done | #17 | TradingAgents Progress Heartbeat + Idle Timeout | feat / AFK | ~2h | #9 |
| ⬜ Open | #18 | DB Connection Resilience (pool_pre_ping + Pending-Event Rescan) | feat / AFK | ~1.5h | #6, #7 |
| ⬜ Open | #19 | Portfolio Holdings: Derived Positions, Prices & Summary | feat / AFK | ~4h | #33 |
| ⬜ Open | #20 | youn-server Self-Update (Version Check + Auto-Apply) | feat / AFK | ~3h | #8, #13 |
| ⬜ Open | #21 | System/Infra Status API (Docker, Pi Resources, Services, Schedules) | feat / AFK | ~3h | #8, #20 |
| ✅ Done | #21.5 | Synology Storage Status API | feat / AFK | ~1h | #1.5 |
| ⬜ Open | #22 | Overview Dashboard (`/`, Bentobox Summary) | feat / AFK | ~4h | #10.1–#10.5, #11, #19, #20, #21 |
| ✅ Done | #23 | Portfolio Value & Stock Price History Charts | feat / AFK | ~3h (re-estimate pending) | #19 |
| ✅ Done | #25 | Claude OAuth Auth Working in Docker | feat / AFK | ~1h | None |
| ⬜ Open | #26 | Per-Report Chat Backend (Non-Streaming) | feat / AFK | ~4h | #8, #25 |
| ⬜ Open | #27 | Streaming Chat Responses | feat / AFK | ~1.5h | #26 |
| ⬜ Open | #28 | Chat UI | feat / AFK | ~3h | #27, #11 |
| ⬜ Open | #29 | Frontend Test Suite (Vitest Setup + Watchlist Components + Proxy Route) | test / AFK | ~3h | None |
| ⬜ Open | #30 | Trending/Popular Assets (Portfolio) | feat / AFK | ~4h | #19 |
| ✅ Done | #31 | Ticker Detail Page (Market Details Navigation) | feat / AFK | ~5h | #19, #23, #30 |
| ✅ Done | #32 | Wealthsimple CSV Upload Trigger (Frontend Stub) | feat / AFK | ~1h | None |
| ✅ Done | #33 | Wealthsimple Activity Import (Parse, Persist & Derive Positions) | feat / AFK | ~8h | #32 |
| ✅ Done | #34 | DNS-Based Ad Blocking (Pi-hole) | ops / HITL | ~1h | None |
| ✅ Done | #36 | Wishlist Page (Real Data + Live Price History via SSE) | feat / AFK | ~6h | #8, #24 |
| ⬜ Open | #37 | Stocks/Portfolio Page — Live Updates via SSE (Finnhub Tick Broadcast) | feat / AFK | ~4h | #36, #10.4 |
| ⬜ Open | #38 | Earnings Calendar (Portfolio Page + Ticker Detail Page) | feat / AFK | ~3h | #19, #31 |
| ✅ Done | #39 | Resolve Redirects Before `RETAILER_MAP` Routing (Shortlink Support) | fix / AFK | ~1.5h | None |
| ✅ Done | #40 | Lazy-Launch Patchright's Browser, Guarded by a Lock | fix / AFK | ~1h | None |
| ✅ Done | #41 | Immediate First Scrape on Item/Listing Add | feat / AFK | ~3h | #40 |
| ⬜ Open | #42 | TradingAgents on Pi: LLM Provider Config, Report Migration & Storage Strategy | ops / HITL | ~2.5h | #13, #9 |
| ✅ Done | #43 | Tailscale HTTPS for Frontend (Web Locks Secure-Context Fix) | ops / HITL | ~1h | #13, #16 |
| ✅ Done | #51 | Manual Scrape Buttons (Per-Item + Global), Outside the 6h Schedule | feat / AFK | ~2.5h | None |
| ⬜ Open | #52 | Crate & Barrel Canada: Akamai Bot-Block on PatchrightScraper (reopened — recurred) | fix / AFK | ~1h | None |
| ✅ Done | #53 | Surface Scrape Failure Reason + Timestamp on the Item Sheet Panel | feat / AFK | ~5h | None |
| ✅ Done | #54 | IKEA Real Stock Status + Out-of-Stock Status with Restock Tooltip | feat / AFK | ~4.5h | None |
| ⬜ Open | #56 | Watchlist Table: Sortable Columns | feat / AFK | ~2h | None |
| ✅ Done | #57 | Watchlist Quick Search: Match Retailer Label | feat / AFK | ~1h | None |
| ⬜ Open | #58 | Uniqlo Scraper Fails: Diagnose and Fix | fix / AFK | ~2h | None |
| ⬜ Open | #59 | Manual Scrape: Live Sheet Refresh + Completion Toast | fix / AFK | ~2h | None |
| ⬜ Open | #60 | Amazon Scraper: Track New vs Used Pricing | feat / AFK | ~4h | None |
| ⬜ Open | #61 | Push Notification on Restock (Out-of-Stock → In-Stock) | feat / AFK | ~3h | #54 |
| ⬜ Open | #62 | Price Tolerance Flat-Line on Both Charts (Table Sparkline + Sheet) | fix / AFK | ~1h | None |
| ✅ Done | #63 | Wrong Currency Inferred (Dickies CA Parsed as USD) + Manual Currency Override | fix / AFK | ~2.5h | None |
| ⬜ Open | #76 | Real Allocation Donut & Growth Rate on /portfolio | feat / AFK | ~2.5h | #19, #23 |
| ⬜ Open | #77 | Manual GIC Entry (Principal, Rate, Term) | feat / AFK | ~4h | None (soft: #76) |

**Total estimated:** ~111.75h *(was ~61h — saved ~12h by switching to Pushover: #5 reduced 8h→2h, #12 removed 6h, #13 no longer needs APNs key setup; +6h for #21/#22 overview dashboard, +3h for #23 stock history chart, +1h for #21's services/schedules tiles, +1h for #21.5 Synology storage status API; +6h for #24 wishlist Product/Listing model split; +9.5h for #25–#28 AI chat feature; +3h for #29 frontend test suite; +1h for #34 DNS ad blocking; #10.1 (~2h) + #10.3 (~1.5h) merged into #36 (~6h) — net +2.5h for SSE backend surface: broadcast hook, streaming route, streaming proxy, frontend EventSource wiring; +4h for #37 extending SSE to stock ticks; +3h for #38 earnings calendar; +2h for #10.6 ticker watchlist, split out of #10.4 mid-implementation once the star icon was found to be the real watchlist-membership mechanism; +0.75h for #13.1 Tailscale subnet routing, split out of #13 once discovered the NAS isn't itself a Tailscale node and needs a subnet route through the Pi; +2.5h for #42 TradingAgents-on-Pi LLM provider/report migration/storage, split out of #13 once its step 8 was found to need an LLM API key that was never provisioned; +1h for #43 Tailscale HTTPS for the frontend, split out of #13 once its watchlist page was found to crash on plain HTTP — Web Locks API needs a secure context; +5h for #39/#40/#41, never added to this tracker table when written up (~1.5h + the ~2h→3h `#41` re-estimate after spec'ing its "Processing" UI state and concurrency bound in detail before implementation); +0.5h for `#40`'s own re-estimate (~30min→1h) after adding periodic browser-context recycling for long-uptime resilience, discussed before implementation)*

---

## Recommended Work Order

| Step | ID | Description | Est. | Blocked by |
|---:|---|---|---|---|
| 1 | **#1** | Project scaffolding + Docker | ~3h | — |
| 2 | **#2** | DB models + migrations | ~2h | #1 |
| 3 | **#3, #4, #5** | Scraping, stocks, notifications (parallel) | ~2–6h | #2 |
| 4 | **#6** | Scheduler jobs + event writes | ~3h | #3, #4 |
| 5 | **#7** | Event consumers | ~3h | #5, #6 |
| 6 | **#8** | FastAPI routes + auth | ~4h | #7 |
| 7 | **#14** | Integration tests | ~4h | #8 |
| 8 | **#24** | Wishlist Product/Listing model (multi-retailer grouping) | ~6h | #8 |
| 9 | **#36** | Wishlist page (real data + live price history via SSE) — merges former #10.1, #10.3 | ~6h | #8, #24 |
| 10 | **#10.2** | Wishlist mutations (add/edit/pause/delete) | ~2h | #36 |
| 12 | **#10.4** | Stock alert alarm (market detail sheet) | ~2h | #36 |
| 12.5 | **#37** | Stocks/portfolio live updates via SSE (Finnhub tick broadcast) | ~4h | #36, #10.4 |
| 14.5 | **#38** | Earnings calendar (portfolio page + ticker detail page) | ~3h | #19, #31 |
| 13 | **#10.5** | Navigation | ~0.5h | #10.1, #10.4 |
| 13.5 | **#10.6** | Ticker watchlist (star, persisted) | ~2h | #10.4 |
| 14 | **#9** | TradingAgents integration | ~5h | #7, #8 |
| 15 | **#11** | Analysis results UI | ~3h | #9, #10.1–#10.5 |
| 16 | **#13** | Pi deployment + Tailscale | ~3h | #10.1–#10.5 |
| 16.5 | **#13.1** | Tailscale subnet routing (NAS Postgres reachability) | ~0.75h | — |
| 17 | **#16** | Tailscale MagicDNS (human-readable hostnames) | ~0.5h | #13 |
| 18 | **#17** | TradingAgents progress heartbeat + idle timeout | ~2h | #9 |
| 19 | **#18** | DB connection resilience | ~1.5h | #6, #7 |
| 20 | **#19** | Portfolio holdings: derived positions, prices & summary | ~4h | #33 |
| 21 | **#20** | youn-server self-update (check + auto-apply) | ~3h | #8, #13 |
| 22 | **#21** | System/infra status API (Docker, Pi resources, services, schedules) | ~3h | #8, #20 |
| 23 | **#22** | Overview dashboard (`/`, bentobox summary) | ~4h | #10.1–#10.5, #11, #19, #20, #21 |
| 24 | **#23** | Portfolio value & stock price history charts | ~3h (re-estimate pending) | #19 |
| 25 | **#25** | Claude OAuth auth working in Docker | ~1h | — |
| 26 | **#26** | Per-report chat backend (non-streaming) | ~4h | #8, #25 |
| 27 | **#27** | Streaming chat responses | ~1.5h | #26 |
| 28 | **#28** | Chat UI | ~3h | #27, #11 |
| 29 | **#29** | Frontend test suite (Vitest setup + watchlist components + proxy route) | ~3h | — |
| 30 | **#59** | Manual scrape: live sheet refresh + completion toast | ~2h | — |
| 31 | **#63** | Wrong currency inferred (Dickies) + manual currency override | ~2.5h | — |
| 32 | **#58** | Uniqlo scraper: diagnose and fix | ~2h | — |
| 33 | **#62** | Table chart price-tolerance flat-line | ~1h | — |
| 34 | **#56** | Watchlist sortable columns | ~2h | — |
| 35 | **#57** | Quick search matches retailer label | ~1h | — |
| 36 | **#60** | Amazon new vs used pricing | ~4h | — |
| 37 | **#61** | Restock push notification | ~3h | #54 (soft: #60) |
| 38 | **#76** | Real allocation donut & growth rate on /portfolio | ~2.5h | #19, #23 |
| 39 | **#77** | Manual GIC entry (principal, rate, term) | ~4h | — |

---

## Dependency Graph

**Group 0 — Foundation**

```
#1 — Project Scaffolding + Docker     [no deps — start here]
  └── #2 — Database Models + Migrations
```

**Group 1 — Core Services (parallel after #2)**

```
#2
  ├── #3 — Scraping Layer
  ├── #4 — Stock Price Service
  └── #5 — Notification Service
```

**Group 2 — Scheduling + Event Queue**

```
#2, #3, #4
  └── #6 — APScheduler Jobs + Event Queue Writes
        └── #7 — Event Consumers     [also needs #5]
              └── #18 — DB Connection Resilience     [also needs #6]
```

**Group 3 — API**

```
#2, #3, #4, #5, #7
  └── #8 — FastAPI Routes + Auth
```

**Group 4 — AI Analysis**

```
#7, #8
  └── #9 — TradingAgents Integration
        └── #17 — TradingAgents Progress Heartbeat + Idle Timeout
```

**Group 4.5 — Wishlist Data Model**

```
#8
  └── #24 — Wishlist Product/Listing Model (Multi-Retailer Grouping)
```

**Group 5 — Frontend**

```
#8, #24
  └── #36 — Wishlist Page (Real Data + Live Price History via SSE)   [merges former #10.1, #10.3]
        ├── #10.2 — Wishlist Mutations (Add/Edit/Pause/Delete)
        └── #10.4 — Stock Alert Alarm (Market Detail Sheet)
              ├── #10.5 — Navigation   [also needs #36]
              ├── #10.6 — Ticker Watchlist (Star, Persisted)
              └── #37 — Stocks/Portfolio Live Updates via SSE   [also needs #36]

#10.1–#10.5
  ├── #11 — Analysis Results UI   [also needs #9]
  └── #19 — Portfolio Holdings (derived positions, prices & summary)   [re-scoped: also needs #33]
```

**Group 6 — Deployment**

```
#8, #10.1–#10.5
  └── #13 — Pi Deployment + Tailscale   [HITL: physical Pi + Tailscale account]
        ├── #16 — Tailscale MagicDNS (Human-Readable Hostnames)
        └── #20 — youn-server Self-Update (Version Check + Auto-Apply)
```

**Group 8 — Testing**

```
#3, #4, #5, #7, #8
  └── #14 — Integration Tests

[no deps — start here]
  └── #29 — Frontend Test Suite (Vitest Setup + Watchlist Components + Proxy Route)
```

**Group 9 — AI Chat** (kept separate from Group 4 — different trigger model, different auth model, no shared code path)

```
[no deps — start here]
  └── #25 — Claude OAuth Auth Working in Docker

#8, #25
  └── #26 — Per-Report Chat Backend (Non-Streaming)
        └── #27 — Streaming Chat Responses
              └── #28 — Chat UI   [also needs #11]
```

**Critical path:** `#1 → #2 → #3/#4/#5 → #6 → #7 → #8 → #24 → #36 → #10.4 → #10.5 → #13`

Group 9 doesn't sit on the critical path — it branches off #8 independently of the deployment chain.

**Start immediately (no blockers):** `#1`, `#25`, `#29`, `#34`

---

## Group 2 — Scheduling + Event Queue

---

## [ ] Issue #18 — DB Connection Resilience (pool_pre_ping + Pending-Event Rescan)

**Type:** feat / AFK
**Estimate:** ~1.5h
**Blocked by:** #6, #7

### What to build

- **`backend/app/core/db.py`**: add `pool_pre_ping=True` to `create_async_engine(...)` — SQLAlchemy pings each pooled connection before handing it out, transparently discarding and replacing a stale one instead of surfacing a connection error to the caller.
- **New scheduled job** (APScheduler, alongside the existing 6h price-poll job in `scheduler/jobs.py`): periodically (every 5–10 min) queries `Event WHERE status = 'pending' AND created_at < now() - <grace_period>` and re-enqueues matching event IDs onto the shared `asyncio.Queue` — same mechanism the lifespan startup crash-recovery already runs once at boot.
- Grace period should be generous enough that an event still legitimately mid-dispatch isn't re-queued concurrently. Dispatch is normally near-instant (single sequential dispatcher, no concurrent processing), so a few minutes is safe.

### Why (context)

Observed gap while debugging a real local network outage (2026-07-02). The app currently only recovers "stuck pending" events at process startup (`lifespan`'s one-time `WHERE status='pending'` reload into the queue). If `dispatcher._dispatch()` fails mid-processing because the DB was transiently unreachable (e.g. a NAS outage), the event is dropped from the in-memory queue (`queue.task_done()` still runs in the `finally` block) but stays at `status='pending'` in the DB — nothing re-queues it until the container is manually restarted. The same gap indirectly affects `services/trading_agents.py::run_analysis`'s catch-all failure handling (#9) — that write itself needs DB connectivity to record `status='failed'`.

Separately: `core/db.py`'s engine has no `pool_pre_ping`, so a connection that went stale during an outage can produce one avoidable failed query before the pool replaces it.

### Acceptance criteria

- [ ] `pool_pre_ping=True` set on the async engine
- [ ] New scheduled job re-queues events stuck at `status='pending'` past the grace period, without requiring an app restart
- [ ] An event actively being dispatched (not yet stuck) is not re-queued concurrently by the rescan job
- [ ] Manual test: simulate a DB outage mid-dispatch (e.g. temporarily block the NAS connection), confirm the event is picked up and processed once connectivity returns and the next rescan cycle runs, without a restart
- [ ] `GET /api/health` and existing event-processing behavior unaffected when no events are stuck

---

## Group 5 — Frontend

---

## [ ] Issue #37 — Stocks/Portfolio Page — Live Updates via SSE (Finnhub Tick Broadcast)

**Type:** feat / AFK
**Estimate:** ~4h
**Blocked by:** #36 (SSE infra must exist), #10.4 (stocks page must exist to update)

### Why (context)

Deferred out of `#36`'s scope deliberately — surfaced while grilling `#36`'s design. `#10.4`'s current acceptance criteria still commit to short-polling (`SWR polling, 30-second refresh`), matching this repo's existing pattern (`page.tsx`'s storage tile). This issue is the follow-up that swaps that polling for the same SSE push mechanism `#36` builds, extended with a second producer.

**Scope note, explicitly not resolved yet** — this is the reason it's a separate issue rather than folded into `#36`: Finnhub ticks arrive far more frequently than the price-scraper's 6h cycle. `#36`'s broadcast is unconditional-per-scrape because scrapes are inherently rare; broadcasting unconditionally per-tick here could flood the SSE connection. Needs its own design pass — likely throttling/debouncing (e.g. max one broadcast per ticker per N seconds) before reusing `#36`'s fan-out mechanism as-is. Revisit design pattern options at that point (see architecture comparison work in `.doc/keynotes.md`'s SSE sections) rather than assuming `#36`'s exact shape transfers unchanged.

### What to build

- `FinnhubClient`'s tick handler (`backend/app/services/stocks.py`) broadcasts to its **own** SSE fan-out set and route (e.g. `GET /api/events/stocks/stream`) — deliberately **not** shared with `#36`'s endpoint (decided while grilling `#36`: their broadcast conditions differ enough — unconditional-per-scrape vs. throttled-per-tick — that a shared connection/schema would mean designing this issue prematurely from within `#36`). A page needing both live streams (e.g. `#22`'s future overview dashboard) opens two `EventSource` connections. Throttled per the note above, mechanism TBD at implementation time.
- Only tickers with an active `StockAlert` are ever websocket-subscribed in the first place (`FinnhubClient`, `stocks.py:37-63` — and per `#19`'s revised design, never extended to `Position`/Holdings either), so this stream structurally can never carry data for a ticker that isn't alert-bearing. Popular Assets, un-alerted Holdings positions, and ad-hoc ticker searches stay on REST `get_price()` + short poll — not in scope for this stream, not a later phase, a permanent boundary (see `.doc/architecture.md` → "Finnhub WebSocket Flow" callout for the full reasoning).
- `/stocks`/`/portfolio` page(s) swap `refreshInterval` polling for `EventSource`, same pattern as `#36`'s wishlist page — scoped to whichever tile(s) actually display alert-bearing tickers; tiles/sections showing only un-alerted tickers keep polling regardless.
- Existing Finnhub → `Event`/queue → Pushover alert path (`STOCK_THRESHOLD`) stays untouched — same "unconditional broadcast, sibling to the existing conditional alert path" split as `#36`.

### Acceptance criteria

- [ ] Stocks/portfolio page reflects a Finnhub tick without a 30-second polling delay, for tickers that have an active `StockAlert`
- [ ] Broadcast frequency is bounded (not one SSE message per raw tick) — specific throttling approach decided during implementation
- [ ] No ticker without an active `StockAlert` ever appears in a broadcast payload — `FinnhubClient.cached_tickers()` is the only source this stream reads from
- [ ] Existing `STOCK_THRESHOLD` → Pushover/email alert path unaffected

---

## [ ] Issue #10.6 — Ticker Watchlist (Star, Persisted)

**Type:** feat / AFK
**Estimate:** ~2h
**Blocked by:** #10.4

### Why (context)

Surfaced correcting `#10.4` mid-implementation (2026-08-12): `/portfolio`'s Watchlist tile was being built to read `GET /api/stockalerts`, display alert config fields (`target_price`-relative "change%"), and treat "has an active `StockAlert`" as watchlist membership. Wrong on all three counts — confirmed with the user: `/portfolio` should display **market data only** (ticker, type, current price, real % change; shares + purchase month for Holdings), never anything from the `StockAlert` response. Alert config (target price, direction, `run_analysis`) belongs exclusively on `/market/[ticker]`'s alarm-icon sheet — a separate concern from "which tickers am I tracking."

The actual watchlist-membership mechanism already exists in the UI, unwired: the star icon on `/market/[ticker]` (`page.tsx:75,138-143`) — `context.md`'s original `#10.4` planning explicitly scoped it out ("a separate, unrelated concept, not `StockAlert`-backed... stays untouched by this issue"), correctly identifying it as unrelated to alerts, but incorrectly leaving it as decorative local `useState` with no persistence. This issue makes it real: starring a ticker is what populates the Watchlist tile, full stop — no relationship to whether that ticker also happens to have a `StockAlert` or a `Position`.

Reachable identically from all four entry points already established in `#31` (Popular Assets, Holdings, Watchlist, nav search) — same ticker, same star state, regardless of which section you arrived from.

**Naming disambiguation:** "watchlist" is already an overloaded word in this codebase — `/watchlist` (the page) is `#36`'s wishlist `Product`/`Listing` tracker, completely unrelated to stocks. This issue's `/api/watchlist` route and `StarredTicker` model are a third, adjacent use of the word, specifically for `/portfolio`'s Watchlist *tile*. Not a new collision — the tile was already informally called "Watchlist" before this issue; this just gives that name a real backend. Do not confuse `/api/watchlist` with `/api/items` (backs the actual `/watchlist` page).

### What to build

**`StarredTicker` model** (new): `id`, `ticker` (unique), `created_at`. Deliberately minimal — no relationship to `StockAlert` or `Position`, no shared subscription/refcount logic (unlike `#19`'s original mistake with `Position`, this has no Finnhub WS involvement at all — starring a ticker never subscribes anything).

**`app/api/watchlist.py`:**
- `GET /api/watchlist` — list all starred tickers: `[{ id, ticker, created_at }]`
- `POST /api/watchlist` — star a ticker — body `{ ticker }` — validates via Finnhub REST (`validate_ticker()`, same pattern as `POST /api/stockalerts`/`POST /api/positions`) — 400 if invalid, 409 if already starred
- `DELETE /api/watchlist/{id}` — unstar — 204, 404 if not found

**`/market/[ticker]` star icon** — replace the local `useState`/mock-seed (`page.tsx:75`) with `useSWR("/api/proxy/watchlist", fetcher)`, same shared-list-plus-client-filter pattern `#10.4` uses for alerts. Click handler calls `starTicker()`/`unstarTicker()`, then `mutate("/api/proxy/watchlist")` — same mutation convention as every other write in this app.

**`/portfolio`'s Watchlist tile** — reads `GET /api/proxy/watchlist` for the ticker list (membership only — `id`, `ticker`, nothing else renders from this response), then sources every row's price/% change/type from **one** batch call — `GET /api/market/quotes?tickers=AAPL,TSLA,...` (new route, `app/api/market.py` — same file `#30`/`#31` will add) — not `StockAlert.last_price`, and not N separate per-ticker requests. Internally loops the starred tickers through `get_price()` (extended to also capture Finnhub's `dp` field — percent change, already in the REST `/quote` response, currently discarded, only `c` is kept), concurrent + semaphore-bounded (same pattern as `POST /api/items`'s bulk URL probing, `api.md:52`), so the per-ticker TTL cache (`#19`) still applies underneath a single frontend round-trip. Response: `{ quotes: [{ticker, price, change_pct, asset_type}], failed: [{ticker, detail}] }` — `asset_type` (`"stock" | "etf"`) reuses `#30`'s existing field/values (`issues.md`'s `#30` section), **not** a new classification scheme; `name` deliberately omitted — not needed for this row, avoids an extra Finnhub `/stock/profile2` call per ticker that `#30`/`#31` already pay for elsewhere. Response otherwise mirrors `POST /api/items`'s existing partial-failure shape, one bad ticker doesn't fail the whole batch. Category badge is now **real** (`asset_type`), replacing `#10.4`'s hardcoded `"Stock"` — first genuine per-ticker type distinction on this tile (a starred ETF now correctly reads "ETF", not "Stock").

**Supersedes `#10.4`'s Step 2, bullet 2** (`implementation.md`, `stockWatchlistData.map(...)` → `stocks.map(...)`) — that swap should not happen as originally written. See `#10.4`'s own doc for the corrected pointer.

### Acceptance criteria

- [ ] `POST /api/watchlist` stars a ticker, validates via Finnhub REST, 409 on duplicate
- [ ] `DELETE /api/watchlist/{id}` unstars — 204, 404 if not found
- [ ] `GET /api/watchlist` returns all starred tickers
- [ ] Star icon on `/market/[ticker]` persists across reload (reads real data, not local state) — same fill/muted visual treatment already built, now backend-driven
- [ ] Starring a ticker from any of the four entry points (`#31`) reflects identically regardless of which section it was starred from
- [ ] `/portfolio`'s Watchlist tile lists exactly the starred tickers, no more, no fewer — un-starring a ticker removes its row without reload
- [ ] Watchlist tile row displays ticker, **real** category badge (`asset_type` — Stock/ETF, not hardcoded), current price, and **real** % change (Finnhub `dp`) — confirmed not sourced from any `StockAlert` field
- [ ] `GET /api/market/quotes?tickers=...` returns all requested tickers in one call — confirmed via network tab, not N separate requests for N starred tickers
- [ ] A ticker that fails lookup (invalid/unreachable) appears in `failed`, not silently dropped, and doesn't block the rest of the batch
- [ ] A ticker with an active `StockAlert` but not starred does **not** appear in the Watchlist tile; a starred ticker with no `StockAlert` at all appears normally
- [ ] `X-API-Key` never appears in Network tab for any `/api/proxy/watchlist*` request

---

## [ ] Issue #11 — Analysis Results UI

**Type:** feat / AFK
**Estimate:** ~3h
**Blocked by:** #9, #10.1–#10.5, #35

### What to build

**Global** analysis history page — every `AnalysisResult` across every ticker, regardless of whether it came from a `StockAlert`'s automatic threshold-crossing or an ad-hoc manual trigger (`#35`) on a ticker with no alert at all. This is the browse-everything log; `#31`'s ticker detail page separately gets its own ticker-scoped section (this ticker's results + a trigger button) — complementary, not duplicated. Plus a TradingAgents version management panel.

- Page backed by `GET /api/analysis` (`#35`, no ticker filter) — list of every `AnalysisResult`, most recent first
- Status badges: `pending` (grey), `running` (blue spinner), `done` (green), `failed` (red)
- Result JSON viewer: collapsible section showing structured TradingAgents output when `status = "done"`
- "Run Analysis" button: calls `POST /api/analysis/{ticker}` (`#35`) — works for any ticker, not gated behind an existing `StockAlert`; disabled + shows 409 message if already running for that ticker
- Auto-refreshes every 10 seconds when any result has `status IN ("pending", "running")`
- Each row links to `/market/{ticker}` (`#31`) rather than a `StockAlert`-id-scoped route, since a row may not have one

**TradingAgents version panel (sidebar or settings section):**
- Calls `GET /api/analysis/tradingagents/version` on page load
- Shows current commit hash + date
- If `update_available: true`: badge "Update available (N commits behind)" + "Update" button
- "Update" button calls `POST /api/analysis/tradingagents/update`; shows spinner while running; displays git output on completion
- If `/opt/tradingagents` not cloned: shows "Not installed" with clone instructions

### Acceptance criteria

- [ ] Global analysis page lists all past results (any ticker, alert-linked or ad-hoc) with correct status badges
- [ ] "Run Analysis" button works on any ticker (via `#35`'s `POST /api/analysis/{ticker}`) and status updates to `running` within one refresh cycle
- [ ] "Run Analysis" button disabled with message when analysis already running for that ticker
- [ ] `done` results show collapsible JSON viewer with TradingAgents output
- [ ] Page auto-refreshes while any result is pending/running; stops refreshing when all are done/failed
- [ ] Version panel shows current commit and "up to date" / "N commits behind" status
- [ ] "Update" button triggers `git pull` and refreshes version panel on completion
- [ ] "Not installed" state shown when `/opt/tradingagents` absent

---

## [ ] Issue #19 — Portfolio Holdings: Derived Positions, Prices & Summary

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
- [ ] `/portfolio` displays the holdings table (real logos, placeholder fallback on load error, type badge when known, last-traded month) and summary card from real data, with an empty state when the ledger is empty — no mock holdings or summary figures remain (the chart, donut, growth rate (#76), Watchlist tile and Popular Assets stay mock, per the scope note)
---

## Group 8 — Testing

---

## [ ] Issue #14 — Integration Tests

**Type:** test / AFK
**Estimate:** ~4h
**Blocked by:** #3, #4, #5, #7, #8

### What to build

Test suite covering all deep modules through their public interfaces. No mocking of the module under test — only external dependencies (network, subprocess, filesystem).

**Scraper tests (`tests/test_scraper.py`):**
- `RetailerRouter`: assert `amazon.ca` → `AmazonCAScraper`; unknown domain → `HTTPScraper`
- `HTTPScraper` schema.org: mock httpx with JSON-LD fixture; assert `ScraperResult(price=float, status="ok")`
- `HTTPScraper` Shopify: mock `/products/{handle}.json`; assert price from `?variant=` param if present, else `variants[0]`
- `HTTPScraper` OOS: mock Shopify JSON with `available: false`; assert `ScraperResult(price=None, status="oos")`
- `HTTPScraper` error: mock connection error; assert `ScraperResult(price=None, status="error")` without raise
- `_parse_price`: table-driven tests covering `"$1,299.99"`, `"1 299,99"`, `"CAD 129.99"`, `"129.00"`

**Stock service tests (`tests/test_stocks.py`):**
- Mock Finnhub WebSocket tick; assert threshold crossing produces correct `STOCK_THRESHOLD` event
- Mock Finnhub WebSocket tick below threshold; assert no event produced
- Mock Finnhub REST `/api/v1/quote`; assert `validate_ticker("AAPL")` returns `True`; `validate_ticker("INVALID_XYZ")` returns `False`
- Simulate Finnhub REST failure; assert `get_price()` returns `None` without raise
- Mock yfinance `Ticker.history()`; assert `get_price_history()` returns correct list of price points

**Notification tests (`tests/test_notify.py`):**
- Mock httpx; assert Pushover POST has correct payload shape (`token`, `user`, `title`, `message`)
- Simulate Pushover HTTP 4xx → assert error logged, email still attempted
- Assert email failure does not prevent Pushover call (and vice versa)

**Consumer tests (`tests/test_consumers.py`):**
- Write `PRICE_DROP` event; run dispatcher; assert event marked `processed` and `send_alert` called
- Write event with `run_analysis = False`; run `AnalysisConsumer`; assert no `AnalysisResult` row created
- Write two identical pending events; run consumer; assert second is not double-processed

**Alert deduplication tests (`tests/test_dedup.py`):**
- `alerted_at` set → assert second poll cycle does not write a second `Event` row
- Price recovers above target → assert `alerted_at` cleared
- Price drops again after recovery → assert new `Event` row written

**API route tests (`tests/test_api.py`):**
- FastAPI test client with test DB (SQLite in-memory or dedicated test Postgres)
- Assert 401 on missing `X-API-Key` for all protected routes
- Assert 200 on `GET /api/health` with no auth
- Assert `POST /api/stockalerts` with invalid ticker returns 400
- Assert `POST /api/stockalerts` with duplicate ticker returns 409 or upserts cleanly

### Acceptance criteria

- [ ] `pytest backend/` passes with 0 failures
- [ ] Scraper router tests cover: amazon.ca, bestbuy.ca, walmart.ca, unknown domain
- [ ] Stock service tests cover: WebSocket tick → event, Finnhub REST validate, yfinance history, REST failure → None
- [ ] Pushover HTTP 4xx test confirms error logged and email still attempted
- [ ] Consumer deduplication test confirms no double-processing
- [ ] Alert re-arm test confirms `alerted_at` cleared and new event fires on second drop
- [ ] All API auth tests pass (401 on missing key, 200 on health)

---

## [ ] Issue #29 — Frontend Test Suite (Vitest Setup + Watchlist Components + Proxy Route)

**Type:** test / AFK
**Estimate:** ~3h
**Blocked by:** None

### What to build

No test framework exists in `frontend/` yet (`frontend/package.json` has zero test dependencies) — this issue sets one up and closes the two concrete gaps identified so far.

**Setup:**
- Add **Vitest** (fast, native ESM/TS support, no browser environment needed to unit-test a plain async function like a Next.js route handler)
- Wire a `test` script into `frontend/package.json`

**Proxy route tests (`app/api/proxy/[...path]/route.ts`)** — scenarios already scoped in `.doc/test.md`:
- Request to `/api/proxy/system/storage` forwards to `${BACKEND_URL}/api/system/storage` (segments correctly rejoined)
- `X-API-Key` header is attached server-side from `process.env.API_KEY` — never present on the *incoming* browser request
- Backend `200` response relayed unchanged (status + body)
- Backend `503` response relayed unchanged, not swallowed/converted
- Query params (`request.nextUrl.search`) forwarded onto the backend URL

**Watchlist page tests (`app/watchlist/page.tsx`)** — the highest-value target is `sheetEditReducer`, a pure function with no rendering/DOM involved:
- Every action (`editName`, `editTargetPrice`, `editListing`, `addListing`, `setDraft`, `cancel`) produces the correct next state from `{ type: "none" }` and from each other edit mode
- Starting a new edit mode while another is already active fully replaces state (proves the mutual-exclusivity guarantee the reducer was specifically designed for)
- `setDraft` on `{ type: "none" }` is a no-op (returns state unchanged)
- `isValidUrl`: accepts `http:`/`https:` URLs, rejects malformed strings, rejects `javascript:`/`data:` schemes
- Component-level: typing an invalid URL into the Add Item textarea keeps Save disabled; fixing it enables Save; the last remaining listing's Remove button is disabled

### Why (context)

Surfaced during a `/code-reviewer` pass over the Synology fix + `/watchlist` page (2026-07-28) — flagged as Major (zero frontend test coverage for ~600 lines of new interactive UI) and deferred at the time ("to be done later") rather than blocking that work. `sheetEditReducer` in particular is exactly the kind of pure, exhaustively-testable function that's cheap to lock down and easy to accidentally regress later (e.g. a new edit mode added without updating every case). The proxy route tests were already planned in `.doc/test.md` before this review; bundled here since both need the same Vitest setup step and neither is useful in isolation.

Not blocked on `#24`/`#10.1`–`#10.5`: `/watchlist` already exists in the repo as a mock-data prototype (shipped ahead of its own backend, same pattern as `#22`'s bentobox dashboard), and the reducer/validator logic under test doesn't depend on a real backend existing — only on the component code, which is already written.

**Forward-looking note (surfaced while grilling `#36`, not scoped into this issue):** once `#36` lands, the watchlist page gains `EventSource`-based live updates — testing that will need mocking a streaming connection (no native `EventSource` in the Vitest/jsdom environment by default), a real but well-trodden concern, not a design fork. Not part of this issue's scope since `#36` doesn't exist yet at time of writing; whichever issue adds SSE test coverage should account for it separately.

### Acceptance criteria

- [ ] `npx vitest run` passes with 0 failures from `frontend/`
- [ ] Proxy route: all 5 scenarios above covered
- [ ] `sheetEditReducer`: every action type covered, including the mutual-exclusivity and no-op cases
- [ ] `isValidUrl`: valid http(s), malformed string, and unsafe-scheme cases all covered
- [ ] At least one component-level test confirms the Add Item Save button's disabled state reacts to URL validity

---

## [ ] Issue #20 — youn-server Self-Update (Version Check + Auto-Apply)

**Type:** feat / AFK
**Estimate:** ~3h
**Blocked by:** #8, #13

### What to build

Same "update available" pattern as TradingAgents' version check/update, applied to youn-server's own codebase — with one structural difference driven by how the backend is actually deployed (see Why below).

**Build-time commit tagging:**
- `backend/Dockerfile`: `ARG GIT_COMMIT=unknown` + `ENV GIT_COMMIT=${GIT_COMMIT}`
- Build invocation passes `--build-arg GIT_COMMIT=$(git rev-parse HEAD)`
- `app/core/config.py`: new `git_commit: str = "unknown"` setting reads it

**`GET /api/system/version`:**
- Compares baked-in `settings.git_commit` against GitHub's REST API for the latest commit on `main` (`GET https://api.github.com/repos/<owner>/youn-server/commits/main`)
- Repo is **private** — needs `GITHUB_TOKEN` (PAT, `repo` read scope) as `Authorization: Bearer <token>`, unlike TradingAgents' public-repo check which needed no auth
- Returns `{ current_commit, latest_commit, update_available, behind_count }` — same shape as `GET /api/analysis/tradingagents/version` for UI consistency (optionally via GitHub's compare API for `behind_count`)

**`POST /api/system/update`:**
- Triggers, via Docker socket access, the full cycle: `git pull` (host, private repo — same `GITHUB_TOKEN` or a deploy key for git auth over HTTPS), `docker compose build backend`, `docker compose up -d backend`
- Implementation: Docker SDK for Python (`docker` package) talking to the mounted socket, not shelling out to a `docker` CLI binary — avoids needing the CLI installed inside the backend image
- Since this restarts the container the request is running in, response sequencing needs care — client must get `{ success, new_commit, output }` back before (or despite) the container going down
- Old container should stay up if the build fails, so a bad update doesn't take the server down — this is the one real safety property worth getting right

**`docker-compose.yml`:**
- Mount `/var/run/docker.sock:/var/run/docker.sock` into the backend service, with an explicit comment on what this grants (see Why)

**`.env`:** add `GITHUB_TOKEN`

### Why (context)

TradingAgents' code is live-mounted (a Docker volume, not baked into the image), so its update is just a `git pull` — no rebuild, no downtime, because nothing about the backend container's own filesystem changes. youn-server's own backend is the opposite: `build: ./backend` bakes the code into the image at build time. There's no live git clone inside the running container to `git pull` against — applying an update genuinely means rebuilding the image and replacing the container, the same "copy" tradeoff discussed (and rejected) as a hypothetical alternative for TradingAgents, except here it's simply how the backend already works, not a choice being reconsidered.

Chose to trigger this from the app itself (Docker-socket-mounted) rather than requiring manual SSH + three commands, per user preference. This is a real, deliberate privilege escalation: mounting `/var/run/docker.sock` gives the backend container effective control over the entire host's Docker daemon — every other container, every volume — not just permission to restart itself. Scoped specifically for this one feature; the docker-compose.yml comment should say so explicitly, and this shouldn't become a pattern reached for casually elsewhere.

TradingAgents' repo is public, needing no auth for its version-check. youn-server's repo is private, so this needs `GITHUB_TOKEN` for both the read-only version check and `git pull` authentication — a new secret this project doesn't currently have.

### Acceptance criteria

- [ ] `GET /api/system/version` returns correct `current_commit`/`latest_commit`/`update_available` against the private repo using `GITHUB_TOKEN`
- [ ] `POST /api/system/update` runs `git pull` + `docker compose build backend` + `docker compose up -d backend` via the Docker socket
- [ ] Client receives a response despite the backend container restarting mid-operation
- [ ] `docker-compose.yml`'s docker-socket mount has an explicit comment documenting the privilege implication
- [ ] Build failure leaves the old container running — a bad update doesn't take the server down
- [ ] Dashboard shows "update available" + trigger button, matching #11's TradingAgents version panel pattern

### Open question (2026-07-23)

- Frontend should show a confirmation dialog before triggering `POST /api/system/update` — user needs to know the server will restart/be briefly unreachable before committing.
- `SystemRestartTile` (`frontend/src/components/tiles/system-restart-tile.tsx`) is currently unwired — no backend endpoint exists for it anywhere in this repo. Its restart action likely wants to share this issue's Docker-socket restart capability rather than introduce a second one. Needs its own decision: does "System Restart" mean `docker compose restart` (containers only) or a full Pi reboot? Different scope, not yet decided.

---

## [ ] Issue #21 — System/Infra Status API (Docker, Pi Resources, Services, Schedules)

**Type:** feat / AFK
**Estimate:** ~3h
**Blocked by:** #8, #20

### What to build

Read-only backend endpoints exposing host-level and app-internal process status for the overview dashboard (#22) — container health, Pi hardware metrics, plus this app's own long-running processes and scheduled jobs. Deliberately excludes repo-update-check logic — #11 and #20 already built that (`GET /api/analysis/tradingagents/version`, `GET /api/system/version`), #22 calls those two directly for its update-notification tile.

**Host-level:**
- **`GET /api/system/docker`** — list running containers via the Docker socket: name, status (`running`/`exited`/`restarting`), image, uptime. Reuses the `docker.sock` mount and `docker` Python SDK dependency #20 already introduces — no new mount, no new privilege decision to make here.
- **`GET /api/system/resources`** — host resource snapshot via `psutil`: CPU %, memory %, disk %. Plus Pi temperature, read from `/sys/class/thermal/thermal_zone0/temp` (Pi-specific, not part of `psutil`) — degrades to `null`/omitted rather than erroring if that path doesn't exist (e.g. local dev on a non-Pi host).

**App-internal:**
- **`GET /api/system/services`** — health of this app's own long-running processes, reading state already sitting on `app.state` from `main.py`'s lifespan (no new instrumentation needed): Finnhub WebSocket `connected` status, event-dispatcher task alive/crashed (`dispatch_task.done()` / `.exception()`), event-queue backlog size (`event_queue.qsize()`).
- **`GET /api/system/schedules`** — per-job status for APScheduler jobs. `next_run_time` is free (APScheduler tracks it natively via `scheduler.get_jobs()`). Last-run outcome + timestamp per job is **not** free — needs a new `scheduler.add_listener(callback, EVENT_JOB_EXECUTED | EVENT_JOB_ERROR)` recording the last outcome into a small in-memory dict, since APScheduler doesn't retain job history itself. Covers the existing 6h price-poll job today; extensible for the pending NAS-poll job once it exists.

### Why (context)

The overview dashboard (#22) needs infra-tile data; nothing today exposes Docker container state, Pi hardware metrics, or this app's own internal process/job health via API. Host-level endpoints sequenced after #20 specifically to piggyback on the `docker.sock` mount and its documented privilege tradeoff already accepted there, rather than introducing a second socket-mount decision for the same container. App-internal endpoints exist because failure here is currently silent — e.g. if the Finnhub WebSocket drops or the event dispatcher task ever exits, nothing surfaces that short of reading server logs.

### Acceptance criteria

- [ ] `GET /api/system/docker` returns running containers' name/status/image/uptime
- [ ] `GET /api/system/resources` returns CPU/mem/disk % and Pi temperature
- [ ] Both Docker/resource endpoints reuse #20's existing `docker.sock` mount/SDK dependency — no new privilege surface introduced
- [ ] Pi-temperature read degrades gracefully (omitted, not an error) when `/sys/class/thermal/thermal_zone0/temp` doesn't exist
- [ ] `GET /api/system/services` returns Finnhub WS connected status, dispatcher-task alive/crashed state, event-queue backlog size
- [ ] `GET /api/system/schedules` returns next-run-time and last-run outcome/timestamp per registered job

---

## [ ] Issue #22 — Overview Dashboard (`/`, Bentobox Summary)

**Type:** feat / AFK
**Estimate:** ~4h
**Blocked by:** #10.1–#10.5, #11, #19, #20, #21

### What to build

Replaces the plain `/` → `/wishlist` redirect originally planned under #10 with a bentobox-style summary page — minimum-viable, at-a-glance status across both app data and host infra. No new backend logic of its own; every tile calls an endpoint another issue already built.

**`/` page — bentobox tile grid:**
- **Wishlist tile** — name-only list (or count) of active `WatchItem`s, from #10.1's `GET /api/items`
- **Portfolio summary tile** — ticker + shares per position, from #19's `GET /api/positions` (current price/market value already live-enriched server-side — no new polling code needed)
- **Docker health tile** — from #21's `GET /api/system/docker`
- **Pi resources tile** — from #21's `GET /api/system/resources`
- **Services tile** — Finnhub WS connection, dispatcher task health, event-queue backlog, from #21's `GET /api/system/services`
- **Schedules tile** — next-run-time + last-run outcome per job, from #21's `GET /api/system/schedules`
- **Update notification tile** — TradingAgents and youn-server update status together, one tile, from #11's `GET /api/analysis/tradingagents/version` and #20's `GET /api/system/version`
- SWR polling, matching #10.1's established 30-second refresh interval

### Why (context)

Consolidates a single-glance summary the user asked for, spanning both this app's own data (wishlist, holdings) and the underlying Pi's infra state (Docker, resources, pending updates on both TradingAgents and youn-server itself). Kept as its own issue rather than folded into #10.1–#10.5 because it depends on #19, #20, and #21 — none of which exist when #10.1–#10.5 ships; #10.1–#10.5 ships first with the plain redirect, this issue swaps it for the real dashboard once all five data sources exist.

### Progress note (2026-07-21)

A first static-markup pass of this bentobox shell shipped ahead of its listed blockers — `frontend/src/app/page.tsx` renders the tile grid (date, cpu, memory, storage, docker×2, git-update×2, uptime, system-restart, services, portfolio, watchlist) using shadcn/ui primitives. Only the storage tile is wired to a real endpoint (#21.5's `GET /api/system/storage`, via the Next.js proxy); Docker, Git-update, Uptime, Portfolio, and Watchlist tiles still render hardcoded sample data and are waiting on their real backends (#19, #20, #21, and #10.1–#10.5/#11's wishlist/analysis data) before this issue's acceptance criteria are actually met.

### Progress note (2026-08-02)

`components/nav.tsx` is being reworked from one hardcoded global search+Upload
into a per-page slot — each page supplies its own search behavior and action
buttons instead of every route sharing the same ticker-search + CSV-upload
bar (see #10.1 discussion). For `/` (this page): slot = ticker search only,
no action buttons. No dashboard-page code change needed beyond whatever slot
mechanism the nav refactor lands on.

### Acceptance criteria

- [ ] `/` renders bentobox tiles for wishlist, holdings, Docker health, Pi resources, services health, schedules status, and a combined TradingAgents + youn-server update notification tile
- [ ] All tiles call existing API endpoints — no duplicate backend logic introduced in this issue
- [ ] Page auto-refreshes on the same interval as #10.1/#10.4's tables
- [ ] `/wishlist` and `/stocks` remain reachable via nav (no longer the default landing route)

---

## [ ] Issue #30 — Trending/Popular Assets (Portfolio)

**Type:** feat / AFK
**Estimate:** ~4h
**Blocked by:** #19

### What to build

A single blended top-10 "Popular Assets" list on `/portfolio` — stocks and ETFs mixed together, ranked by volume, not two separate category tabs. Ranking and all displayed numbers sourced from yfinance (free, no key); per-ticker metadata and news sourced from Finnhub REST (free tier, already used elsewhere in this project) rather than yfinance's own unofficial `.news`.

No indices category — an index isn't a tradeable instrument (no order book, no real trading volume of its own; it's a calculated composite of its constituents), so "most active by volume" has nothing to rank. Real exposure to an index goes through the ETFs that track it (e.g. `SPY` for the S&P 500), which do have real volume and already fall under the ETF pool below.

**Live-verified against yfinance 0.2.59 (the version pinned in `requirements.txt`) — 2026-08-02:**

**Stock candidates — confirmed working as planned:**
- `yf.screen("most_actives", count=25)` (over-fetch beyond the final top 10 — see "Blending," below)
- Internally this predefined query is `sortField='dayvolume', sortType='DESC'`, filtered to `region=us`, `intradaymarketcap >= 2B`, `dayvolume > 5M` — confirms "trending" = most-traded, not biggest gainer, is exactly Yahoo's own definition, not something we're approximating
- Response quotes are genuinely real-time, not delayed: live-tested response showed `exchangeDataDelayedBy: 0`, `quoteSourceName: "Nasdaq Real Time Price"` — the "yfinance is 15min-delayed" assumption from earlier planning doesn't hold up as a documented fact for what this endpoint actually returns; it's the generic free-tier-data industry convention, not Yahoo's actual behavior here
- Each quote already carries everything needed for free: `symbol`, `longName`/`shortName`, `regularMarketPrice`, `regularMarketChangePercent`, `regularMarketVolume`, `marketCap`, `quoteType` — no second call

**ETF candidates — the original plan's "open risk" is now confirmed, not hypothetical:**
- Tried `EquityQuery('eq'/'is-in', ['quoteType', 'ETF'])` and the equivalent on `FundQuery` — both raise `ValueError: Invalid field`. `quoteType` is not a filterable field on either class in this version. `EquityQuery`'s only equality-filterable fields are `region`/`exchange`/`peer_group`/`sector`; `FundQuery` is scoped to mutual funds specifically (`categoryname`, `performanceratingoverall`, etc.), not ETFs. There is no query-builder path to "give me only ETFs" — confirmed dead end, not worth retrying.
- **Confirmed fallback works:** a curated static list of ETF tickers, each fetched individually via `yf.Ticker(symbol).info` (one call per ticker — heavier than the single stock screener call, see "Known cost asymmetry" below), sorted by `regularMarketVolume` ourselves since there's no server-side ranking for a hand-picked list.
- **The curated ETF ticker list itself is not yet defined** — only 5 sample tickers (`SPY`, `QQQ`, `VOO`, `IWM`, `VTI`) were used to prove the mechanism works, not a real candidate pool. Needs to be an actual list (10-20+ tickers deep) before this is implementable.

**Field gap found — ETFs don't have `marketCap`:** live-tested `fast_info` and `.info` both return `marketCap: None` for ETF tickers, since a fund isn't a company with shares outstanding to multiply. The equivalent "size" field is `totalAssets` (AUM) — confirmed present via `.info` (e.g. `totalAssets: 781188857856` for SPY). **Decision: use `totalAssets` for ETF rows on the frontend** in whatever field displays "size" — the response schema needs to account for this being a different underlying field per asset type, not one `market_cap` column that means the same thing for both.

**Known cost asymmetry (not yet resolved — revisit when implementing):** stocks cost 1 yfinance call total regardless of how many results come back (`yf.screen()`). ETFs cost 1 heavy `yf.Ticker(x).info` call **per curated candidate** — `.info` is the slow multi-request scrape, not the lightweight `fast_info` (which is cheap but lacks `totalAssets`). If the curated list needs to be 15-20 tickers deep for a meaningful sorted result, that's 15-20 heavy scrape calls every refresh cycle for ETFs alone, vs. 1 call for stocks. Needs an explicit decision at implementation time — smaller curated list, a separate/longer refresh interval for the ETF half, or accepting the cost — rather than assuming the blanket refresh interval below applies equally to both halves.

**Blending:** over-fetch beyond 10 from each side (stock candidates via `count=25` on `most_actives`; ETF candidates from the full curated list), merge both pools, sort the combined set by volume descending ourselves, slice to the final top 10. Each row tagged with `asset_type: "stock" | "etf"` so the frontend can render a category badge per row (no more segmented-control tabs — see below).

**Metadata split (`app/services/stocks.py`, `FinnhubClient`):**
- Company name/logo — Finnhub REST `/stock/profile2` (free tier), one call per ticker in the final blended top 10 (10 tickers, not 20 — one list now, not two separate top-10s)
- News — reuse existing Finnhub `/company-news` (already planned/free elsewhere) rather than yfinance's unofficial `.news` scrape, one call per ticker — also used by `#31`'s ticker detail page News section (same call, fetched once on page load there instead of on this panel's 30s cadence)
- **Live-tested against a real Finnhub key — 2026-08-02, resolves both the tier question and the ETF-support question:**
  - `/stock/profile2?symbol=AAPL` returned full data on this key — **confirmed free tier, not premium-blocked**. (A 2020 Finnhub GitHub issue had said this endpoint moved to premium; that's evidently stale or reversed since — current behavior is what matters, not that historical note.) Response included a working logo URL (`https://static2.finnhub.io/file/publicdatany/finnhubimage/stock_logo/AAPL.png` — PNG for this ticker, format not guaranteed consistent across tickers).
  - `/stock/profile2?symbol=SPY` (ETF) returned **`{}`** — a completely empty object, not an error, not null fields, just nothing. Confirmed: this endpoint has zero data for ETF symbols (no name, no logo, no market cap). Matches the suspicion that a *company* profile endpoint has nothing to say about a fund.
  - `/company-news?symbol=SPY` (ETF), by contrast, **works fine** — 115 real articles came back, same shape/quality as AAPL's 245. News is not broken for ETFs, only the profile call is.
- **Implication for ETF rows:** name comes from yfinance instead (`longName`/`shortName`, already present in the quote payload used for ranking — no gap there). Logo has no source at all for ETFs — Finnhub returns nothing, and yfinance has no logo/image field either (checked `Ticker.info` directly, zero matches for any logo/image/icon-named key). ETF rows keep the existing colored-initial placeholder rather than a real image; only stock rows in the blended list will show a real logo.
- Finnhub stays scoped to name/logo/news only — price/market cap/volume/AUM all come from yfinance, not Finnhub (considered routing price through Finnhub's real-time quote instead, backed off it — no verified freshness gap over yfinance's own numbers for this use case, and it would've added a third Finnhub call per ticker against the free tier's 60-calls/minute cap for no confirmed benefit)

**Refresh:** SWR polling, 30-second interval — same convention as `#10.1`/`#10.4`, not websockets (yfinance has no streaming API; Finnhub's websocket is scoped to `StockAlert`'s fixed user-configured list in `#4`, not a rotating discovery ranking sourced from a different provider). 20 Finnhub calls/refresh (10 tickers × 2 calls) stays comfortably under the 60/min free-tier cap at this interval, server-side-cached and shared across all connected clients rather than one Finnhub round-trip per browser poll — but see "Known cost asymmetry" above, since the yfinance side of a refresh cycle isn't uniformly cheap the way the Finnhub side is.

**`GET /api/market/trending`** (new route, no `category` param — one blended list, not filterable by category):
- Returns `[{ticker, name, price, change_pct, volume, market_cap, total_assets, asset_type, news: [...]}]` — `market_cap` populated for stocks, `total_assets` populated for ETFs, the other left null per row

**`TrendingAssetsPanel` component (`/portfolio`):**
- No segmented control — single table, one blended ranked list
- Table: ticker, name, price, % change (color-coded), size (market cap or AUM depending on `asset_type`), volume, category badge (`Stock`/`ETF`), news-link icon

### Why (context)

Splitting sourcing (yfinance for ranking/quote/history, Finnhub for metadata/news/validation) keeps each provider doing what it's already trusted for elsewhere in this codebase — Finnhub's official REST for anything that needs to be reliable (profile, news), yfinance's unofficial-but-free surface for the bulk/discovery data (screener ranking, quote fields riding along with it, historical bars) that has no free official equivalent. Avoids adding a paid Finnhub tier (movers/screener endpoints are premium-only) just for this feature, and avoids splitting the same displayed numbers (price, market cap, volume) across two providers for no verified benefit.

A single blended list over two category tabs because ranking is fundamentally about volume/activity, and there's no reason that comparison should stop at an asset-type boundary — big ETFs like SPY/QQQ routinely post some of the single highest raw share volumes on US markets, often outranking individual stocks, so a genuine blended-by-volume list plausibly mixes both types rather than being dominated by one.

### Acceptance criteria

- [ ] Curated ETF candidate list defined (not yet — only 5 sample tickers proven to work mechanically)
- [ ] `get_trending_stocks()` returns stock candidates via yfinance `most_actives`, including price/change_pct/market_cap/volume from the same call
- [ ] `get_trending_etfs()` returns ETF candidates from the curated list via per-ticker `.info` calls, including `total_assets`
- [ ] Blended merge produces a single top-10 sorted by volume across both pools, each row tagged with `asset_type`
- [x] Finnhub ETF-support verified live — confirmed 2026-08-02: `/stock/profile2` returns `{}` for ETFs (no logo/name/data), `/company-news` works fine for both. ETF rows use yfinance's name + no logo (placeholder fallback); stock rows use Finnhub's name/logo
- [ ] Each stock row is enriched with Finnhub `/stock/profile2` name/logo; every row (stock and ETF) gets `/company-news` headlines
- [ ] `GET /api/market/trending` returns correctly-shaped blended data
- [ ] `TrendingAssetsPanel` renders on `/portfolio` as a single table (no tabs), auto-refreshes every 30 seconds

---

## [ ] Issue #38 — Earnings Calendar (Portfolio Page + Ticker Detail Page)

**Type:** feat / AFK
**Estimate:** ~3h
**Blocked by:** #19, #31

### Why (context)

Surfaced while comparing Finnhub vs. yfinance for earnings-date data. Finnhub's `/calendar/earnings` REST endpoint (already the app's Finnhub REST client, `services/stocks.py`) returns `date`, `year`/`quarter`, `epsEstimate`/`epsActual`, `revenueEstimate`/`revenueActual`, and `hour` (`bmo`/`amc`/`dmh`) — actual fields `null` until reported. Chosen over yfinance's `get_earnings_dates()` (EPS-only, no revenue fields, no explicit quarter/year, and carries the same unofficial-scrape reliability caveat already documented for yfinance elsewhere in this repo) — matches the existing "Finnhub for anything that needs to be reliable" split already established by `#30`/`#31`.

Two surfaces, both in scope for this issue rather than split across two:
1. **Portfolio-level widget** (`/portfolio`) — glanceable "upcoming earnings" list across current holdings, soonest-first.
2. **Per-ticker panel** (`/market/[ticker]`, `#31`) — same pattern as that page's existing conditional panels (`DividendsPanel`, `PositionSummaryCard`) — extends an already-shipped (`✅ Done`) page rather than duplicating it.

### What to build

- `get_earnings_calendar(tickers: list[str])` (`app/services/stocks.py`) — Finnhub `/calendar/earnings` call, filtered to the tickers passed in
- `GET /api/portfolio/earnings` (new route) — calls the above with all current `Position` (`#19`) tickers, returns upcoming entries sorted soonest-first
- `GET /api/market/{ticker}/earnings` (new route) — same underlying call, single ticker, both upcoming and recent-past (for the detail page's "last reported" context)
- Portfolio widget: ticker, date, `hour` badge (before/after market), `epsEstimate` (and `epsActual` once populated)
- `EarningsPanel` on `#31`'s ticker detail page — same conditional-panel convention as `DividendsPanel` (only rendered when Finnhub actually returns an entry for that ticker), next reported date + last reported date/estimate-vs-actual if available

### Acceptance criteria

- [ ] `/portfolio` shows an upcoming-earnings widget listing all held positions with a known upcoming earnings date, soonest first
- [ ] Widget shows date, before/after-market timing, and EPS estimate per entry
- [ ] `/market/[ticker]` shows an `EarningsPanel` for tickers with earnings data, following the same conditional-render convention as `DividendsPanel`
- [ ] A ticker with no earnings data available (delisted, ETF, etc.) shows no panel/widget entry, not an empty section
- [ ] Verify actual free-tier access to `/calendar/earnings` against the app's real `FINNHUB_API_KEY` before relying on it — tier limits weren't confirmed during planning, only the response shape

---

## Group 9 — AI Chat

Kept separate from Group 4 (AI Analysis) deliberately — Group 4 is the TradingAgents subprocess integration (triggered automatically on stock threshold events); this group is a distinct, user-initiated feature: chatting about a specific report after the fact. Different trigger model, different auth model (Pro-plan/OAuth rather than TradingAgents' own API-key config), no shared code path.

---

## [ ] Issue #26 — Per-Report Chat Backend (Non-Streaming)

**Type:** feat / AFK
**Estimate:** ~4h
**Blocked by:** #8, #25

### What to build

Lets the user hold a multi-turn conversation about one specific `AnalysisResult` (TradingAgents stock report). The Claude Messages API is stateless — this is entirely what makes "continuing a conversation" work at all; see `keynotes.md`'s "Claude API statelessness" entry for why there's no shortcut here.

**Model — new `ChatMessage` table:**
- `id`, `analysis_result_id` (FK → `analysis_results`, `ondelete="CASCADE"`), `role` (`"user"` | `"assistant"`), `content` (Text), `created_at`
- New Alembic migration, numbered sequentially after the existing `0001`–`0008` migrations

**`POST /api/analysis-results/{id}/chat`** — body `{message: str}`. Per turn:
1. Load the `AnalysisResult` (404 if missing), read the report file off disk via `report_path` (a pointer per `architecture.md`'s design — the DB never stores report content, only the path into the TradingAgents volume)
2. Load all prior `ChatMessage` rows for this `analysis_result_id`, ordered by `created_at` → build the full `messages` array
3. Append the new user message, call Claude
4. Persist both the new user message and Claude's reply as new `ChatMessage` rows
5. Return the reply

**Claude call specifics:**
- `model: "claude-opus-5"`, `thinking: {type: "adaptive"}`
- Report content goes in a `system` block with `cache_control: {type: "ephemeral"}` — stable across every turn in one thread, only `messages` grows per turn, so repeat turns in the same conversation don't re-pay full input cost for the whole report
- Auth via a bare `Anthropic()` client (relies on #25's mounted OAuth profile) — not the deleted `anthropic_api_key` field

### Why (context)

See `keynotes.md`'s "Claude API statelessness — authentication ≠ conversation memory" entry for the full reasoning: switching to OAuth/Pro-plan auth (#25) has no bearing on whether the API remembers prior turns — it doesn't, regardless of auth method — so this `ChatMessage` table and the load/append/persist cycle above is the only way this feature can work, not a stopgap.

Non-streaming deliberately first — the full round trip (persistence, Claude call, caching) is the real complexity here; streaming (#27) is a transport enhancement layered on top once the underlying exchange already works.

### Acceptance criteria

- [ ] `ChatMessage` model + migration created, cascades on `AnalysisResult` deletion
- [ ] `POST /api/analysis-results/{id}/chat` returns 404 for a missing `AnalysisResult`
- [ ] A second message in the same thread produces a reply that reflects context from the first turn (proves persistence + history-passing actually works, not just that the endpoint responds)
- [ ] Report content is sent in a cached `system` block, not resent as part of `messages`
- [ ] Both the user message and Claude's reply are persisted as new `ChatMessage` rows after each turn

---

## [ ] Issue #27 — Streaming Chat Responses

**Type:** feat / AFK
**Estimate:** ~1.5h
**Blocked by:** #26

### What to build

Converts `POST /api/analysis-results/{id}/chat`'s response to a stream (SSE) so replies render progressively instead of arriving all at once.

### Why (context)

One-directional server-push, the same shape already documented in `keynotes.md`'s polling-vs-push section — a genuine SSE fit, not a stretch. Kept separate from #26 since it's a transport change, not new functionality; #26 is fully demoable and useful on its own without it.

### Acceptance criteria

- [ ] `POST /api/analysis-results/{id}/chat` streams the reply incrementally rather than returning it as one block
- [ ] Persistence behavior from #26 (both messages saved after the turn completes) is unchanged

---

## [ ] Issue #28 — Chat UI

**Type:** feat / AFK
**Estimate:** ~3h
**Blocked by:** #27, #11

### What to build

The actual chat interface attached to a report: sending messages, showing the running thread, rendering streamed replies as they arrive. Exact placement within #11's Analysis Results UI is intentionally undecided here — #11 doesn't exist yet, and forcing a placement decision before that page exists would be guessing.

### Acceptance criteria

- [ ] User can send a message and see it appear in the thread immediately
- [ ] Claude's reply renders progressively as it streams in
- [ ] Reloading the page (or revisiting later) shows the full prior thread for that report, not just the current session

---

## [ ] Issue #49 — Pushover Alert on Claude OAuth Auth Failure

**Type:** feat / AFK
**Estimate:** ~1h
**Blocked by:** #26, #5

### What to build

Catches Claude auth failures on the chat endpoint (#26) and surfaces them via Pushover instead of letting them fail silently as a generic 500.

- Catch `anthropic.AuthenticationError` around the chat endpoint's Claude call
- On catch, fire the existing Pushover service (`notifications.send_alert`) — message identifies it as an OAuth issue and names the fix (`ant auth login --no-browser` on the affected host)
- Simple in-memory cooldown at this call site so a burst of chat messages during an expired-token window fires one alert, not N — `send_alert` itself has no dedupe today; this issue doesn't add one globally, just locally here

### Why (context)

OAuth refresh tokens hard-expire — they don't slide with use, so even active daily usage doesn't prevent eventual expiry, and there's no proactive warning before it happens (see #25's auth setup). Once the mounted profile stops being valid, the chat endpoint would otherwise fail with a generic error and no operator-visible signal — the same blind spot every other failure mode in this app already avoids by routing through Pushover (#5).

### Acceptance criteria

- [ ] `AuthenticationError` from the chat call triggers a Pushover alert, not just a 500 to the client
- [ ] Alert names the problem (OAuth/auth) and the fix (`ant auth login`)
- [ ] Repeated failures in quick succession produce one alert, not a flood
- [ ] Verified by temporarily breaking the mounted credentials and confirming exactly one alert fires

---

## [ ] Issue #35 — Ticker-Scoped Manual Analysis Trigger (Any Ticker, No Alert Required)

**Type:** feat / AFK
**Estimate:** ~2h
**Blocked by:** #9

### What to build

`#9`'s manual trigger (`POST /api/stockalerts/{id}/analyze`) requires a `StockAlert` row's own database id — structurally can't run on a ticker that has no alert. This adds an **additive** ticker-keyed path alongside it, not a replacement, so `#9`'s already-shipped routes stay untouched.

- **Migration**: `AnalysisResult.stock_alert_id` becomes nullable (populated when created via an alert — automatic threshold-crossing or otherwise; null when triggered ad-hoc by ticker). Add `AnalysisResult.ticker: str` (`NOT NULL`, always populated regardless of path) — new Alembic migration, following the existing numbered-revision convention.
- **`POST /api/analysis/{ticker}`** (new route): manual trigger, no `StockAlert` required. Returns 409 if an `AnalysisResult` with `status IN ("pending", "running")` already exists for this ticker — same guard `#9`'s route already has, just correctly ticker-scoped now instead of implicitly relying on alert-id uniqueness. Creates `AnalysisResult { ticker, stock_alert_id: null, status: "pending" }`, spawns `run_analysis()` (reused from `#9`, unchanged), returns 202 immediately — same behavior/shape as `POST /api/stockalerts/{id}/analyze`, just keyed by ticker instead of alert id.
- **`GET /api/analysis/{ticker}`** (new route): all `AnalysisResult` rows for a ticker, `ORDER BY created_at DESC`, regardless of whether `stock_alert_id` is null or set. Supersedes `GET /api/stockalerts/{id}/analysis` for any new UI work, since that older route can't represent a ticker that never had an alert.
- **`GET /api/analysis`** (new route, no ticker filter): all `AnalysisResult` rows across every ticker, `ORDER BY created_at DESC` — feeds `#11`'s global history view (see below).

### Why (context)

Surfaced while placing a "Run TradingAgents" button on `#31`'s ticker detail page — that page is reachable for any ticker (search, Popular Assets, holdings, watchlist), not just ones with an existing `StockAlert`, but `#9`'s route can't run against a ticker with no alert. Kept `#9`'s existing routes untouched rather than retroactively rewriting already-shipped, already-checked-off work — this is purely additive. The automatic path (`StockAlert.run_analysis = true` + threshold crossed → auto-analyze) needed no changes at all; it already works exactly as `#7`/`#9` built it.

### Acceptance criteria

- [ ] Migration adds `AnalysisResult.ticker` (`NOT NULL`) and makes `stock_alert_id` nullable
- [ ] `POST /api/analysis/{ticker}` creates an ad-hoc `AnalysisResult` (no `StockAlert` required), returns 202, spawns analysis
- [ ] `POST /api/analysis/{ticker}` returns 409 if already pending/running for that ticker
- [ ] `GET /api/analysis/{ticker}` returns all results for a ticker regardless of `stock_alert_id`
- [ ] `GET /api/analysis` returns all results across all tickers, unfiltered
- [ ] Existing `#9` routes (`/api/stockalerts/{id}/analyze`, `/api/stockalerts/{id}/analysis`) continue working unmodified

---

## [ ] Issue #42 — TradingAgents on Pi: LLM Provider Config, Report Migration & Storage Strategy

**Type:** ops / HITL
**Estimate:** ~2.5h
**Blocked by:** #13, #9

### What to build

1. Decide the LLM provider (OpenAI vs Anthropic) for the Pi's TradingAgents runs, and add the missing API key to the Pi's `.env`. Right now `.env` has no `OPENAI_API_KEY` — the provider TradingAgents defaults to when `TRADINGAGENTS_LLM_PROVIDER` is unset — so a run fails immediately trying to call the LLM. `settings.anthropic_api_key` already exists in `backend/app/core/config.py` but is dead code: never read anywhere, never forwarded into `_build_env()`'s subprocess env in `trading_agents.py`. If Anthropic is chosen, that field needs to actually get wired through (as `ANTHROPIC_API_KEY`) alongside setting `TRADINGAGENTS_LLM_PROVIDER=anthropic`.
2. Migrate previously-generated TradingAgents reports from the Mac's local TradingAgents clone over to the Pi, so analysis history isn't lost in the cutover.
3. Decide and implement a durable report storage strategy going forward. The Pi's local disk has different capacity/durability characteristics than the Mac's — decide whether reports should stay on the Pi's filesystem (`settings.tradingagents_results_dir`, currently `/opt/tradingagents/data`), get written to NAS-backed storage instead, or move into the DB. `AnalysisResult.result`/`report_path` already exist; clarify what `report_path` should point at once this is settled.

### Why (context)

Surfaced mid-`#13`, checking the actual runtime config before attempting step 8's real TradingAgents analyze run on the Pi — `.env` only has `FINNHUB_API_KEY`, no LLM key at all, so the run would have failed immediately. Digging into `_build_env()` also surfaced that `settings.anthropic_api_key` is defined but unused, meaning even adding an Anthropic key to `.env` wouldn't do anything without further wiring. Separately, moving primary compute from Mac to Pi raises questions `#13` never addressed: where existing generated reports go, and where future ones should durably live given the Pi's more limited local storage.

### Acceptance criteria

- [ ] LLM provider chosen, its API key present in the Pi's `.env`, and actually wired end-to-end — verified by a real `POST /api/stockalerts/{id}/analyze` completing `pending → running → done` on the Pi
- [ ] Previously-generated reports from the Mac are present and accessible from the Pi's deployment
- [ ] Report storage location decided and documented (Pi-local / NAS / DB), with `report_path` semantics consistent with that decision
- [ ] `#13`'s deferred step 8c (TradingAgents analyze smoke test) re-attempted and passing under this issue instead

---

## [ ] Issue #46 — Ticker-Relevant News on the Detail Page

**Type:** feat
**Estimate:** ~2h

### What to build

Add a news section to the ticker detail page (`market/[ticker]/page.tsx`, built in `#31`), sourced from Finnhub's `/company-news` REST endpoint — the same API this app already talks to for quotes (`FinnhubClient.get_price`) and history (`get_price_history`), no new external dependency.

**Plain REST, not the existing WebSocket — confirmed, not assumed.** The WS connection `FinnhubClient` already holds open only pushes `trade` messages (price ticks); news isn't part of that feed at this app's Finnhub tier, only available via the separate polling `/company-news` endpoint. Fits this app's own established polling-vs-push principle (`keynotes.md`) — a ticker's news doesn't arrive anywhere near tick frequency, so a plain fetch on page-load is the right transport, not something worth building push infra for. Also sidesteps a real scoping mismatch: the existing WS subscription is deliberately limited to `StockAlert`-backed tickers only (`#19`'s design decision), but the detail page can be visited for *any* ticker — a WS-based approach would need to extend that scoping rule for no real benefit.

Concretely:
- `FinnhubClient.get_company_news(ticker: str, days: int = 7) -> list[dict]` — same `_enabled` gate, try/except-and-log-empty-on-failure pattern as `get_price`/`get_price_history`; caps the returned list (e.g. 20 items) rather than returning Finnhub's full response.
- New backend route — no existing route file fits (`stock_alerts.py` is alert-CRUD only; there's no `market.py`/ticker-detail route file at all today). `GET /api/market/{ticker}/news` in a new `api/market.py`.
- Frontend: new card on the ticker detail page, same visual pattern as the existing `RecentActivityCard` — headline (links out to the source article), source name, relative timestamp. Fetched via `useSWR` on mount; a refresh interval is optional, not required, given how slowly this data actually changes.

**Deliberately narrow scope — noted, not solved here:** the ticker detail page's non-alert data (`detail`, logo color, etc.) is currently mocked (`lib/mock-market.ts`'s `getMarketDetail()`), not real. This issue only builds the news piece; it doesn't replace the rest of that mock data, even though the new `market.py` route file created here would be a natural future home for it too.

### Why (context)

Requested directly — user wants ticker-relevant news visible on the detail page while looking up a stock.

### Acceptance criteria

- [ ] Ticker detail page shows recent news for that ticker (headline, source, link, relative timestamp)
- [ ] Backend route returns real Finnhub company-news data, capped to a reasonable recent window
- [ ] Gracefully empty (not broken) when a ticker has no recent news, or the Finnhub call fails
- [ ] No new external dependency — reuses the existing `FinnhubClient`/`FINNHUB_API_KEY`
- [ ] `lib/mock-market.ts`'s other mocked detail data is untouched — this issue adds news only

---

## [ ] Issue #52 — Crate & Barrel Canada: Akamai Bot-Block on PatchrightScraper (KitchenAid Cold Brew Listing)

**Type:** fix / AFK
**Estimate:** ~1h (investigation-only estimate — real fix scope unknown until retested; could be $0 if it self-resolves, or open-ended if it needs real Akamai mitigation)
**Blocked by:** None
**Status:** reopened 2026-09-20 — closed as environmental that afternoon, recurred the same evening. Cause not isolated yet: a fingerprint verdict vs. a tight per-client rate limit (see the update at the end).

### What to build

Nothing yet — this issue exists to park an unresolved live debugging session, not to spec a fix. Two things surfaced that need a decision before further work:

**1. The actual failure, confirmed live.** `watch_items` listing for "KitchenAid 28oz Cold Brew Coffee Maker" / Crate & Barrel Canada (`crateandbarrel.ca`) showed `last_scrape_status = "error"` → product `"failed"`. Traced via `scheduler/jobs.py`'s warning log → no exception anywhere (`PatchrightScraper error for %s`, `patchright_scraper.py:242`, never fired) → root-caused to `_run_hierarchy` (`base.py:622-623`) returning `ScraperResult(status="error")` **silently** (no log, no exception) whenever the page loads but none of the 4 extraction methods (Shopify/JSON-LD/og:price/NEXT_DATA) find a price. A temporary diagnostic patch (see #4 below) captured the actual HTML the scraper received: Akamai's own "Access Denied" page, reference `18.45a71002.1789660259.a824f66f` — not a Cloudflare-style JS challenge (the existing `wait_for_function("document.title !== 'Just a moment...'")` handling at `patchright_scraper.py:230-234` is the wrong vendor for this), a hard edge-level deny.

**2. Ruled out: blanket IP block.** A real browser, on the same LAN/same public WAN IP as the Pi (confirmed physically on-site), loaded the identical URL fine. So Akamai isn't blocking the network — it's the automated request specifically (browser fingerprint, and/or per-URL request-velocity heuristics). Can't yet separate those two: this debugging session alone hit the exact same product URL ~6 times in under 3 hours, well above the app's normal 6h/4x-daily `poll_prices` cadence, which is itself a plausible trigger independent of any fingerprint issue.

**3. Lost the trail.** The original listing (id 21) was deleted mid-investigation and re-add was attempted with a cleaned URL (`srsltid` Google Shopping tracking param stripped) — got the same "URL could not be scraped by any available method" (`detect_scraper_type`, `router.py:73-86`, both `HTTPScraper` and `PatchrightScraper` errored). Rules out the tracking param as the cause. But `price_history`/logs for the original listing are gone (cascade delete), so there's no way to tell from history whether this predates today or started with today's testing.

**4. Temporary debug patch still live.** `patchright_scraper.py`'s `get_price()` currently dumps the raw HTML to `/tmp/scrape-debug-<hostname>.html` and logs a warning whenever `_run_hierarchy` returns `status="error"` with no exception — added this session purely to capture the Akamai page above. Needs a decision: revert outright, or keep a permanent lightweight version (e.g. log the page `<title>` only, not a full file dump) so the next silent scrape failure — for any retailer, not just this one — isn't another blind debugging session. **Resolved:** reverted in the "Drop: temp scraper debug patch" commit — the dump code no longer exists; the generalized logging need is tracked in #53.

### Why (context)

User-reported "failed" status on the watchlist (home-server, not local dev) for this specific product. Full session traced DB (`watch_items.last_scrape_status`) → app logs (`docker compose logs backend`) → live HTML capture, rather than guessing at a fix. Root cause is confirmed (Akamai deny), but *why* Akamai is denying this specific automated request is not yet isolated from *how much our own debugging today contributed*.

### Acceptance criteria

- [x] Re-add the Crate & Barrel Canada listing after a genuine cooldown (hours, untouched — no manual pokes), single clean attempt, to separate "standing block" from "today's request-velocity artifact" — retested 2026-09-20 (3 days after the block): added cleanly, `scraper_type=patchright`, `last_scrape_status=ok`, $139.95
- [ ] If still Access-Denied cold: decide whether to invest in Akamai-specific mitigation (referer header on `page.goto()`, per-domain request pacing/backoff, alternate egress) or mark this retailer unsupported for now — reopened: it recurred (see the update); this is now the live question
- [ ] If it resolves on its own: close as environmental, no code change needed for this retailer specifically — was closed as environmental, then recurred; superseded by the update
- [x] Decide fate of the temporary `/tmp` HTML-dump debug patch in `patchright_scraper.py` — revert, or keep a permanent lightweight version — reverted ("Drop: temp scraper debug patch" commit)
- [x] (Generalizable beyond this retailer) Consider always logging something identifying when `_run_hierarchy` hits its silent `status="error"` return (`base.py:622-623`) — today it's indistinguishable in logs from a timeout, a real exception, or any other failure mode, which is what made this investigation slower than it needed to be — shipped in #53 and deployed: this recurrence was diagnosed straight from the UI (`Akamai bot-block (access denied)`), no log-grepping
- [ ] Overnight check, hands-off: `last_scrape_status` for listing 24 after the next scheduled poll (~00:08 EDT / 04:08 UTC, 6h after the 22:08 UTC boot poll), with nothing else touching the listing — `ok` supports a recovery-window / per-client-allowance explanation; still denied means the block outlasts 6h or isn't rate-like
- [ ] Experiment E1 (same-IP Mac, after the overnight check so it can't muddy it): default Patchright fingerprint, then the same browser with a changed JS-visible identity (locale, timezone, viewport, DPR) ~3 min later — a pass on the second points at a fingerprint-keyed verdict; both denied means it isn't the JS fingerprint (TLS/IP-level, or a sticky flag)
- [ ] Experiment E2 (delayed repeat): default fingerprint again after several hours — how long a denial lasts
- [ ] Decide the mitigation from those results: per-domain minimum interval (pacing), fingerprint hardening (human-like mouse/scroll and a 5–10s dwell before reading, realistic desktop UA/platform, avoid software WebGL), or mark the retailer unsupported
- [ ] Label the interim Akamai page correctly: when nothing matches and the page is tiny with no `<title>`, report a specific reason (e.g. "page empty or unrecognized interstitial (possible bot-block)", with the byte count) instead of "no price found on page" (see the 2026-10-11 update)
- [ ] Decide whether to skip the startup scrape (`next_run_time=now`) for listings checked within the last few hours, so deploys stop spending bot-protected retailers' request allowance (see the 2026-10-11 update)

### First resolution (2026-09-20 afternoon) — superseded

*Superseded: it recurred the same evening — see the update below. Kept for the trail.*

Closed as environmental. A cold retest three days after the block succeeded: the listing added normally and scraped `ok` at $139.95 via the Patchright path (plain HTTP still fails first and falls back, same as before — Akamai 403s plain clients regardless). The `?srsltid=` referral param was not the cause: the clean URL was also blocked on 2026-09-17, and the original referral-URL listing had scraped successfully at least once before being blocked (its "Crate & Barrel Canada" name came from a real page's `og:site_name`).

Most likely cause is request velocity — the first failure preceded this session's debugging pokes, so the more probable source is the manual-rescrape testing for #51 just before (each click hits every listing; "rescrape all" allows a burst every 5 minutes). One data point can't prove it. **Reopen if it recurs** and run the same-IP experiment: Patchright on a Mac, direct product URL vs. homepage warm-up first, to separate a Linux/aarch64 fingerprint difference from a session warm-up need from outright automation detection. #53 will make a recurrence self-diagnosing (the UI will say "Akamai bot-block (access denied)" instead of a bare "Failed").


### Update — recurrence and same-IP probe (2026-09-20 evening)

**Recurrence.** Listing 24 failed again on the first poll after the Pi deploy: the boot poll, 22:08:24 UTC, 24s into the cycle. This was the first live confirmation of #53 — the UI showed `Akamai bot-block (access denied)` straight from `last_scrape_error`. The new container's logs hold exactly one C&B request and no manual polls in the window; the earlier attempt (the afternoon add, roughly 2h before) lives in the old container's logs, lost on recreate.

**Same-IP Mac probe** (scratch script, not in the repo — Patchright with real Chrome, a fresh profile each time, the app's own `_run_hierarchy` applied to the page):

| Time (local) | Attempt | Result |
|---|---|---|
| 18:21 | A: direct product URL | 200, real page, `ok`, $139.95 |
| 18:24 | B: homepage first, 6s pause, then the product URL | homepage 200; product **403 Access Denied** → `Akamai bot-block (access denied)` |

The detector also named a real Akamai deny page correctly.

**Ruled out:** a blanket IP ban (the Mac passed at 18:21, 13 minutes after the Pi was denied at 18:08 on the same public IP); homepage warm-up as a fix (the warm-up attempt was the denied one); the Pi's Linux/aarch64 build as the only cause (real Chrome on a Mac is denied on its second request too); the `?srsltid=` param (already excluded on Sep 17); cookie carry-over (B used a fresh profile).

**Pattern across every observation:** a client's first request in a while passes, and a second within minutes to hours is denied. The original listing scraped ok, then was blocked on later polls; the Sep 20 add (after three quiet days) passed and the boot poll about 2h later was denied; Mac A passed and B was denied 3 minutes later. That's three pass-then-deny pairs (about 1 in 8 by chance if the outcomes were independent coin flips) — suggestive, not proof.

**Correction to the first resolution:** it blamed request velocity at normal polling cadence and treated one success as closure. Two requests in about 2h is far below normal cadence, so that version was wrong as stated. What survives is that the block is keyed to the *client*, not the IP. Either (a) a fingerprint verdict: the first request is judged on network-level signals only, then the page's sensor script reports automation tells (CDP, no mouse events, software WebGL on the Pi) and marks the client — and we read the HTML and close the browser after it has already fired; or (b) a tight per-client rate limit. The observations can't yet tell (a) from (b).

**Extra requests we generate without thinking of them as polls:** the boot poll on every container start (`next_run_time=now`, so every deploy re-polls everything), manual rescrapes, and add-time probes.

**Mitigation options, by cause:** a fingerprint verdict → make the browser look and behave more human (an arms race, possibly only partly fixable on a headless Pi); a rate limit → a per-domain minimum interval for bot-protected retailers, so deploy boot-polls and manual rescrapes don't spend the allowance; neither → mark unsupported. Any change belongs in a retailer-scoped scraper registered in `RETAILER_MAP` (like Amazon/IKEA), so BestBuy and SSENSE — which pass today — can't regress.

### Update — recurrence after a deploy, misleading error message (2026-10-11)

**Symptom.** After a `git pull` and rebuild on the Pi, listing 24 failed with "no price found on page" instead of the Akamai message. The logs showed `extractor=none status=error ... currency_source=default` for the URL and no exception.

**Diagnosis (one capture, no repeat requests).** A standalone Patchright script loaded the product URL once and read the page twice, at `domcontentloaded` (what production reads) and 6s later on the same page:

| Snapshot | Size | Title | Extraction result |
|---|---|---|---|
| `domcontentloaded` | 2,833 bytes | none | `no price found on page` |
| +6s | 663 bytes | `Access Denied` | `Akamai bot-block (access denied)` |

So this is the same Akamai deny as above, not a regression from that day's scraper changes. The page the scraper receives first is a small untitled interim page that Akamai's script then replaces with the deny, and `_detect_bot_block` (it needs the `Access Denied` title) never sees it. That is why the UI said "no price found" rather than naming the block. It also fits the pass-then-deny pattern: the boot poll after the rebuild was the first request in a while, and the capture was the second.

**Recommendations (not started — revisit with the rest of this issue):**

1. **Fix the error message.** The cheap, standalone part: treat a tiny, untitled page with no price as a likely interstitial and say so in `last_scrape_error`, with the byte count. It does not make the scrape succeed; it keeps the failure readable from the UI as #53 intended. Could also be done by waiting a few seconds and re-reading before classifying, at the cost of slower failing scrapes.
2. **Skip the startup scrape for recently checked listings.** Every container start polls everything (`next_run_time=now`), so every deploy spends a bot-protected retailer's allowance, and the first request after it is the one that gets denied. Skipping listings checked within the last few hours helps every protected retailer, not only this one, but it changes polling behavior, so it needs a decision.
3. **Keep the mitigation options above** (per-domain minimum interval, fingerprint hardening, or mark unsupported) as the real fix once E1/E2 say which cause it is.
4. **Don't scrape this listing by hand while it is denied.** Manual rescrapes and diagnostic captures count as extra requests; this one capture was a deliberate single request.
---

## [ ] Issue #55 — Shared Domain Exception Type for Route-Layer Error Handling (Optional, Speculative)

**Type:** refactor / AFK
**Estimate:** ~1h (just the extraction + one call site migrated, if picked up)
**Blocked by:** None
**Status:** optional — not scheduled, no Recommended Work Order slot. Revisit only once a second real call site wants it (rule of three); don't build ahead of that.

### What to build

Surfaced while planning #33: `app/services/ledger_errors.py`'s `LedgerImportError` (code + message + details, raised by the pure parser/planner/positions functions, caught once at the `api/activities.py` route boundary and turned into an `HTTPException`) is a clean small pattern. The question was whether to generalize it into a shared base other parts of the app inherit from.

**Conclusion from that discussion: not the scraper.** `app/api/items.py`'s `_resolve_one` and `app/scheduler/jobs.py`'s `_bounded_process_item` are explicitly documented "never raises" — both run per-item inside `asyncio.gather()` batches, and without `return_exceptions=True` a single raised exception cancels every other in-flight item in that batch. The scraper's `ScraperResult.error_reason: str | None` (result object, not exception) and `_describe_exception` exist specifically to keep failures from ever propagating as raises. Forcing scraper errors into an exception hierarchy would break that isolation — a good, deliberate design, not something to unwind.

**The more plausible candidate is `items.py`'s own route bodies**, which raise `HTTPException` inline with hardcoded duplicate strings — `"An item with this URL already exists"` appears 4 separate times, `"Product not found"` / `"Listing not found"` each appear more than once. A shared `NotFoundError` / `DuplicateURLError`-style domain exception, mapped to `HTTPException` at one place (mirroring `LedgerImportError`'s pattern), could remove that duplication in a request-per-call, all-or-nothing route — the same shape #33's import already fits, unlike the scraper's per-item batch.

### Why (context)

Genuinely optional: there's currently exactly one real consumer of this pattern (#33's ledger import). Generalizing now would mean guessing the abstraction's shape (is `details` always a dict? does every domain need a `code`?) against zero evidence from a second real caller — the classic premature-abstraction trap. Logged here so the idea isn't lost, not because it's committed work.

### Acceptance criteria (if picked up)

- [ ] Confirm at least 2 real call sites in `items.py` (or elsewhere) would collapse into fewer lines/less duplication before starting — if not, close as won't-do
- [ ] Shared exception type extracted (or `LedgerImportError` promoted/renamed) with a single `except` → `HTTPException` mapping point per router
- [ ] Scraper/scheduler code is explicitly *not* touched — their result-object pattern stays as-is
- [ ] No behavior change to any existing route response (status code, `detail` shape)

---

## [ ] Issue #58 — Uniqlo Scraper Fails: Diagnose and Fix

**Type:** fix / AFK
**Estimate:** ~2h (diagnosis first; the fix estimate depends on the finding)
**Blocked by:** None (related: #52 — the same bot-block failure class; #53 — its persisted `last_scrape_error` is the first place to look)

### What to build

Uniqlo listings don't scrape, and none of the extraction strategies we've defined and explored work on them (JSON-LD, OpenGraph, Shopify, Next.js `__NEXT_DATA__`, the generic hierarchy). Either the page is a different shape than any of those, or it is bot-blocked like #52.

1. **Diagnose first.** Read the listing's `last_scrape_error` (#53) and capture the raw HTML the scraper actually receives, via `HTTPScraper` and via `PatchrightScraper`. Determine whether it is a bot-block (Akamai, Cloudflare or similar), a client-rendered price that needs the browser to wait, or a price served from a separate API call (like IKEA's fragment endpoint in #54).
2. **Then fix**, most likely one of:
   - a dedicated scraper registered in `RETAILER_MAP` (strict, no fallback, same convention as `IKEAScraper` and `AmazonCAScraper`), if the price comes from an internal endpoint;
   - a selector or wait-condition entry, if it's client-rendered;
   - or a documented won't-fix, with the reason recorded in this issue, if it's a bot-block that's unfixable at this app's scale (the same conclusion as #52).

### Why (context)

Reported: adding a Uniqlo URL fails, and the retailers that already have explicit handling don't apply.

### Acceptance criteria

- [ ] Root cause identified and written into this issue (bot-block, client-rendered or API-sourced), with evidence
- [ ] Either a real Uniqlo listing scrapes to the correct price, live-verified, **or** a documented won't-fix
- [ ] If a fix ships: regression fixture and test in `tests/scraper/`
- [ ] A failure still surfaces a specific `last_scrape_error`, not the generic "no price found on page"

---

## [ ] Issue #59 — Manual Scrape: Live Sheet Refresh + Completion Toast

**Type:** fix / AFK
**Estimate:** ~2h
**Blocked by:** None (related: #51 — the manual scrape buttons; #36 — SSE live updates)

### What to build

Two symptoms of one gap in #51's manual scrape flow: the UI has no signal that a manual scrape has **finished**. Root cause not yet verified; confirm before fixing.

1. **Sheet panel doesn't refresh.** After a manual scrape from the button, the price change and the price-history chart in the side-panel detail sheet don't update. The table row may update while the open sheet holds a stale snapshot, or the SWR cache isn't revalidated on completion. Find which one it is, and make the open sheet reflect the new price, status and chart data as soon as the scrape lands.
2. **Completion toast never appears.** The button shows a "scraping" toast, but nothing follows on success (and, worth checking, on failure). Show a success toast on completion. On failure, show one carrying the `last_scrape_error` reason (#53).

Fix them together: whatever signals "scrape finished" (await the request, the SSE event, or a revalidate) should drive both the toast and the sheet refresh.

### Why (context)

Reported live: the manual scrape appears to do nothing, because the user has to close and reopen the sheet, or reload, to see the result.

### Acceptance criteria

- [ ] Root cause of the stale sheet identified and noted here
- [ ] After a manual scrape (per-item and global), the open sheet's price, status and chart update without closing or reloading
- [ ] The "scraping" toast is replaced by a success toast on completion, and by an error toast with the reason on failure
- [ ] The global "scrape all" button behaves the same: one completion toast, not one per item
- [ ] No regression to the SSE live updates (#36)

---

## [ ] Issue #65 — Amazon: Track a Used Offer as a Separate Listing

**Type:** feat / AFK
**Estimate:** ~4h
**Blocked by:** #60 (done)

### What to build

#60 made the new price the only tracked price and shows a used offer as information (`Listing.used_price`). This issue lets the user **opt in to tracking a used offer as its own listing** when a used price is genuinely what they want to watch (the "bargain" case).

- **Condition marker on `Listing`:** `condition: "new" | "used"`, default `"new"`, migration `0021` applied locally and on the Pi.
- **Adding a used variant:** a way in the UI to add a used-condition listing of the same product (the data model already has one price per listing, and the Product/Listing split from #24 fits "same product, different condition").
- **Scraper:** for a used listing, `AmazonCAScraper` reports the used offer's price as the listing's price (`"ok"`) and `"oos"` when no used offer exists. Sources seen in real markup: the used-only box (`#usedBuySection .offer-price`, condition `Used: Very Good` in `#usedbuyBox strong`, seller) and, on a both-offers page, the used accordion row (`#usedAccordionRow .apex-pricetopay-value .a-offscreen`, caption "Used – Like New"). Reuse #60's page-state checks and its fixtures.
- **UI:** label the condition wherever an Amazon listing is shown.

**Design questions to settle first (grill before planning):**
- `Listing.url` is unique and `items.py` dedups on it (IntegrityError becomes a 409), so a used listing of the same ASIN needs a different key (e.g. unique on `(url, condition)`, which changes the constraint) or a marker the dedup understands.
- A product's alert comparison takes the cheapest `ok` listing. A used listing must not silently win it and fire a "price drop" for what the user considers a different item. Probably exclude used listings from the product-level comparison, or give them their own target.
- Whether `used_price` info from #60 stays for new listings once a used listing exists.

### Why (context)

The user rarely buys used, except as a bargain. #60 keeps used offers out of the tracked price; this lets the user ask to follow one deliberately.

### Acceptance criteria

- [ ] `Listing.condition` (`new` default) persists via a migration applied locally and on the Pi
- [ ] A used-condition listing of the same product can be added and tracked separately, with its own price history
- [ ] A used listing never causes a false price drop for the new item
- [ ] The UI labels the condition where an Amazon listing is shown
- [ ] Test coverage with #60's fixtures (used-only box and both-offers page)

### Known limitations

- Depends on Amazon's markup, as #60 does.

---

## [ ] Issue #69 — Real Quote & Stats on the Ticker Detail Page (Replace `mock-market.ts`)

**Type:** feat / AFK
**Estimate:** ~4h *(rough; to be re-estimated when planned)*
**Blocked by:** #19 (reuses its `PriceService` cache)

### What to build

`/market/[ticker]` renders real alerts but **mock market data**: `getMarketDetail()` in `frontend/src/lib/mock-market.ts` supplies the price, stats, financials and about text. #31 is marked done, but no backend market routes exist (`backend/app` has no `api/market.py` and no `get_market_details`), so the page still shows invented numbers for any ticker. Found while planning #19.

- Backend `app/api/market.py`: `GET /api/market/{ticker}/details` — current price and currency, open/high/low/volume, 52-week range, market cap, shares outstanding, P/E, exchange, dividend fields (when present) and the company description. Sourced from yfinance (consistent with #30), priced through #19's `PriceService` so the 15s cache and `stale`/`currency_mismatch` handling apply here too.
- Frontend: replace `getMarketDetail()` on `/market/[ticker]` with a 30s SWR call; keep the mock only for the Popular Assets carousel until #30.
- #46 (news) and #10.6 (`/api/market/quotes`) are planned to add to the same `market.py` file.

### Why (context)

#19 makes Holdings rows real, but each row links to `/market/{ticker}`, whose detail panel is still mock. #46 deliberately kept its scope to news and left this gap open.

### Acceptance criteria

- [ ] `GET /api/market/{ticker}/details` returns real price, stats and about text for a US and a CAD (`.TO`) ticker
- [ ] The price goes through `PriceService` — no second, uncached quote path
- [ ] `/market/[ticker]` shows no values from `mock-market.ts`; an unknown ticker shows a clear not-found state
- [ ] Dividend panel appears only when dividend data exists

---

## [ ] Issue #70 — One Lifecycle Pattern for Backend Services (Move `synology_client` Into `lifespan`)

**Type:** refactor / AFK
**Estimate:** ~1h *(rough; to be re-estimated when planned)*
**Blocked by:** none (#19 introduces the target pattern for `PriceService`)

### What to build

Backend services are wired two different ways today:

| | `synology_client` | `FinnhubClient`, `PriceService` (#19) |
|---|---|---|
| Created | At import time, bottom of `services/synology.py` (`synology_client = SynologyClient()`) | In `lifespan` (`main.py`), stored on `app.state` |
| Reached by | `from app.services.synology import synology_client` (used directly in `api/system.py`) | `request.app.state.<name>` through a dependency |
| Cleanup | `await synology_client.close()` in `lifespan` shutdown | `await <name>.stop()` in `lifespan` shutdown |

`FinnhubClient` and `PriceService` have to be built in `lifespan` because their constructors need objects that only exist at startup (the event queue, the Finnhub client). `SynologyClient` takes no arguments, so nothing forced it either way; it is the odd one out.

- Create `SynologyClient()` in `lifespan`, store it as `app.state.synology`, keep the existing `close()` in shutdown.
- Add a `get_synology_client(request)` dependency and use it in `api/system.py` instead of the module import.
- Delete the module-level `synology_client` instance (keep the class).
- Update tests that patch `app.api.system.synology_client` to override the dependency instead.
- Write down the chosen pattern (construct in `lifespan`, expose through `app.state` and a `Depends` getter) in `.doc/architecture.md` so new services follow it.

### Why (context)

Raised while wiring `PriceService` in #19: the two shapes are easy to mix up, and the import-time singleton is the harder one to test (state survives across tests, and the patch target is the importing module's name). Nothing is broken today; this is consistency and testability only.

### Acceptance criteria

- [ ] No service instance is created at import time (`settings` and `app` excepted)
- [ ] `/api/system` reads Synology through `app.state` and a dependency; behavior unchanged
- [ ] `SynologyClient.close()` still runs on shutdown
- [ ] Synology and system tests pass against the dependency override
- [ ] The service wiring pattern is documented in `architecture.md`

---

## [ ] Issue #71 — Log Which Scraper + Extraction Tier Actually Ran Per Scrape

**Type:** fix / AFK
**Estimate:** ~2h *(rough; to be re-estimated when planned)*
**Blocked by:** none

RetailerRouter.get_price(url)
  → muji.ca not in RETAILER_MAP → generic path
  → HTTPScraper (or PatchrightScraper, if HTTPScraper errored that poll)
      → BaseScraper._run_hierarchy(html, url)
          1. _extract_shopify(html, url)       ← tried FIRST, always
             (ignores `html` — makes its OWN httpx call to {handle}.js,
              matches ?variant= against the real variants list)
             if this returns a result → DONE, nothing below ever runs
          2. _extract_jsonld(soup)             ← only reached if step 1 was None
             takes the FIRST <script type="application/ld+json"> with
             a Product+offers → returns immediately, no second look
          3. _extract_og_price(soup)           ← only if 1 AND 2 both None
          4. next_data / rsc_flight tiers      ← always attempted, but only
             override an existing result if "scoped AND strictly cheaper"

### What to build

Today nothing in the scraper stack logs which scraper class (`HTTPScraper` vs `PatchrightScraper`) actually served a given poll, or distinguishes a correct extraction from a wrong-but-plausible one on the same success path:

- `router.py`'s `RetailerRouter.get_price()` (`router.py:64-76`) silently escalates from `HTTPScraper` to `PatchrightScraper` on `status == "error"` — no log line marks that this happened.
- `_run_hierarchy()`'s one per-scrape log line (`base.py:858`, INFO) logs `extractor=%s status=%s price=%s currency=%s currency_source=%s url=%s` — names which extraction tier won (`shopify`/`jsonld`/`og_price`/`next_data`/`rsc_flight`/`none`), but nothing identifies which scraper class called it, and a wrong-but-plausible result logs identically to a correct one (`status=ok`, no warning).
- `_shopify_fetch()` (`base.py:586-636`) swallows every exception from both the `.js` and `.json` Ajax endpoints into a bare `return None` — no `exc_info`, no message. The only breadcrumb is one `_log.info("Shopify .js gave no result for %s, trying .json", url)` (`base.py:583`) if `.js` fails before `.json` is tried; nothing at all if `.json` then also fails.
- Neither `http_scraper.py` nor `patchright_scraper.py` logs anything on a successful run — only on a total, scraper-ending exception (`http_scraper.py:23`, `patchright_scraper.py:243`).

Net effect: there's currently no way to answer "which scraper ran, and which extraction method produced this price" from logs alone.

- Add scraper-class identity to the one shared log line in `_run_hierarchy()` (`base.py:858`) — pass it down from `HTTPScraper.get_price()`/`PatchrightScraper.get_price()` so the single INFO line reads `scraper=http extractor=shopify status=ok price=11.9 ...` (or `scraper=patchright ...`).
- Log the `HTTPScraper` → `PatchrightScraper` escalation in `router.py:64-76` — name the URL and why (the HTTPScraper result's `status`/`error_reason`).
- Give `_shopify_fetch()`'s failure path a real log line (exception type or HTTP status) when both `.js` and `.json` come up empty — mirror this file's existing `_describe_exception` pattern instead of a bare swallowed `None`.

### Why (context)

Surfaced while diagnosing a MUJI listing (`watch_items.id=42`) that recorded the wrong variant's price — the "Thick" URL's `last_price` matched the "Thin" variant instead. Root-caused by direct testing against the live site, not logs, since none existed: MUJI's page ships two conflicting `Product` JSON-LD blocks (a stale one from what looks like a reviews-app widget, and the theme's own correct one), and `_extract_jsonld()`'s first-match-wins logic picks the wrong one whenever the normally-reliable Shopify API tier fails to produce a price first. Confirming that this is actually what happened required eliminating every other path by hand; a log line naming the scraper and extraction tier would have answered it directly. Filed separately from the `_extract_jsonld()` hardening fix itself — same investigation, different fix, pure observability with no behavior change, should land independently.

### Acceptance criteria

- [ ] `base.py:858`'s per-scrape log line includes which scraper class ran (`http` or `patchright`)
- [ ] `router.py`'s `HTTPScraper` → `PatchrightScraper` escalation is logged, including the status/error_reason that triggered it
- [ ] `_shopify_fetch()` logs a real reason (exception type or status code) when both `.js` and `.json` fail, instead of a silently swallowed `None`
- [ ] No change to `ScraperResult`'s shape or to any extraction logic — logging only
- [ ] Verified live: trigger a poll for any Shopify-backed listing and confirm the log line names both the scraper class and the winning extraction tier

---

## [ ] Issue #72 — Group the API in Swagger UI: Tags per Router, Prefix Aligned to the Tag

**Type:** refactor / AFK
**Estimate:** ~2h *(rough; to be re-estimated when planned. The tags part alone is ~30 min; the prefix part is the larger share)*
**Blocked by:** none (#19 adds the `positions` router but does not depend on this)

### What to build

Swagger UI (`/docs`) shows every route in one flat **default** section, because no router sets a tag. A prefix does not fix that: it only changes the URL. Grouping needs tags. This issue does both and keeps them consistent, so a route's tag, its URL prefix and its router file name all line up.

Today every router is a bare `APIRouter()` and each handler writes its full path:

| Router file | Paths today |
|---|---|
| `activities.py` | `/api/activities`, `/api/activities/import` |
| `analysis.py` | `/api/analysis/tradingagents/{update,version}` |
| `events.py` | `/api/events/stream` |
| `fx.py` | `/api/fx-rates` |
| `health.py` | `/api/health` |
| `items.py` | `/api/items`, `/api/items/{product_id}/...` (listings, poll, history) |
| `poll.py` | `/api/poll/{prices,stocks}` |
| `positions.py` (#19) | `/api/positions`, `/api/portfolio/summary` |
| `stock_alerts.py` | `/api/stockalerts/...` (file is `stock_alerts`, URL is `stockalerts`) |
| `system.py` | `/api/system/storage` |

- **Tags:** give each router a tag, set once in `main.py` (`include_router(..., tags=[...])`) so the router files don't change. Optionally add `openapi_tags=[...]` to `FastAPI(...)` for section order and a one-line description per tag.
- **Prefix:** move the shared path stem into `APIRouter(prefix=...)` so it matches the tag, and drop it from each decorator. The exact tag names and prefixes are **to be decided by the issue owner** before planning. Known mismatches to settle: `stockalerts` vs `stock_alerts`, `fx-rates` vs `fx`, and `positions` + `portfolio/summary` sharing one prefix (or becoming one `portfolio` tag with `activities`).
- **Callers move with the prefix.** Any renamed URL has to change in the Next proxy (`frontend/src/app/api/proxy/...`, including the explicit `activities/import` and `events/stream` handlers), the `frontend/src/lib/api/*` fetchers, `use-listing-history.ts`, `sse-leader.ts`, and every test that hits a path. The tags part has no such cost; only a changed URL does.
- Add a test that reads `/openapi.json` and fails if any operation has no tag, so a future router can't skip it.

### Why (context)

Raised while setting up Swagger access for #19: every route lands in one **default** list, which gets hard to scan as the API grows (29 routes across 10 routers by now). Prefix and tag were discussed together; tags alone fix the Swagger view, and aligning the prefix makes the URL layout match what Swagger shows. The prefix half is a breaking URL change for the frontend, so it's worth deciding the names first and landing it as one change with its callers.

### Acceptance criteria

- [ ] Every operation in `/openapi.json` has a tag; `/docs` shows one section per tag instead of a single **default**
- [ ] Router `prefix` matches its tag, and the full path is no longer repeated in each decorator
- [ ] Frontend proxy, fetchers and SSE/history hooks use the new paths; no remaining reference to a removed path (checked by grep)
- [ ] Backend and frontend tests updated to the new paths and pass; `npx tsc --noEmit` clean
- [ ] `/api/health` stays open and every other router still sits behind `verify_api_key` (existing real-`app` 401 tests pass)
- [ ] A test asserts no operation is left untagged
- [ ] Verified live (user): the UI still loads Watchlist, Portfolio, Activities import and the SSE stream after the rename

---

## [ ] Issue #73 — Portfolio Page: Let the Holdings and Watchlist Tiles Fill the Viewport

**Type:** style / AFK
**Estimate:** ~0.5h *(rough; to be re-estimated when planned)*
**Blocked by:** none (#19 builds the Holdings tile this applies to)

### What to build

On `/portfolio` the Holdings and Watchlist tiles at the bottom are only as tall as their rows. With a few holdings the page ends part-way down the screen, leaving an empty band under the tiles. Make the tiles stretch to the bottom of the viewport.

- `app/layout.tsx`: make `<body>` a flex column with `min-h-screen`, so `<main>` can take the height left under the nav. **This is global**: it applies to every page, which is why it was kept out of #19.
- `portfolio/page.tsx`: `flex-1` on `<main>`, on the bottom section, and on each tile's list panel. The tiles are already a flex row, so they stay equal in height, and the rows stay at the top of the panel.
- Use `min-h-screen`, not a fixed height: a list longer than the screen keeps scrolling the page. A fixed-viewport layout with each list scrolling inside its tile is the alternative; the issue owner decides.
- Check the other pages (`/`, `/wishlist`, `/market/[ticker]`) still look right after the `<body>` change.

### Why (context)

Raised while building #19's Holdings tile, which can have 1 to 20 rows: the page height depends on the data. #19 left it out because the `<body>` change affects every page and wants its own visual check.

### Acceptance criteria

- [ ] With one holding, or none (empty state), the Holdings and Watchlist tiles reach the bottom of the viewport
- [ ] A list longer than the viewport scrolls the page with no clipped rows
- [ ] The other pages render as before (checked by the user in the browser)

---

## [ ] Issue #75 — Small-Model Fallback Tiers for Unmapped Domains (DOM-Price-Table + JSON-Key-Table)

**Type:** feat / AFK
**Estimate:** ~6h
**Blocked by:** None (related: #50 — NEXT_DATA/RSC tiers this builds on, #68 — oos/price keeping behavior these new tiers must preserve)

### What to build

Today an unmapped domain that doesn't match any tier in `_run_hierarchy()` (`base.py:744` — Shopify API, JSON-LD, og-meta, `__NEXT_DATA__`, RSC/Flight) just returns `status: "error"`. No LLM anywhere in the scraper path currently (verified by grep). Add two new fallback tiers, both built on the same small pattern (inspired by TypeSafe's Jev — a small model picking a row from a harness-built table, never generating a selector or touching the DOM/JSON directly):

**Shared pattern ("harness table → model picks index → harness resolves"):**
1. Harness (plain code) scans the already-fetched page content and builds a small table of candidates (capped rows), computing all disambiguating signals itself — no model involvement in this step.
2. A small/cheap model call (our own choice of model — **not** TypeSafe's hosted Jev API, which would ship our page content to their servers) sees only the reduced table and returns one row index. No free text, no selector, no code.
3. Harness maps the index back to the real node/key it already holds, extracts the value with existing parsing code (currency/Decimal parser, etc).
4. Result is cached per domain (same pattern as `detect_scraper_type()` caching on `Listing`, `router.py:79`) so the model runs once per new domain, not on every poll.

**Tier A — DOM-price-table (last resort, no structured data found at all):**
- Harness regex-scans rendered text for price-shaped candidates (`[$€£]\s?\d[\d,.]*`), builds table columns: `nearby_title`, `title_match` (fuzzy match against stored `Listing.name`/URL slug, computed deterministically), `repeated_block` (flags candidates sitting in a ≥3x repeated sibling pattern — catches "related items" grids), `strikethrough`/`was_price` styling, DOM position.
- Pre-filter deterministically before the model ever sees the table: drop `repeated_block: true` rows unless that would empty the table.
- Model picks the remaining row.

**Tier B — JSON-key-table (structured blob found, but field names unseen):**
- Triggers when `__NEXT_DATA__`/RSC chunks are found (same parsing already in `base.py`) but none of `_PRICE_KEY_PRIORITY` (line 194) match inside the node `_find_node_by_id` (line 233) already scoped to the right product.
- Harness flattens that node's leaf key/value pairs where the value looks numeric, builds table: `{idx, key_name, sample_value}`.
- Model picks which key is the current payable price.
- Static `_PRICE_KEY_PRIORITY`/`_ID_KEY_CANDIDATES` tuples stay as-is and are tried first — this tier only plugs the gap for genuinely new field names, doesn't replace the deterministic/test-pinned path.

**Placement:** both tiers live once inside the shared `_run_hierarchy()` in `base.py`, so `HTTPScraper` and `PatchrightScraper` both get them for free (they already funnel into the same function regardless of fetch method). `AmazonCAScraper` overrides `get_price()` entirely and is out of scope — it's a mapped retailer, doesn't need the unmapped-domain fallback.

### Why (context)

Grew out of a design discussion about TypeSafe's Jev (small-table-driven browser-nav model) and whether the same "constrained table, not free-form generation" trick applies to our price-scraping gap: genuinely unmapped domains currently just error out with no fallback beyond the generic heuristic hierarchy. The core idea transfers (small model, narrow structured input, harness owns all DOM/JSON mechanics and the actual mutation/extraction) even though the problem shape differs (single-page value read, not multi-step UI navigation) — so no need for Jev's full loop (CLICK/TYPE_TEXT/SCROLL/DONE/BLOCKED), just the one-shot "pick the right row" step.

### Acceptance criteria

- [ ] Tier A and Tier B added to `_run_hierarchy()`, only invoked after all existing deterministic tiers miss
- [ ] Both tiers reachable from `HTTPScraper` and `PatchrightScraper` without per-scraper wiring
- [ ] Model call scoped to a small, capped table — never raw HTML, never the full JSON blob, never asked to output a selector/string/code
- [ ] `repeated_block` pre-filter correctly drops "related/recommended items" candidates in Tier A on a known multi-item test fixture
- [ ] Tier B only triggers when a structured blob exists but none of the static priority keys match; static tuples remain the first-tried, unchanged path
- [ ] Resolved domain/key result cached (e.g. on `Listing`) so the model is called at most once per new domain under normal operation
- [ ] `AmazonCAScraper` and all currently-mapped retailers are unaffected
- [ ] Existing `oos`/price-keeping behavior (#68) preserved through both new tiers
- [ ] Test fixtures for at least one synthetic "unmapped domain with related-items grid" and one synthetic "new JSON price field name" case
- [ ] Model-picker call sits behind an injectable seam (plain callable), so tests exercise harness resolve-by-index logic with a stubbed picker returning a fixed index — no real model call in the `pytest` suite, same as `respx` stubs HTTP today
- [ ] A small (~10-20) hand-curated list of real unmapped domains with known-correct expected prices, run manually/periodically against the real model (not part of CI) as an accuracy sanity check when the prompt or model changes — documented alongside the fixtures, not graded pass/fail in the automated suite

### Known limitations

- Not test-pinned the way the static lists are: a wrong model pick on a new site's first encounter isn't caught by a fixture the way a static-list miss is — needs monitoring/alerting on first-seen-domain outcomes, not just silent trust.
- Adds latency and a model-call cost on a domain's first scrape (one-time, given caching); still a net-new cost line versus today's zero-LLM pipeline.
- Doesn't help if the price itself requires further page interaction (e.g. selecting a variant/size before a price appears) — still a single-page read, not Jev's multi-step nav loop; out of scope here.

---

## [ ] Issue #76 — Real Allocation Donut & Growth Rate on /portfolio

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

- [ ] Donut's categories and values come from real holdings data, not `allocationData`
- [ ] "Growth Rate" has a defined, documented formula and is no longer a hardcoded `"36%"`
- [ ] No mock data remains in the donut/growth-rate section of `/portfolio`

---

## [ ] Issue #77 — Manual GIC Entry (Principal, Rate, Term)

**Type:** feat / AFK
**Estimate:** ~4h (rough; to be re-estimated when planned)
**Blocked by:** None (soft: #76 — the allocation donut this would feed into)

### What to build

A GIC (Guaranteed Investment Certificate) isn't traded on any exchange — no ticker, no live price, fixed principal and a known interest rate over a fixed term. It can't go through the existing `Activity`-ledger/Wealthsimple-CSV pipeline the way a stock trade does: nobody has ever seen what (if anything) Wealthsimple's export puts in a row for one, so parsing one out of a format that's never been observed would be guessing, not engineering. Manual entry sidesteps that entirely.

- A small new model (e.g. `GicHolding`: principal, rate, currency, start date, maturity date, account) — a second, parallel data source alongside the Activity ledger, not a new `Activity` row type.
- A simple accrual formula (principal + interest accrued on the known schedule, as of any given date) computes "current value" — no price service, no polling, no upstream API call of any kind, since the payout is known in advance by contract.
- A small manual-entry UI (a form: principal, rate, start/maturity date, currency) — this is the "planned only for manual enter" part; no CSV/import path.
- Wires into `/api/portfolio/summary` (adds to `cash_cad`-adjacent totals or its own line) and #76's allocation donut (a real `GIC` category, finally computable) once this exists.

### Why (context)

Raised 2026-11-17 while discussing #76's `GIC` gap — the donut's mock had a `GIC` slice that was dropped for #76 because no real GIC data or classification rule exists anywhere in the system. This issue is that classification rule and the entry point for the data, split out on its own rather than bundled into #76 since it's a genuinely separate, bigger piece of work (new model, new UI, an accrual formula) with nothing to design against until this issue defines it.

### Acceptance criteria

- [ ] A GIC can be entered manually (principal, rate, currency, start date, maturity date) and persists
- [ ] Its current value on any date is computed from the accrual formula, not fetched from any price source
- [ ] `/api/portfolio/summary` and #76's donut both reflect a real GIC once one exists, with no change needed to either's own code (the donut's `GIC` category just stops being permanently empty)
- [ ] A GIC past its maturity date is handled explicitly (matured value, not still accruing) rather than silently continuing to compound
