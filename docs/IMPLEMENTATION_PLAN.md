
# ParkSmart — Implementation Plan

> **Companion to:** [MASTER_PLAN.md](./MASTER_PLAN.md)
> **Scope:** MVP Backend & Data Layer
> **Status:** In Progress
> **Last Updated:** 2026-05-25

---

## Overview

This document is the execution guide for building ParkSmart's backend and data layer. It breaks the MVP into ordered milestones with clear scope, tasks, and acceptance criteria.

**Strategic context** (market, architecture, monetization) lives in `MASTER_PLAN.md`. This plan focuses on *what to build, in what order, and how to know it's done*.

### Revised MVP Scope

**Building now:**
- Backend API (search, compare, carpark detail)
- Rate calculation engine (all SG parking rate patterns)
- Database with PostGIS geospatial indexing
- Data ingestion pipeline (LTA DataMall, rate sync)
- Seed data for ~100 CBD carparks (depth over breadth)
- Anonymous search flow (no auth required for core features)

**Explicitly deferred:**
- ERP calculation — post-MVP (core value prop works without it)
- Mobile app — next phase, after backend is stable
- Auth/user accounts — saved locations work via device key initially
- Premium subscription — post-launch
- EV charger data — Phase 2
- Crowdsourced reports — Phase 2
- Predictive availability — Phase 2
- Multi-language support — Phase 2

### Key Technical Decisions

| Decision | Choice | Rationale |
|---|---|---|
| Monorepo | **Turborepo** | Lighter than Nx, sufficient for 3-person team |
| Backend framework | **Fastify** (Node.js 20 LTS) | Fastest Node framework, built-in schema validation |
| Language | **TypeScript** (strict mode) | Type safety for complex rate logic |
| ORM | **Drizzle ORM** | Type-safe, lightweight, excellent PostGIS support |
| Validation | **Zod** | Runtime validation, composable, great TS inference |
| Database | **PostgreSQL 16 + PostGIS 3** | Native geospatial indexing, JSON columns for flexible rates |
| Cache/Queue | **Redis 7 + BullMQ** | Search result caching + scheduled ingestion jobs |
| Local dev | **Docker Compose** | Isolated PG + Redis, matches production |
| Maps | **Mapbox** (Directions API) | Walking distances for top destinations; generous free tier |

---

## Milestone 1: Project Scaffold

**Goal:** Working monorepo with backend server, local database, and Redis running.

### Tasks

1. Initialize Turborepo monorepo at project root
2. Create `apps/api` package — Fastify app with TypeScript
3. Create `packages/shared` package — shared types and constants
4. Add root `tsconfig.json` with strict mode, path aliases
5. Add ESLint + Prettier config (root-level, shared by all packages)
6. Create `docker-compose.yml` with:
   - PostgreSQL 16 + PostGIS 3 (port 5432, with health check)
   - Redis 7 (port 6379, with health check)
7. Create `.env.example` with all connection strings
8. Add `turbo.json` pipeline config (`dev`, `build`, `lint`, `test`)
9. Verify `pnpm install` + `turbo dev` starts the API server
10. Verify `docker compose up` brings up PG and Redis

### Acceptance Criteria

- [ ] `docker compose up -d` starts PostgreSQL and Redis with health checks passing
- [ ] `pnpm install` succeeds with no errors
- [ ] `turbo dev` starts the Fastify server on port 3000
- [ ] `GET /health` returns `200 OK` with JSON `{ status: "ok" }`
- [ ] `turbo lint` runs ESLint across all packages with zero errors
- [ ] `turbo build` compiles TypeScript with zero errors

### File Structure (after this milestone)

```
parking-app/
├── docker-compose.yml
├── turbo.json
├── package.json
├── pnpm-workspace.yaml
├── tsconfig.json
├── .eslintrc.cjs
├── .prettierrc
├── .env.example
├── .gitignore
├── apps/
│   └── api/
│       ├── package.json
│       ├── tsconfig.json
│       └── src/
│           └── index.ts
└── packages/
    └── shared/
        ├── package.json
        ├── tsconfig.json
        └── src/
            ├── index.ts
            └── types.ts
```

---

## Milestone 2: Database & Schema

**Goal:** PostgreSQL schema with PostGIS spatial indexing, managed via Drizzle migrations.

### Tasks

1. Install `drizzle-orm`, `drizzle-kit`, `pg`, `@types/pg` in `apps/api`
2. Create database connection module (`apps/api/src/db/index.ts`)
3. Define Drizzle schema (`apps/api/src/db/schema.ts`):
   - `carparks` — UUID PK, name, operator, operator_type, location (PostGIS geography point), total_lots, sheltered, amenities booleans, payment_methods array, confidence score, last_verified, is_active
   - `rate_cards` — UUID PK, FK to carparks, JSONB rates, effective_from, effective_to (NULL = active), source, verified_at
   - `carpark_availability` — composite PK (carpark_id, vehicle_type), available_lots, total_lots, occupancy_pct, updated_at
   - `rate_history` — UUID PK, FK to carparks, old_rates JSONB, new_rates JSONB, changed_at, source
4. Add spatial index: `GIST` on `carparks.location`
5. Add composite index on `rate_cards(carpark_id, effective_to)` for efficient "current rate" lookups
6. Configure Drizzle Kit for migration generation and execution
7. Run initial migration against Docker Compose PostgreSQL
8. Verify spatial queries work:
   - `ST_DWithin` radius search
   - KNN nearest-N with `<->` operator

### Acceptance Criteria

- [ ] `pnpm drizzle-kit generate` produces a valid migration file
- [ ] `pnpm drizzle-kit migrate` applies all migrations without error
- [ ] PostGIS extension is enabled (`CREATE EXTENSION IF NOT EXISTS postgis`)
- [ ] Spatial index exists on `carparks.location` (verify with `\di` in psql)
- [ ] Inserting a carpark with `ST_MakePoint(103.85, 1.28)` and querying `ST_DWithin` within 500m returns it
- [ ] KNN query `ORDER BY location <-> point LIMIT 5` returns nearest 5 carparks

### Schema Reference

See `MASTER_PLAN.md` Section 3.4 for the full SQL schema design. The Drizzle schema is a TypeScript translation of that design.

**Key design decisions:**
- `GEOGRAPHY(POINT, 4326)` over `GEOMETRY` — accurate distance calculations on Earth's surface
- `JSONB` for rate cards — each operator has different rate structures; JSON is the right escape hatch
- Separate `carpark_availability` table — high write frequency (5-min updates) shouldn't bloat the main `carparks` table
- `rate_history` as audit trail — critical for debugging wrong cost calculations

---

## Milestone 3: Rate Calculation Engine

**Goal:** Standalone, thoroughly tested module that calculates parking cost for any carpark type, duration, and time.

This is the **hardest and most critical piece** of the system. A wrong cost shown to a user destroys trust permanently.

### Tasks

1. Define rate card TypeScript types in `packages/shared`:
   - `HdbRate`, `UraRate`, `MallRate`, `OfficeRate` — union type covering all patterns
   - `RateCard` — the JSONB structure stored in the database
   - `CostBreakdown` — what the calculator returns (total + line items)

2. Implement `RateCalculator` service (`apps/api/src/services/rate-calculator.ts`):
   - Input: `RateCard` + `startTime` + `durationMinutes`
   - Output: `CostBreakdown` with total cost, per-period breakdown, applicable rules

3. Handle all rate patterns:

   | Pattern | Example | Complexity |
   |---|---|---|
   | Per-30-min block | HDB: $0.60/30min | Low |
   | Per-hour block | Mall: $4.00/hr | Low |
   | Partial block rounding | 45 min at $0.60/30min = $1.20 (round up) | Medium |
   | Peak/off-peak tiers | URA: $4.00 peak, $2.50 off-peak per 30min | Medium |
   | Cross-midnight parking | Park 10pm–2am: peak rate until midnight, off-peak after | High |
   | Free parking rules | First 30 min free; Sundays free; public holidays free | Medium |
   | Early-bird flat rate | Enter before 8am, pay $10 flat until 7pm | Medium |
   | Daily cap | Max $20/day regardless of duration | Low |
   | Spend-based rebate | Free with $50 minimum spend (mall) | Low (flag as conditional) |
   | Grace period | 15-min grace period on entry | Low |

4. Implement public holiday awareness:
   - Load SG public holiday calendar (11 days/year, manually maintained)
   - Apply holiday-specific rate rules where defined

5. Write comprehensive test suite:

   | Test Category | Cases |
   |---|---|
   | HDB standard | 30min, 1hr, 2hr, 4hr, 8hr at standard rate |
   | URA CBD | Peak hours, off-peak, transition boundary (7:00, 19:00) |
   | Mall standard | Hourly rate, partial hours, daily cap |
   | Mall with rebate | Conditional free parking flagged correctly |
   | Office early-bird | Enter before/after cutoff, exit before/after until time |
   | Cross-midnight | 22:00–02:00 spanning peak→off-peak |
   | Free periods | Sunday, public holiday, first-30-min |
   | Edge cases | 0 duration, negative duration (error), exactly on boundary |
   | Real-world scenarios | CBD commuter 8hr, weekend shopper 3hr, gig driver 30min |

### Acceptance Criteria

- [ ] `pnpm test` in `apps/api` runs the rate calculator test suite — all pass
- [ ] Test coverage for rate calculator module is ≥ 90%
- [ ] Every rate pattern in the table above has at least 3 test cases
- [ ] Cross-midnight test: park at 22:00 for 6 hours, cost correctly splits peak/off-peak
- [ ] Public holiday test: known SG holiday returns free/discounted rate where applicable
- [ ] CostBreakdown output includes: total cost, per-period breakdown array, applied rules list
- [ ] Calculator never returns a negative cost
- [ ] Calculator handles duration of 0 minutes gracefully (returns $0)

### Design Principles

- **Pure function** — no database calls, no side effects. Takes rate card + time + duration, returns cost.
- **Breakdown, not just total** — every calculation returns line items so we can show users *why* the cost is what it is.
- **Fail loudly** — if a rate card has an unparseable structure, throw a typed error (don't silently return $0).

---

## Milestone 4: API Endpoints

**Goal:** Functional REST API for parking search, detail, and comparison.

### Tasks

1. Set up Fastify plugin architecture:
   - `plugins/cors.ts` — CORS configuration
   - `plugins/error-handler.ts` — global error handling with structured JSON responses
   - `plugins/cache.ts` — Redis connection plugin

2. Implement **Search endpoint**:
   ```
   GET /api/v1/parking/search
     ?lat=1.2838&lng=103.8591
     &radius=500
     &duration=180
     &arrive_at=2026-05-25T09:00:00 (optional, defaults to now)
     &filters=hdb,ura,mall (optional, comma-separated)
     &sort=cost (cost | distance | walking_time)
   ```
   - PostGIS `ST_DWithin` for radius filtering
   - Join with active `rate_cards` to calculate cost per result
   - Apply `RateCalculator` for each carpark in results
   - Sort and paginate (default: 20 results)
   - Walking distance: Mapbox Directions API for top destinations, fallback to straight-line × 1.4

3. Implement **Carpark Detail endpoint**:
   ```
   GET /api/v1/parking/carparks/:id
   ```
   - Full carpark metadata + active rate card + current availability
   - Rate breakdown for common durations (1hr, 2hr, 4hr, 8hr)
   - `last_verified` badge data

4. Implement **Comparison endpoint**:
   ```
   GET /api/v1/parking/compare
     ?ids=uuid1,uuid2,uuid3
     &duration=180
     &dest_lat=1.2838&dest_lng=103.8591
   ```
   - Up to 4 carparks, side-by-side
   - Each with full cost breakdown
   - Walking distance/time to destination for each
   - Highlight cheapest option

5. Add Zod request validation schemas for all endpoints
6. Add Redis caching layer:
   - Search results: key = `search:{lat_bucket}:{lng_bucket}:{duration}:{filters}`, TTL 5 min
   - Carpark detail: key = `carpark:{id}`, TTL 1 hour
   - Invalidate on data ingestion writes

7. Write integration tests:
   - Seed test database with known carparks + rates
   - Verify search returns correct carparks within radius
   - Verify cost calculations match expected values
   - Verify comparison returns correct sorted results
   - Verify cache hit/miss behavior

### Acceptance Criteria

- [ ] `GET /api/v1/parking/search?lat=1.2838&lng=103.8591&radius=500&duration=480` returns carparks sorted by cost with correct totals
- [ ] `GET /api/v1/parking/carparks/:id` returns full detail including rate card and availability
- [ ] `GET /api/v1/parking/compare?ids=a,b,c&duration=180` returns side-by-side with correct costs
- [ ] Invalid request params return `400` with structured error JSON
- [ ] Non-existent carpark ID returns `404`
- [ ] Second identical search request within 5 min is served from Redis cache (verify with response header `X-Cache: HIT`)
- [ ] All endpoints respond in < 200ms with 1,000 carparks in database
- [ ] `pnpm test` runs integration tests — all pass

---

## Milestone 5: Seed Data (~100 CBD Carparks)

**Goal:** Realistic, verified seed data covering the CBD area for launch readiness.

### Tasks

1. Define seed data structure format (TypeScript, JSON-serializable)
2. Research and compile CBD carpark data:

   | Category | Count | Sources |
   |---|---|---|
   | HDB multi-storey (CBD) | ~30 | data.gov.sg HDB carpark dataset |
   | URA carparks (CBD Area 1 & 2) | ~20 | data.gov.sg URA parking dataset |
   | Major malls (Marina Bay, Raffles, Orchard fringe) | ~20 | Mall websites, manual research |
   | Office buildings (CBD core) | ~30 | Building management sites, Wilson/Breeze apps |

3. For each carpark, capture:
   - Name, address, postal code
   - Coordinates (lat/lng) — geocode via OneMap API or manual lookup
   - Operator + operator_type
   - Total lots, sheltered status
   - Amenities (EV, motorcycle, disabled, bicycle)
   - Payment methods accepted
   - Full rate card (all tiers, all time periods)
   - Free parking rules (if any)
   - Confidence score + last_verified date + source

4. Create seed script (`apps/api/src/db/seed.ts`):
   - Idempotent (safe to run multiple times)
   - Upserts carparks by `external_id`
   - Creates rate cards with `effective_from = today`
   - Logs summary (N carparks seeded, M rate cards created)

5. Validate seed data:
   - All coordinates fall within CBD bounding box (lat 1.27–1.29, lng 103.84–103.87)
   - All rate cards pass through `RateCalculator` without errors
   - Spot-check 10 random carparks: calculate 8hr weekday cost, verify against known rates
   - No duplicate carparks (by name or location within 50m)

### Acceptance Criteria

- [ ] Seed script runs successfully: `pnpm seed` inserts ~100 carparks
- [ ] Running `pnpm seed` twice produces no duplicates (idempotent)
- [ ] All carparks have `confidence >= 0.7`
- [ ] All rate cards parse correctly through `RateCalculator`
- [ ] Search API returns results for query: `lat=1.2838, lng=103.8591, radius=500`
- [ ] At least 3 carpark types represented (HDB, URA, mall, office)
- [ ] Every carpark has a non-null `last_verified` date within the last 30 days

---

## Milestone 6: Data Ingestion Pipeline

**Goal:** Automated pipeline to keep availability and rate data fresh.

### Tasks

1. Set up BullMQ with Redis connection in `apps/api`
2. Implement **LTA DataMall availability poller** (`apps/api/src/jobs/availability-poller.ts`):
   - Polls `GET /v2/carpark-availability` every 5 minutes
   - Parses response, upserts into `carpark_availability` table
   - Invalidates Redis cache for affected carparks
   - Structured logging: success count, failure count, latency
   - Graceful handling when API key is not yet available (log warning, skip)

3. Implement **Rate sync job** (`apps/api/src/jobs/rate-sync.ts`):
   - Scheduled daily (or triggered manually)
   - Fetches HDB/URA rate tables from data.gov.sg
   - Normalizes into `rate_cards` format
   - Compares with existing rates — flags anomalies (>50% change)
   - Creates `rate_history` audit entries for any changes
   - Requires manual approval for flagged changes (logs a warning, doesn't auto-apply)

4. Implement **Anomaly detection** in ingestion:
   - Rate change > 50% from previous value → flag for review
   - Availability reports 0 lots for > 24 hours continuously → flag as possible sensor issue
   - Missing data for a carpark that previously had data → flag as possible removal

5. Add cache invalidation hooks:
   - When `carpark_availability` is updated → invalidate `carpark:{id}` and related search keys
   - When `rate_cards` is updated → invalidate all search cache keys (rates affect cost calculations)

6. Add job monitoring:
   - Health endpoint: `GET /health/jobs` showing last run time, success/failure for each job
   - Log job failures with enough context to debug

### Acceptance Criteria

- [ ] Availability poller runs on schedule (verified by log output)
- [ ] When DataMall API key is missing, poller logs warning and skips (does not crash)
- [ ] Rate sync job detects a >50% rate change and logs a warning instead of auto-applying
- [ ] `rate_history` table contains an entry after any rate update
- [ ] After availability update, next search request returns fresh availability data (not stale cache)
- [ ] `GET /health/jobs` returns last run timestamps and status for all jobs
- [ ] Jobs survive a server restart (BullMQ persists pending jobs in Redis)

---

## Final File Structure

```
parking-app/
├── docker-compose.yml
├── turbo.json
├── package.json
├── pnpm-workspace.yaml
├── tsconfig.json
├── .eslintrc.cjs
├── .prettierrc
├── .env.example
├── .gitignore
├── docs/
│   ├── MASTER_PLAN.md
│   └── IMPLEMENTATION_PLAN.md
├── apps/
│   └── api/
│       ├── package.json
│       ├── tsconfig.json
│       └── src/
│           ├── index.ts
│           ├── routes/
│           │   ├── parking.ts
│           │   └── health.ts
│           ├── services/
│           │   ├── rate-calculator.ts
│           │   ├── search.ts
│           │   └── comparison.ts
│           ├── db/
│           │   ├── schema.ts
│           │   ├── index.ts
│           │   ├── migrate.ts
│           │   ├── seed.ts
│           │   └── migrations/
│           │       └── 0001_initial.sql
│           ├── plugins/
│           │   ├── cors.ts
│           │   ├── error-handler.ts
│           │   └── cache.ts
│           ├── jobs/
│           │   ├── availability-poller.ts
│           │   └── rate-sync.ts
│           └── __tests__/
│               ├── rate-calculator.test.ts
│               ├── search.test.ts
│               └── comparison.test.ts
└── packages/
    └── shared/
        ├── package.json
        ├── tsconfig.json
        └── src/
            ├── index.ts
            ├── types.ts
            └── constants.ts
```

---

## Dependency Order

```
Milestone 1 (Scaffold)
  └── Milestone 2 (Database & Schema)
        └── Milestone 3 (Rate Calculator)  ← must work before API uses it
              └── Milestone 4 (API Endpoints)
                    └── Milestone 5 (Seed Data)  ← needs API to verify data works
                          └── Milestone 6 (Ingestion)  ← needs schema + cache layer
```

Milestones 3 and 4 have partial overlap — the rate calculator can be built in parallel with route scaffolding, but the API's cost calculation depends on the calculator being tested and correct.

---

*This is a living document. Update it as decisions change or milestones complete.*
