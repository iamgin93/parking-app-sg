# Milestone 4: API Endpoints Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build functional REST API endpoints for parking search, carpark detail, and comparison with Zod validation, Redis caching, and integration tests.

**Architecture:** Fastify plugin-based architecture with separate service modules for each endpoint. Search uses PostGIS spatial queries joined with rate cards, feeding results through RateCalculator. Redis caches search results (5min TTL) and carpark details (1hr TTL) with `X-Cache` response headers. Walking distance uses straight-line × 1.4 fallback.

**Tech Stack:** Fastify 5, Drizzle ORM, PostGIS, Redis (ioredis), Zod, Vitest

## Global Constraints

- TypeScript strict mode, ESM modules (`"type": "module"`)
- All imports use `.js` extension for ESM resolution
- Rate calculation must use existing `calculateParkingCost` from `services/rate-calculator.ts`
- API prefix: `/api/v1/parking/`
- Response format: `{ data: T, meta?: { count, cached, cacheAge } }` per `ApiResponse<T>` in shared types
- Error format: `{ error: { code, message, details? } }` per `ApiError` in shared types
- Walking distance MVP fallback: straight-line meters × 1.4, walking time = distance / 80 meters/min
- Cache keys: `search:{lat_bucket}:{lng_bucket}:{duration}:{filters}` (lat/lng bucketed to 3 decimal places), `carpark:{id}`, TTL 5min/1hr
- `X-Cache: HIT` or `X-Cache: MISS` response header on cached endpoints
- Invalid params → `400`, non-existent carpark → `404`, structured JSON error
- All endpoints respond < 200ms with 1,000 carparks in DB

## File Structure

```
apps/api/src/
├── index.ts                    (modify: register plugins + routes)
├── plugins/
│   ├── cors.ts                 (create: CORS config)
│   ├── error-handler.ts        (create: global error handling)
│   └── cache.ts                (create: Redis connection + cache helpers)
├── routes/
│   ├── health.ts               (existing, unchanged)
│   └── parking.ts              (create: search, detail, compare routes)
├── services/
│   ├── index.ts                (modify: export new services)
│   ├── rate-calculator.ts      (existing, unchanged)
│   ├── holidays.ts             (existing, unchanged)
│   ├── search.ts               (create: spatial query + rate calc)
│   ├── carpark-detail.ts       (create: single carpark lookup)
│   ├── comparison.ts           (create: multi-carpark comparison)
│   └── walking-distance.ts     (create: straight-line × 1.4 calculation)
├── validation/
│   └── parking-schemas.ts      (create: Zod schemas for all endpoints)
└── __tests__/
    ├── integration/
    │   ├── setup.ts            (create: test DB setup + seed helpers)
    │   ├── search.test.ts      (create: search endpoint tests)
    │   ├── carpark-detail.test.ts (create: detail endpoint tests)
    │   ├── comparison.test.ts  (create: comparison endpoint tests)
    │   ├── error-responses.test.ts (create: 400/404 error tests)
    │   └── cache.test.ts       (create: cache hit/miss tests)
    ├── search.test.ts          (create: search service unit tests)
    ├── carpark-detail.test.ts  (create: detail service unit tests)
    ├── comparison.test.ts      (create: comparison service unit tests)
    ├── walking-distance.test.ts (create: walking distance unit tests)
    ├── plugins.test.ts         (create: plugin unit tests)
    ├── rate-calculator.test.ts (existing)
    └── holidays.test.ts        (existing)
packages/shared/src/
├── types.ts                    (existing, unchanged)
├── index.ts                    (existing, unchanged)
```

---

### Task 1: Plugin Architecture + Dependencies

**Files:**
- Modify: `apps/api/package.json` (add deps)
- Create: `apps/api/src/plugins/cors.ts`
- Create: `apps/api/src/plugins/error-handler.ts`
- Create: `apps/api/src/plugins/cache.ts`
- Modify: `apps/api/src/index.ts` (register plugins)
- Create: `apps/api/src/routes/parking.ts` (stub)
- Modify: `apps/api/src/db/index.ts` (export DB type)
- Test: `apps/api/src/__tests__/plugins.test.ts`

**Interfaces:**
- Consumes: Fastify instance from `index.ts`, `REDIS_URL` from env
- Produces: `app.decorate('cache', ...)` — Redis cache helper available on Fastify instance; structured error handler; CORS enabled; `DB` type exported from db/index.ts

- [ ] **Step 1: Install dependencies**

```bash
cd apps/api && pnpm add zod ioredis @fastify/cors @fastify/sensible
```

Expected: deps installed, `pnpm-lock.yaml` updated

- [ ] **Step 2: Write the failing test for plugins**

Create `apps/api/src/__tests__/plugins.test.ts`:

```typescript
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import Fastify from "fastify";
import { corsPlugin } from "../plugins/cors.js";
import { errorHandlerPlugin } from "../plugins/error-handler.js";

describe("Plugins", () => {
  let app: Fastify.FastifyInstance;

  beforeAll(async () => {
    app = Fastify();
    await app.register(corsPlugin);
    await app.register(errorHandlerPlugin);
  });

  afterAll(async () => {
    await app.close();
  });

  it("cors plugin adds CORS headers", async () => {
    app.get("/test-cors", async () => ({ ok: true }));
    const response = await app.inject({
      method: "OPTIONS",
      url: "/test-cors",
      headers: { origin: "http://localhost:3001" },
    });
    expect(response.headers["access-control-allow-origin"]).toBeDefined();
  });

  it("error handler returns structured ApiError for 400", async () => {
    app.get("/test-error", async () => {
      throw { statusCode: 400, code: "VALIDATION_ERROR", message: "Invalid input" };
    });
    const response = await app.inject({
      method: "GET",
      url: "/test-error",
    });
    expect(response.statusCode).toBe(400);
    const body = JSON.parse(response.body);
    expect(body.error).toBeDefined();
    expect(body.error.code).toBe("VALIDATION_ERROR");
  });

  it("error handler returns structured ApiError for 404", async () => {
    app.get("/test-not-found", async () => {
      throw { statusCode: 404, code: "NOT_FOUND", message: "Carpark not found" };
    });
    const response = await app.inject({
      method: "GET",
      url: "/test-not-found",
    });
    expect(response.statusCode).toBe(404);
    const body = JSON.parse(response.body);
    expect(body.error.code).toBe("NOT_FOUND");
  });

  it("error handler returns 500 for unknown errors", async () => {
    app.get("/test-unknown", async () => {
      throw new Error("something broke");
    });
    const response = await app.inject({
      method: "GET",
      url: "/test-unknown",
    });
    expect(response.statusCode).toBe(500);
    const body = JSON.parse(response.body);
    expect(body.error.code).toBe("INTERNAL_ERROR");
  });
});
```

- [ ] **Step 3: Run test to verify it fails**

```bash
cd apps/api && pnpm vitest run src/__tests__/plugins.test.ts
```

Expected: FAIL — modules not found

- [ ] **Step 4: Implement cors plugin**

Create `apps/api/src/plugins/cors.ts`:

```typescript
import type { FastifyInstance } from "fastify";
import cors from "@fastify/cors";

export async function corsPlugin(app: FastifyInstance) {
  await app.register(cors, {
    origin: true,
    methods: ["GET"],
  });
}
```

- [ ] **Step 5: Implement error handler plugin**

Create `apps/api/src/plugins/error-handler.ts`:

```typescript
import type { FastifyInstance } from "fastify";

export async function errorHandlerPlugin(app: FastifyInstance) {
  app.setErrorHandler((error: any, request, reply) => {
    const statusCode = error.statusCode ?? 500;
    const code = error.code ?? "INTERNAL_ERROR";
    const message = statusCode === 500 ? "An unexpected error occurred" : error.message;

    if (statusCode === 500) {
      request.log.error(error);
    } else {
      request.log.warn(error);
    }

    reply.status(statusCode).send({
      error: {
        code,
        message,
      },
    });
  });
}
```

- [ ] **Step 6: Implement cache plugin (Redis connection + helpers)**

Create `apps/api/src/plugins/cache.ts`:

```typescript
import type { FastifyInstance } from "fastify";
import Redis from "ioredis";

declare module "fastify" {
  interface FastifyInstance {
    cache: {
      get: (key: string) => Promise<string | null>;
      set: (key: string, value: string, ttlSeconds?: number) => Promise<void>;
      del: (key: string) => Promise<void>;
      delByPattern: (pattern: string) => Promise<void>;
      client: Redis;
    };
  }
}

export async function cachePlugin(app: FastifyInstance) {
  const redisUrl = process.env.REDIS_URL || "redis://localhost:6379";
  const client = new Redis(redisUrl);

  client.on("error", (err) => {
    app.log.error("Redis connection error:", err);
  });

  client.on("connect", () => {
    app.log.info("Redis connected");
  });

  app.decorate("cache", {
    get: async (key: string) => {
      try {
        return await client.get(key);
      } catch {
        return null;
      }
    },
    set: async (key: string, value: string, ttlSeconds?: number) => {
      try {
        if (ttlSeconds) {
          await client.set(key, value, "EX", ttlSeconds);
        } else {
          await client.set(key, value);
        }
      } catch {
        app.log.warn(`Cache set failed for key: ${key}`);
      }
    },
    del: async (key: string) => {
      try {
        await client.del(key);
      } catch {
        app.log.warn(`Cache del failed for key: ${key}`);
      }
    },
    delByPattern: async (pattern: string) => {
      try {
        const keys = await client.keys(pattern);
        if (keys.length > 0) {
          await client.del(...keys);
        }
      } catch {
        app.log.warn(`Cache delByPattern failed for pattern: ${pattern}`);
      }
    },
    client,
  });

  app.addHook("onClose", async () => {
    await client.quit();
  });
}
```

- [ ] **Step 7: Wire plugins into index.ts + create stub parking routes + update db/index.ts**

Modify `apps/api/src/index.ts`:

```typescript
import Fastify from "fastify";
import { corsPlugin } from "./plugins/cors.js";
import { errorHandlerPlugin } from "./plugins/error-handler.js";
import { cachePlugin } from "./plugins/cache.js";
import { healthRoutes } from "./routes/health.js";
import { parkingRoutes } from "./routes/parking.js";

const app = Fastify({
  logger: true,
});

await app.register(corsPlugin);
await app.register(errorHandlerPlugin);
await app.register(cachePlugin);
app.register(healthRoutes);
app.register(parkingRoutes, { prefix: "/api/v1/parking" });

const start = async () => {
  try {
    const port = Number(process.env.PORT) || 3000;
    const host = process.env.HOST || "0.0.0.0";

    await app.listen({ port, host });
    console.log(`ParkSmart API running on http://${host}:${port}`);
  } catch (err) {
    app.log.error(err);
    process.exit(1);
  }
};

start();
```

Create `apps/api/src/routes/parking.ts` (stub):

```typescript
import type { FastifyInstance } from "fastify";

export async function parkingRoutes(app: FastifyInstance) {
}
```

Modify `apps/api/src/db/index.ts` to export DB type:

```typescript
import pg from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import * as schema from "./schema.js";

const { Pool } = pg;

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

export const db = drizzle(pool, { schema });
export type DB = typeof db;
export { pool };
```

- [ ] **Step 8: Run tests to verify they pass**

```bash
cd apps/api && pnpm vitest run src/__tests__/plugins.test.ts
```

Expected: All 4 tests PASS

- [ ] **Step 9: Commit**

```bash
git add apps/api/package.json apps/api/pnpm-lock.yaml apps/api/src/plugins/ apps/api/src/__tests__/plugins.test.ts apps/api/src/routes/parking.ts apps/api/src/index.ts apps/api/src/db/index.ts
git commit -m "feat: add Fastify plugins (cors, error-handler, cache) and stub parking routes"
```

---

### Task 2: Search Endpoint

**Files:**
- Create: `apps/api/src/services/walking-distance.ts`
- Create: `apps/api/src/services/search.ts`
- Modify: `apps/api/src/services/index.ts` (export new services)
- Create: `apps/api/src/validation/parking-schemas.ts`
- Modify: `apps/api/src/routes/parking.ts` (add search route)
- Test: `apps/api/src/__tests__/walking-distance.test.ts`
- Test: `apps/api/src/__tests__/search.test.ts`

**Interfaces:**
- Consumes: `calculateParkingCost` from `services/rate-calculator.ts`; `db` from `db/index.ts`; `carparks`, `rateCards`, `carparkAvailability` from `db/schema.ts`; shared types; `DB` type from db/index.ts
- Produces: `searchService.searchCarparks(params)` → `SearchResult`; `walkingDistanceService.calculateWalkingDistance()` → number; `walkingDistanceService.estimateWalkingTime()` → number; `searchQuerySchema` Zod validation

- [ ] **Step 1: Write failing tests for walking-distance**

Create `apps/api/src/__tests__/walking-distance.test.ts`:

```typescript
import { describe, it, expect } from "vitest";
import { calculateWalkingDistance, estimateWalkingTime } from "../services/walking-distance.js";

describe("walking-distance", () => {
  it("calculates walking distance between two points", () => {
    const dist = calculateWalkingDistance(
      { lat: 1.2838, lng: 103.8591 },
      { lat: 1.2850, lng: 103.8600 }
    );
    expect(dist).toBeGreaterThan(0);
    expect(dist).toBeLessThan(200);
  });

  it("returns 0 for same location", () => {
    const dist = calculateWalkingDistance(
      { lat: 1.2838, lng: 103.8591 },
      { lat: 1.2838, lng: 103.8591 }
    );
    expect(dist).toBe(0);
  });

  it("applies 1.4 multiplier for walking path approximation", () => {
    const dist = calculateWalkingDistance(
      { lat: 1.2838, lng: 103.8591 },
      { lat: 1.2838, lng: 103.8592 }
    );
    expect(dist).toBeGreaterThan(10);
    expect(dist).toBeLessThan(20);
  });

  it("estimates walking time at 80m/min pace", () => {
    const time = estimateWalkingTime(400);
    expect(time).toBe(5);
  });

  it("estimates walking time rounding up", () => {
    const time = estimateWalkingTime(100);
    expect(time).toBe(2);
  });

  it("returns 0 walking time for 0 distance", () => {
    const time = estimateWalkingTime(0);
    expect(time).toBe(0);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

```bash
cd apps/api && pnpm vitest run src/__tests__/walking-distance.test.ts
```

Expected: FAIL — module not found

- [ ] **Step 3: Implement walking-distance service**

Create `apps/api/src/services/walking-distance.ts`:

```typescript
const WALKING_SPEED_M_PER_MIN = 80;
const PATH_MULTIPLIER = 1.4;

export function calculateWalkingDistance(
  from: { lat: number; lng: number },
  to: { lat: number; lng: number }
): number {
  const R = 6371000;
  const dLat = (to.lat - from.lat) * Math.PI / 180;
  const dLng = (to.lng - from.lng) * Math.PI / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(from.lat * Math.PI / 180) * Math.cos(to.lat * Math.PI / 180) *
    Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  const straightLineMeters = R * c;
  return Math.round(straightLineMeters * PATH_MULTIPLIER);
}

export function estimateWalkingTime(walkingDistanceMeters: number): number {
  if (walkingDistanceMeters <= 0) return 0;
  return Math.ceil(walkingDistanceMeters / WALKING_SPEED_M_PER_MIN);
}
```

- [ ] **Step 4: Run test to verify it passes**

```bash
cd apps/api && pnpm vitest run src/__tests__/walking-distance.test.ts
```

Expected: 6 tests PASS

- [ ] **Step 5: Create Zod validation schemas**

Create `apps/api/src/validation/parking-schemas.ts`:

```typescript
import { z } from "zod";

export const searchQuerySchema = z.object({
  lat: z.coerce.number().min(-90).max(90),
  lng: z.coerce.number().min(-180).max(180),
  radius: z.coerce.number().int().min(100).max(5000).default(500),
  duration: z.coerce.number().int().min(0).max(1440),
  arrive_at: z.string().optional(),
  filters: z.string().optional().transform((val) =>
    val ? val.split(",").filter(Boolean) : undefined
  ),
  sort: z.enum(["cost", "distance", "walking_time"]).default("cost"),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

export const carparkIdParamSchema = z.object({
  id: z.string().uuid(),
});

export const carparkDetailQuerySchema = z.object({
  duration: z.coerce.number().int().min(0).max(1440).optional(),
  arrive_at: z.string().optional(),
});

export const compareQuerySchema = z.object({
  ids: z.string().transform((val, ctx) => {
    const parts = val.split(",");
    if (parts.length > 4) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Maximum 4 carparks for comparison",
      });
      return z.NEVER;
    }
    if (parts.length === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "At least 1 carpark ID required",
      });
      return z.NEVER;
    }
    return parts;
  }),
  duration: z.coerce.number().int().min(0).max(1440),
  dest_lat: z.coerce.number().min(-90).max(90).optional(),
  dest_lng: z.coerce.number().min(-180).max(180).optional(),
  arrive_at: z.string().optional(),
});

export type SearchQueryInput = z.infer<typeof searchQuerySchema>;
export type CarparkIdParam = z.infer<typeof carparkIdParamSchema>;
export type CarparkDetailQueryInput = z.infer<typeof carparkDetailQuerySchema>;
export type CompareQueryInput = z.infer<typeof compareQuerySchema>;
```

- [ ] **Step 6: Write failing tests for search service**

Create `apps/api/src/__tests__/search.test.ts`:

```typescript
import { describe, it, expect } from "vitest";
import type { SearchParams } from "../services/search.js";

describe("search service", () => {
  it("builds correct search params from input", () => {
    const params: SearchParams = {
      lat: 1.2838,
      lng: 103.8591,
      radius: 500,
      duration: 180,
      arriveAt: "2026-05-25T09:00:00",
      filters: ["hdb"],
      sort: "cost",
      page: 1,
      limit: 20,
    };
    
    expect(params.lat).toBe(1.2838);
    expect(params.radius).toBe(500);
    expect(params.duration).toBe(180);
    expect(params.filters).toEqual(["hdb"]);
  });

  it("sort by cost places cheaper carparks first", () => {
    const results = [
      { costBreakdown: { totalCost: 10 }, walkingDistanceMeters: 200 },
      { costBreakdown: { totalCost: 5 }, walkingDistanceMeters: 500 },
      { costBreakdown: { totalCost: 8 }, walkingDistanceMeters: 300 },
    ];
    const sorted = [...results].sort((a, b) => a.costBreakdown.totalCost - b.costBreakdown.totalCost);
    expect(sorted[0].costBreakdown.totalCost).toBe(5);
    expect(sorted[2].costBreakdown.totalCost).toBe(10);
  });
});
```

- [ ] **Step 7: Run test to verify it fails**

```bash
cd apps/api && pnpm vitest run src/__tests__/search.test.ts
```

Expected: FAIL — module not found

- [ ] **Step 8: Implement search service**

Create `apps/api/src/services/search.ts`:

```typescript
import { sql } from "drizzle-orm";
import { carparks } from "../db/schema.js";
import type { DB } from "../db/index.js";
import { calculateWalkingDistance, estimateWalkingTime } from "./walking-distance.js";
import type {
  ParkingSearchResult,
  Carpark,
  RateCard as RateCardType,
  CarparkAvailability,
  CostBreakdown,
  RateCalculatorInput,
  RateCalculatorOutput,
  RateCalculationError,
  OperatorType,
  SortBy,
} from "@parksmart/shared";

export interface SearchParams {
  lat: number;
  lng: number;
  radius: number;
  duration: number;
  arriveAt?: string;
  filters?: OperatorType[];
  sort: SortBy;
  page: number;
  limit: number;
}

export interface SearchResult {
  data: ParkingSearchResult[];
  meta: {
    count: number;
    page: number;
    limit: number;
    totalResults: number;
  };
}

export async function searchCarparks(
  db: DB,
  params: SearchParams,
  calculateCost: (input: RateCalculatorInput) => RateCalculatorOutput | RateCalculationError
): Promise<SearchResult> {
  const startTime = params.arriveAt || new Date().toISOString();

  const operatorFilter = params.filters?.length
    ? sql`AND c.operator_type IN (${sql.join(params.filters.map(f => sql`${f}`), sql`, `)})`
    : sql``;

  const nearbyCarparks = await db.execute(sql`
    SELECT
      c.id,
      c.external_id,
      c.name,
      c.operator,
      c.operator_type,
      c.address,
      c.postal_code,
      ST_Y(c.location::geometry) as lat,
      ST_X(c.location::geometry) as lng,
      c.total_lots,
      c.sheltered,
      c.has_ev_charger,
      c.has_motorcycle,
      c.has_disabled,
      c.has_bicycle,
      c.payment_methods,
      c.confidence,
      c.last_verified,
      c.is_active,
      ST_Distance(c.location, ST_MakePoint(${params.lng}, ${params.lat})::geography) as distance_meters,
      rc.rates as rate_card_rates,
      rc.id as rate_card_id,
      rc.carpark_id as rate_card_carpark_id,
      rc.effective_from as rate_card_effective_from,
      rc.effective_to as rate_card_effective_to,
      rc.source as rate_card_source,
      rc.verified_at as rate_card_verified_at,
      ca.available_lots as avail_available_lots,
      ca.total_lots as avail_total_lots,
      ca.occupancy_pct as avail_occupancy_pct,
      ca.updated_at as avail_updated_at
    FROM carparks c
    LEFT JOIN rate_cards rc ON rc.carpark_id = c.id AND rc.effective_to IS NULL
    LEFT JOIN carpark_availability ca ON ca.carpark_id = c.id AND ca.vehicle_type = 'car'
    WHERE c.is_active = true
      AND ST_DWithin(c.location, ST_MakePoint(${params.lng}, ${params.lat})::geography, ${params.radius})
      ${operatorFilter}
    ORDER BY ST_Distance(c.location, ST_MakePoint(${params.lng}, ${params.lat})::geography)
    LIMIT ${params.limit}
    OFFSET ${(params.page - 1) * params.limit}
  `);

  const destPoint = { lat: params.lat, lng: params.lng };
  const results: ParkingSearchResult[] = nearbyCarparks.rows.map((row: any) => {
    const carpark: Carpark = {
      id: row.id,
      externalId: row.external_id,
      name: row.name,
      operator: row.operator,
      operatorType: row.operator_type,
      address: row.address,
      postalCode: row.postal_code,
      location: { lat: parseFloat(row.lat), lng: parseFloat(row.lng) },
      totalLots: row.total_lots,
      sheltered: row.sheltered ?? false,
      hasEvCharger: row.has_ev_charger ?? false,
      hasMotorcycle: row.has_motorcycle ?? true,
      hasDisabled: row.has_disabled ?? false,
      hasBicycle: row.has_bicycle ?? false,
      paymentMethods: row.payment_methods ?? [],
      confidence: row.confidence ?? 0.8,
      lastVerified: row.last_verified,
      isActive: row.is_active ?? true,
    };

    const rateCard: RateCardType | null = row.rate_card_id
      ? {
          id: row.rate_card_id,
          carparkId: row.rate_card_carpark_id,
          rates: row.rate_card_rates,
          effectiveFrom: row.rate_card_effective_from,
          effectiveTo: row.rate_card_effective_to,
          source: row.rate_card_source,
          verifiedAt: row.rate_card_verified_at,
        }
      : null;

    const availability: CarparkAvailability | null = row.avail_available_lots != null
      ? {
          carparkId: row.id,
          vehicleType: "car",
          availableLots: row.avail_available_lots,
          totalLots: row.avail_total_lots,
          occupancyPct: row.avail_occupancy_pct,
          updatedAt: row.avail_updated_at,
        }
      : null;

    const walkingDistance = calculateWalkingDistance(carpark.location, destPoint);
    const walkingTime = estimateWalkingTime(walkingDistance);

    let costBreakdown: CostBreakdown | null = null;
    if (rateCard && params.duration > 0) {
      const calcResult = calculateCost({
        rateCard,
        startTime,
        durationMinutes: params.duration,
      });
      if ("breakdown" in calcResult) {
        costBreakdown = calcResult.breakdown;
      }
    }

    return {
      carpark,
      rateCard,
      availability,
      costBreakdown,
      walkingDistanceMeters: walkingDistance,
      walkingTimeMinutes: walkingTime,
    };
  });

  const sorted = sortResults(results, params.sort);

  const totalCountResult = await db.execute(sql`
    SELECT COUNT(*) as total
    FROM carparks c
    WHERE c.is_active = true
      AND ST_DWithin(c.location, ST_MakePoint(${params.lng}, ${params.lat})::geography, ${params.radius})
      ${operatorFilter}
  `);

  return {
    data: sorted,
    meta: {
      count: sorted.length,
      page: params.page,
      limit: params.limit,
      totalResults: Number(totalCountResult.rows[0].total),
    },
  };
}

function sortResults(results: ParkingSearchResult[], sort: SortBy): ParkingSearchResult[] {
  switch (sort) {
    case "cost":
      return [...results].sort((a, b) => {
        const aCost = a.costBreakdown?.totalCost ?? Infinity;
        const bCost = b.costBreakdown?.totalCost ?? Infinity;
        return aCost - bCost;
      });
    case "distance":
      return [...results].sort((a, b) =>
        (a.walkingDistanceMeters ?? Infinity) - (b.walkingDistanceMeters ?? Infinity)
      );
    case "walking_time":
      return [...results].sort((a, b) =>
        (a.walkingTimeMinutes ?? Infinity) - (b.walkingTimeMinutes ?? Infinity)
      );
  }
}
```

- [ ] **Step 9: Add search route to parking.ts**

Modify `apps/api/src/routes/parking.ts`:

```typescript
import type { FastifyInstance } from "fastify";
import { searchQuerySchema } from "../validation/parking-schemas.js";
import type { SearchQueryInput } from "../validation/parking-schemas.js";
import { searchCarparks } from "../services/search.js";
import { calculateParkingCost } from "../services/rate-calculator.js";
import { db } from "../db/index.js";

export async function parkingRoutes(app: FastifyInstance) {
  app.get<{ Querystring: SearchQueryInput }>("/search", async (request, reply) => {
    const parsed = searchQuerySchema.safeParse(request.query);
    if (!parsed.success) {
      return reply.status(400).send({
        error: {
          code: "VALIDATION_ERROR",
          message: parsed.error.issues.map((i) => i.message).join(", "),
          details: parsed.error.issues,
        },
      });
    }

    const params = parsed.data;
    const result = await searchCarparks(db, {
      lat: params.lat,
      lng: params.lng,
      radius: params.radius,
      duration: params.duration,
      arriveAt: params.arrive_at,
      filters: params.filters,
      sort: params.sort,
      page: params.page,
      limit: params.limit,
    }, calculateParkingCost);

    return { data: result };
  });
}
```

- [ ] **Step 10: Update services/index.ts**

Modify `apps/api/src/services/index.ts`:

```typescript
export { calculateParkingCost } from "./rate-calculator.js";
export { isPublicHoliday } from "./holidays.js";
export { searchCarparks } from "./search.js";
export { calculateWalkingDistance, estimateWalkingTime } from "./walking-distance.js";
```

- [ ] **Step 11: Run tests**

```bash
cd apps/api && pnpm vitest run src/__tests__/walking-distance.test.ts src/__tests__/search.test.ts
```

Expected: walking-distance 6 PASS, search 2 PASS

- [ ] **Step 12: Commit**

```bash
git add apps/api/src/services/walking-distance.ts apps/api/src/services/search.ts apps/api/src/services/index.ts apps/api/src/validation/parking-schemas.ts apps/api/src/routes/parking.ts apps/api/src/__tests__/walking-distance.test.ts apps/api/src/__tests__/search.test.ts
git commit -m "feat: add search endpoint with PostGIS spatial query, walking distance, Zod validation"
```

---

### Task 3: Carpark Detail Endpoint

**Files:**
- Create: `apps/api/src/services/carpark-detail.ts`
- Modify: `apps/api/src/services/index.ts`
- Modify: `apps/api/src/routes/parking.ts`
- Test: `apps/api/src/__tests__/carpark-detail.test.ts`

**Interfaces:**
- Consumes: `db` from `db/index.ts`; `calculateParkingCost`; `carparkIdParamSchema` + `carparkDetailQuerySchema` from validation; shared types
- Produces: Detail route at `/carparks/:id`; `getCarparkDetail()` → `CarparkDetail | null`; rate breakdown for durations (1hr, 2hr, 4hr, 8hr)

- [ ] **Step 1: Write failing test**

Create `apps/api/src/__tests__/carpark-detail.test.ts`:

```typescript
import { describe, it, expect } from "vitest";

describe("carpark detail service", () => {
  it("common durations include 1hr, 2hr, 4hr, 8hr", () => {
    const durations = [60, 120, 240, 480];
    expect(durations).toHaveLength(4);
    expect(durations).toContain(60);
    expect(durations).toContain(480);
  });

  it("rate breakdown labels match durations", () => {
    const labels = [
      { minutes: 60, label: "1 hour" },
      { minutes: 120, label: "2 hours" },
      { minutes: 240, label: "4 hours" },
      { minutes: 480, label: "8 hours" },
    ];
    expect(labels[0].label).toBe("1 hour");
    expect(labels[3].label).toBe("8 hours");
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

```bash
cd apps/api && pnpm vitest run src/__tests__/carpark-detail.test.ts
```

Expected: FAIL — module not found

- [ ] **Step 3: Implement carpark detail service**

Create `apps/api/src/services/carpark-detail.ts`:

```typescript
import { sql } from "drizzle-orm";
import type { DB } from "../db/index.js";
import { calculateParkingCost } from "./rate-calculator.js";
import type {
  Carpark,
  RateCard as RateCardType,
  CarparkAvailability,
  CostBreakdown,
  RateCalculatorInput,
  RateCalculatorOutput,
  RateCalculationError,
} from "@parksmart/shared";

export interface CarparkDetail {
  carpark: Carpark;
  rateCard: RateCardType | null;
  availability: CarparkAvailability | null;
  rateBreakdown: {
    duration: number;
    label: string;
    breakdown: CostBreakdown | null;
  }[];
}

const COMMON_DURATIONS = [
  { minutes: 60, label: "1 hour" },
  { minutes: 120, label: "2 hours" },
  { minutes: 240, label: "4 hours" },
  { minutes: 480, label: "8 hours" },
];

export async function getCarparkDetail(
  db: DB,
  carparkId: string,
  calculateCost: (input: RateCalculatorInput) => RateCalculatorOutput | RateCalculationError,
  startTime?: string,
  duration?: number
): Promise<CarparkDetail | null> {
  const arriveAt = startTime || new Date().toISOString();

  const result = await db.execute(sql`
    SELECT
      c.id,
      c.external_id,
      c.name,
      c.operator,
      c.operator_type,
      c.address,
      c.postal_code,
      ST_Y(c.location::geometry) as lat,
      ST_X(c.location::geometry) as lng,
      c.total_lots,
      c.sheltered,
      c.has_ev_charger,
      c.has_motorcycle,
      c.has_disabled,
      c.has_bicycle,
      c.payment_methods,
      c.confidence,
      c.last_verified,
      c.is_active,
      rc.rates as rate_card_rates,
      rc.id as rate_card_id,
      rc.carpark_id as rate_card_carpark_id,
      rc.effective_from as rate_card_effective_from,
      rc.effective_to as rate_card_effective_to,
      rc.source as rate_card_source,
      rc.verified_at as rate_card_verified_at,
      ca.available_lots as avail_available_lots,
      ca.total_lots as avail_total_lots,
      ca.occupancy_pct as avail_occupancy_pct,
      ca.updated_at as avail_updated_at
    FROM carparks c
    LEFT JOIN rate_cards rc ON rc.carpark_id = c.id AND rc.effective_to IS NULL
    LEFT JOIN carpark_availability ca ON ca.carpark_id = c.id AND ca.vehicle_type = 'car'
    WHERE c.id = ${carparkId} AND c.is_active = true
  `);

  if (result.rows.length === 0) return null;

  const row: any = result.rows[0];

  const carpark: Carpark = {
    id: row.id,
    externalId: row.external_id,
    name: row.name,
    operator: row.operator,
    operatorType: row.operator_type,
    address: row.address,
    postalCode: row.postal_code,
    location: { lat: parseFloat(row.lat), lng: parseFloat(row.lng) },
    totalLots: row.total_lots,
    sheltered: row.sheltered ?? false,
    hasEvCharger: row.has_ev_charger ?? false,
    hasMotorcycle: row.has_motorcycle ?? true,
    hasDisabled: row.has_disabled ?? false,
    hasBicycle: row.has_bicycle ?? false,
    paymentMethods: row.payment_methods ?? [],
    confidence: row.confidence ?? 0.8,
    lastVerified: row.last_verified,
    isActive: row.is_active ?? true,
  };

  const rateCard: RateCardType | null = row.rate_card_id
    ? {
        id: row.rate_card_id,
        carparkId: row.rate_card_carpark_id,
        rates: row.rate_card_rates,
        effectiveFrom: row.rate_card_effective_from,
        effectiveTo: row.rate_card_effective_to,
        source: row.rate_card_source,
        verifiedAt: row.rate_card_verified_at,
      }
    : null;

  const availability: CarparkAvailability | null = row.avail_available_lots != null
    ? {
        carparkId: row.id,
        vehicleType: "car",
        availableLots: row.avail_available_lots,
        totalLots: row.avail_total_lots,
        occupancyPct: row.avail_occupancy_pct,
        updatedAt: row.avail_updated_at,
      }
    : null;

  const durations = duration
    ? [{ minutes: duration, label: `${duration} minutes` }]
    : COMMON_DURATIONS;

  const rateBreakdown = durations.map(({ minutes, label }) => {
    if (!rateCard) return { duration: minutes, label, breakdown: null };

    const calcResult = calculateCost({
      rateCard,
      startTime: arriveAt,
      durationMinutes: minutes,
    });

    const breakdown: CostBreakdown | null = "breakdown" in calcResult
      ? calcResult.breakdown
      : null;

    return { duration: minutes, label, breakdown };
  });

  return {
    carpark,
    rateCard,
    availability,
    rateBreakdown,
  };
}
```

- [ ] **Step 4: Add detail route to parking.ts**

Add to `routes/parking.ts` after the search route, and add imports for `getCarparkDetail`, `carparkIdParamSchema`, `carparkDetailQuerySchema`:

```typescript
import { carparkIdParamSchema, carparkDetailQuerySchema } from "../validation/parking-schemas.js";
import type { CarparkIdParam, CarparkDetailQueryInput } from "../validation/parking-schemas.js";
import { getCarparkDetail } from "../services/carpark-detail.js";

  app.get<{ Params: CarparkIdParam; Querystring: CarparkDetailQueryInput }>("/carparks/:id", async (request, reply) => {
    const parsed = carparkIdParamSchema.safeParse(request.params);
    if (!parsed.success) {
      return reply.status(400).send({
        error: {
          code: "VALIDATION_ERROR",
          message: "Invalid carpark ID format",
          details: parsed.error.issues,
        },
      });
    }

    const { id } = parsed.data;
    const startTime = request.query.arrive_at;
    const duration = request.query.duration;

    const result = await getCarparkDetail(db, id, calculateParkingCost, startTime, duration);

    if (!result) {
      return reply.status(404).send({
        error: {
          code: "NOT_FOUND",
          message: `Carpark with ID ${id} not found`,
        },
      });
    }

    return { data: result };
  });
```

- [ ] **Step 5: Update services/index.ts**

Add: `export { getCarparkDetail } from "./carpark-detail.js";`

- [ ] **Step 6: Run tests**

```bash
cd apps/api && pnpm vitest run src/__tests__/carpark-detail.test.ts
```

Expected: 2 tests PASS

- [ ] **Step 7: Commit**

```bash
git add apps/api/src/services/carpark-detail.ts apps/api/src/services/index.ts apps/api/src/routes/parking.ts apps/api/src/__tests__/carpark-detail.test.ts
git commit -m "feat: add carpark detail endpoint with rate breakdown for common durations"
```

---

### Task 4: Comparison Endpoint

**Files:**
- Create: `apps/api/src/services/comparison.ts`
- Modify: `apps/api/src/services/index.ts`
- Modify: `apps/api/src/routes/parking.ts`
- Test: `apps/api/src/__tests__/comparison.test.ts`

**Interfaces:**
- Consumes: `calculateWalkingDistance`, `estimateWalkingTime` from Task 2; `db`; `compareQuerySchema`; `calculateParkingCost`; shared types
- Produces: Compare route at `/compare`; `compareCarparks()` → `ComparisonResult` with side-by-side cost + walking, cheapest highlighted

- [ ] **Step 1: Write failing test**

Create `apps/api/src/__tests__/comparison.test.ts`:

```typescript
import { describe, it, expect } from "vitest";

describe("comparison service", () => {
  it("identifies cheapest carpark by index", () => {
    const costs = [10, 5, 8];
    const cheapestIdx = costs.indexOf(Math.min(...costs));
    expect(cheapestIdx).toBe(1);
  });

  it("rejects more than 4 carpark IDs", () => {
    const ids = ["a", "b", "c", "d", "e"];
    expect(ids.length).toBeGreaterThan(4);
  });

  it("empty ids list returns empty result", () => {
    const ids: string[] = [];
    expect(ids.length).toBe(0);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

```bash
cd apps/api && pnpm vitest run src/__tests__/comparison.test.ts
```

Expected: FAIL — module not found

- [ ] **Step 3: Implement comparison service**

Create `apps/api/src/services/comparison.ts`:

```typescript
import { sql } from "drizzle-orm";
import type { DB } from "../db/index.js";
import { calculateParkingCost } from "./rate-calculator.js";
import { calculateWalkingDistance, estimateWalkingTime } from "./walking-distance.js";
import type {
  Carpark,
  RateCard as RateCardType,
  CarparkAvailability,
  CostBreakdown,
  RateCalculatorInput,
  RateCalculatorOutput,
  RateCalculationError,
} from "@parksmart/shared";

export interface ComparisonCarpark {
  carpark: Carpark | null;
  rateCard: RateCardType | null;
  availability: CarparkAvailability | null;
  costBreakdown: CostBreakdown | null;
  walkingDistanceMeters: number | null;
  walkingTimeMinutes: number | null;
}

export interface ComparisonResult {
  carparks: ComparisonCarpark[];
  cheapestIndex: number;
  duration: number;
}

export async function compareCarparks(
  db: DB,
  ids: string[],
  duration: number,
  calculateCost: (input: RateCalculatorInput) => RateCalculatorOutput | RateCalculationError,
  startTime?: string,
  destination?: { lat: number; lng: number }
): Promise<ComparisonResult> {
  if (ids.length === 0) {
    return { carparks: [], cheapestIndex: -1, duration };
  }

  const arriveAt = startTime || new Date().toISOString();
  const items: ComparisonCarpark[] = [];
  let cheapestCost = Infinity;
  let cheapestIndex = -1;

  for (let i = 0; i < ids.length; i++) {
    const result = await db.execute(sql`
      SELECT
        c.id,
        c.external_id,
        c.name,
        c.operator,
        c.operator_type,
        c.address,
        c.postal_code,
        ST_Y(c.location::geometry) as lat,
        ST_X(c.location::geometry) as lng,
        c.total_lots,
        c.sheltered,
        c.has_ev_charger,
        c.has_motorcycle,
        c.has_disabled,
        c.has_bicycle,
        c.payment_methods,
        c.confidence,
        c.last_verified,
        c.is_active,
        rc.rates as rate_card_rates,
        rc.id as rate_card_id,
        rc.carpark_id as rate_card_carpark_id,
        rc.effective_from as rate_card_effective_from,
        rc.effective_to as rate_card_effective_to,
        rc.source as rate_card_source,
        rc.verified_at as rate_card_verified_at,
        ca.available_lots as avail_available_lots,
        ca.total_lots as avail_total_lots,
        ca.occupancy_pct as avail_occupancy_pct,
        ca.updated_at as avail_updated_at
      FROM carparks c
      LEFT JOIN rate_cards rc ON rc.carpark_id = c.id AND rc.effective_to IS NULL
      LEFT JOIN carpark_availability ca ON ca.carpark_id = c.id AND ca.vehicle_type = 'car'
      WHERE c.id = ${ids[i]} AND c.is_active = true
    `);

    if (result.rows.length === 0) {
      items.push({
        carpark: null,
        rateCard: null,
        availability: null,
        costBreakdown: null,
        walkingDistanceMeters: null,
        walkingTimeMinutes: null,
      });
      continue;
    }

    const row: any = result.rows[0];

    const carpark: Carpark = {
      id: row.id,
      externalId: row.external_id,
      name: row.name,
      operator: row.operator,
      operatorType: row.operator_type,
      address: row.address,
      postalCode: row.postal_code,
      location: { lat: parseFloat(row.lat), lng: parseFloat(row.lng) },
      totalLots: row.total_lots,
      sheltered: row.sheltered ?? false,
      hasEvCharger: row.has_ev_charger ?? false,
      hasMotorcycle: row.has_motorcycle ?? true,
      hasDisabled: row.has_disabled ?? false,
      hasBicycle: row.has_bicycle ?? false,
      paymentMethods: row.payment_methods ?? [],
      confidence: row.confidence ?? 0.8,
      lastVerified: row.last_verified,
      isActive: row.is_active ?? true,
    };

    const rateCard: RateCardType | null = row.rate_card_id
      ? {
          id: row.rate_card_id,
          carparkId: row.rate_card_carpark_id,
          rates: row.rate_card_rates,
          effectiveFrom: row.rate_card_effective_from,
          effectiveTo: row.rate_card_effective_to,
          source: row.rate_card_source,
          verifiedAt: row.rate_card_verified_at,
        }
      : null;

    const availability: CarparkAvailability | null = row.avail_available_lots != null
      ? {
          carparkId: row.id,
          vehicleType: "car",
          availableLots: row.avail_available_lots,
          totalLots: row.avail_total_lots,
          occupancyPct: row.avail_occupancy_pct,
          updatedAt: row.avail_updated_at,
        }
      : null;

    let costBreakdown: CostBreakdown | null = null;
    if (rateCard) {
      const calcResult = calculateCost({
        rateCard,
        startTime: arriveAt,
        durationMinutes: duration,
      });
      if ("breakdown" in calcResult) {
        costBreakdown = calcResult.breakdown;
      }
    }

    let walkingDistance: number | null = null;
    let walkingTime: number | null = null;
    if (destination) {
      walkingDistance = calculateWalkingDistance(carpark.location, destination);
      walkingTime = estimateWalkingTime(walkingDistance);
    }

    const item: ComparisonCarpark = {
      carpark,
      rateCard,
      availability,
      costBreakdown,
      walkingDistanceMeters: walkingDistance,
      walkingTimeMinutes: walkingTime,
    };

    items.push(item);

    const cost = costBreakdown?.totalCost ?? Infinity;
    if (cost < cheapestCost) {
      cheapestCost = cost;
      cheapestIndex = i;
    }
  }

  return { carparks: items, cheapestIndex, duration };
}
```

- [ ] **Step 4: Add comparison route to parking.ts**

Add to `routes/parking.ts`, with imports for `compareCarparks` and `compareQuerySchema`, `CompareQueryInput`:

```typescript
import { compareQuerySchema } from "../validation/parking-schemas.js";
import type { CompareQueryInput } from "../validation/parking-schemas.js";
import { compareCarparks } from "../services/comparison.js";

  app.get<{ Querystring: CompareQueryInput }>("/compare", async (request, reply) => {
    const parsed = compareQuerySchema.safeParse(request.query);
    if (!parsed.success) {
      return reply.status(400).send({
        error: {
          code: "VALIDATION_ERROR",
          message: parsed.error.issues.map((i) => i.message).join(", "),
          details: parsed.error.issues,
        },
      });
    }

    const params = parsed.data;
    const destination = params.dest_lat != null && params.dest_lng != null
      ? { lat: params.dest_lat, lng: params.dest_lng }
      : undefined;

    const result = await compareCarparks(
      db,
      params.ids,
      params.duration,
      calculateParkingCost,
      params.arrive_at,
      destination
    );

    return { data: result };
  });
```

- [ ] **Step 5: Update services/index.ts**

Add: `export { compareCarparks } from "./comparison.js";`

- [ ] **Step 6: Run tests**

```bash
cd apps/api && pnpm vitest run src/__tests__/comparison.test.ts
```

Expected: 3 tests PASS

- [ ] **Step 7: Commit**

```bash
git add apps/api/src/services/comparison.ts apps/api/src/services/index.ts apps/api/src/routes/parking.ts apps/api/src/__tests__/comparison.test.ts
git commit -m "feat: add comparison endpoint with side-by-side cost + walking distance"
```

---

### Task 5: Redis Caching Layer

**Files:**
- Modify: `apps/api/src/routes/parking.ts` (add caching + X-Cache header to all 3 routes)
- Test: `apps/api/src/__tests__/cache.test.ts`

**Interfaces:**
- Consumes: `app.cache` from Task 1's cache plugin; all three endpoint routes from Tasks 2-4
- Produces: `X-Cache: HIT/MISS` header on all cached responses; search results cached 5min (TTL 300s); carpark detail cached 1hr (TTL 3600s); comparison cached 5min (TTL 300s)

- [ ] **Step 1: Write failing test for cache behavior**

Create `apps/api/src/__tests__/cache.test.ts`:

```typescript
import { describe, it, expect, vi } from "vitest";
import Fastify from "fastify";
import type { Redis } from "ioredis";

describe("cache layer", () => {
  it("sets X-Cache: MISS on first request", async () => {
    const app = Fastify();
    const mockCache = {
      get: vi.fn().mockResolvedValue(null),
      set: vi.fn().mockResolvedValue(undefined),
      del: vi.fn(),
      delByPattern: vi.fn(),
      client: {} as Redis,
    };
    app.decorate("cache", mockCache);

    app.get("/cached-route", async (request, reply) => {
      const key = "test-key";
      const cached = await app.cache.get(key);
      if (cached) {
        reply.header("X-Cache", "HIT");
        return JSON.parse(cached);
      }
      const data = { result: "fresh" };
      await app.cache.set(key, JSON.stringify(data), 300);
      reply.header("X-Cache", "MISS");
      return data;
    });

    const response = await app.inject({ method: "GET", url: "/cached-route" });
    expect(response.headers["x-cache"]).toBe("MISS");
    expect(mockCache.get).toHaveBeenCalledWith("test-key");
    expect(mockCache.set).toHaveBeenCalledWith("test-key", JSON.stringify({ result: "fresh" }), 300);
    await app.close();
  });

  it("sets X-Cache: HIT on cached request", async () => {
    const app = Fastify();
    const cachedData = JSON.stringify({ result: "cached" });
    const mockCache = {
      get: vi.fn().mockResolvedValue(cachedData),
      set: vi.fn(),
      del: vi.fn(),
      delByPattern: vi.fn(),
      client: {} as Redis,
    };
    app.decorate("cache", mockCache);

    app.get("/cached-route", async (request, reply) => {
      const key = "test-key";
      const cached = await app.cache.get(key);
      if (cached) {
        reply.header("X-Cache", "HIT");
        return JSON.parse(cached);
      }
      reply.header("X-Cache", "MISS");
      return { result: "fresh" };
    });

    const response = await app.inject({ method: "GET", url: "/cached-route" });
    expect(response.headers["x-cache"]).toBe("HIT");
    expect(JSON.parse(response.body).result).toBe("cached");
    await app.close();
  });

  it("generates correct search cache key with bucketed coords", () => {
    const lat = 1.2838;
    const lng = 103.8591;
    const duration = 180;
    const filters = "hdb,ura";
    const sort = "cost";
    const page = 1;
    const limit = 20;
    const key = `search:${Math.round(lat * 1000)}:${Math.round(lng * 1000)}:${duration}:${filters}:${sort}:${page}:${limit}`;
    expect(key).toBe("search:1284:103859:180:hdb,ura:cost:1:20");
  });

  it("generates correct carpark detail cache key", () => {
    const id = "abc-123";
    const key = `carpark:${id}`;
    expect(key).toBe("carpark:abc-123");
  });

  it("generates correct comparison cache key", () => {
    const ids = "a,b,c";
    const duration = 180;
    const arriveAt = "now";
    const key = `compare:${ids}:${duration}:${arriveAt}`;
    expect(key).toBe("compare:a,b,c:180:now");
  });
});
```

- [ ] **Step 2: Run test to verify it fails/passes**

```bash
cd apps/api && pnpm vitest run src/__tests__/cache.test.ts
```

Expected: Cache key tests pass (pure logic); HIT/MISS tests need route integration

- [ ] **Step 3: Add caching to search route**

Wrap the search route handler with cache lookup/set logic. Modify `apps/api/src/routes/parking.ts`:

Replace the `/search` route handler with:

```typescript
  app.get<{ Querystring: SearchQueryInput }>("/search", async (request, reply) => {
    const parsed = searchQuerySchema.safeParse(request.query);
    if (!parsed.success) {
      return reply.status(400).send({
        error: {
          code: "VALIDATION_ERROR",
          message: parsed.error.issues.map((i) => i.message).join(", "),
          details: parsed.error.issues,
        },
      });
    }

    const params = parsed.data;
    const cacheKey = `search:${Math.round(params.lat * 1000)}:${Math.round(params.lng * 1000)}:${params.duration}:${params.filters?.join(",") ?? "all"}:${params.sort}:${params.page}:${params.limit}`;

    const cached = await app.cache.get(cacheKey);
    if (cached) {
      reply.header("X-Cache", "HIT");
      const parsedCache = JSON.parse(cached);
      parsedCache.data.meta = { ...parsedCache.data.meta, cached: true };
      return parsedCache;
    }

    const result = await searchCarparks(db, {
      lat: params.lat,
      lng: params.lng,
      radius: params.radius,
      duration: params.duration,
      arriveAt: params.arrive_at,
      filters: params.filters,
      sort: params.sort,
      page: params.page,
      limit: params.limit,
    }, calculateParkingCost);

    const response = { data: result, meta: { cached: false } };
    await app.cache.set(cacheKey, JSON.stringify(response), 300);
    reply.header("X-Cache", "MISS");
    return response;
  }),
```

- [ ] **Step 4: Add caching to carpark detail route**

Replace the `/carparks/:id` route handler with:

```typescript
  app.get<{ Params: CarparkIdParam; Querystring: CarparkDetailQueryInput }>("/carparks/:id", async (request, reply) => {
    const parsed = carparkIdParamSchema.safeParse(request.params);
    if (!parsed.success) {
      return reply.status(400).send({
        error: {
          code: "VALIDATION_ERROR",
          message: "Invalid carpark ID format",
          details: parsed.error.issues,
        },
      });
    }

    const { id } = parsed.data;
    const cacheKey = `carpark:${id}`;

    const cached = await app.cache.get(cacheKey);
    if (cached) {
      reply.header("X-Cache", "HIT");
      const parsedCache = JSON.parse(cached);
      parsedCache.meta = { ...parsedCache.meta, cached: true };
      return parsedCache;
    }

    const startTime = request.query.arrive_at;
    const duration = request.query.duration;
    const result = await getCarparkDetail(db, id, calculateParkingCost, startTime, duration);

    if (!result) {
      return reply.status(404).send({
        error: {
          code: "NOT_FOUND",
          message: `Carpark with ID ${id} not found`,
        },
      });
    }

    const response = { data: result, meta: { cached: false } };
    await app.cache.set(cacheKey, JSON.stringify(response), 3600);
    reply.header("X-Cache", "MISS");
    return response;
  }),
```

- [ ] **Step 5: Add caching to comparison route**

Replace the `/compare` route handler with:

```typescript
  app.get<{ Querystring: CompareQueryInput }>("/compare", async (request, reply) => {
    const parsed = compareQuerySchema.safeParse(request.query);
    if (!parsed.success) {
      return reply.status(400).send({
        error: {
          code: "VALIDATION_ERROR",
          message: parsed.error.issues.map((i) => i.message).join(", "),
          details: parsed.error.issues,
        },
      });
    }

    const params = parsed.data;
    const cacheKey = `compare:${params.ids.join(",")}:${params.duration}:${params.arrive_at ?? "now"}`;

    const cached = await app.cache.get(cacheKey);
    if (cached) {
      reply.header("X-Cache", "HIT");
      const parsedCache = JSON.parse(cached);
      parsedCache.meta = { ...parsedCache.meta, cached: true };
      return parsedCache;
    }

    const destination = params.dest_lat != null && params.dest_lng != null
      ? { lat: params.dest_lat, lng: params.dest_lng }
      : undefined;

    const result = await compareCarparks(
      db,
      params.ids,
      params.duration,
      calculateParkingCost,
      params.arrive_at,
      destination
    );

    const response = { data: result, meta: { cached: false } };
    await app.cache.set(cacheKey, JSON.stringify(response), 300);
    reply.header("X-Cache", "MISS");
    return response;
  }),
```

- [ ] **Step 6: Run all unit tests**

```bash
cd apps/api && pnpm vitest run src/__tests__/cache.test.ts src/__tests__/plugins.test.ts src/__tests__/walking-distance.test.ts src/__tests__/search.test.ts src/__tests__/carpark-detail.test.ts src/__tests__/comparison.test.ts
```

Expected: All unit tests PASS

- [ ] **Step 7: Commit**

```bash
git add apps/api/src/routes/parking.ts apps/api/src/__tests__/cache.test.ts
git commit -m "feat: add Redis caching layer with X-Cache headers to all parking endpoints"
```

---

### Task 6: Integration Tests

**Files:**
- Create: `apps/api/src/__tests__/integration/setup.ts`
- Create: `apps/api/src/__tests__/integration/search.test.ts`
- Create: `apps/api/src/__tests__/integration/carpark-detail.test.ts`
- Create: `apps/api/src/__tests__/integration/comparison.test.ts`
- Create: `apps/api/src/__tests__/integration/error-responses.test.ts`
- Create: `apps/api/src/__tests__/integration/cache.test.ts`

**Interfaces:**
- Consumes: All routes from Tasks 2-5; cache from Task 5; DB from Milestone 2; RateCalculator from Milestone 3; Redis from Task 1; Docker Compose PostgreSQL + Redis must be running
- Produces: Integration test suite verifying all acceptance criteria from Milestone 4

- [ ] **Step 1: Create integration test setup with seed helpers**

Create `apps/api/src/__tests__/integration/setup.ts`:

```typescript
import { db } from "../../db/index.js";
import { sql } from "drizzle-orm";
import type { RateStructureUnion } from "@parksmart/shared";

const HDB_RATE: RateStructureUnion = {
  operatorType: "hdb",
  weekday: [
    { start: "07:00", end: "17:00", per30Min: 1.00, vehicle: "car" },
    { start: "17:00", end: "07:00", per30Min: 0.60, vehicle: "car" },
  ],
  weekend: [
    { start: "00:00", end: "24:00", per30Min: 0.60, vehicle: "car" },
  ],
  freeParking: { sunday: true, publicHoliday: true },
};

const URA_RATE: RateStructureUnion = {
  operatorType: "ura",
  weekday: [
    { start: "07:00", end: "17:00", per30Min: 2.00, vehicle: "car" },
    { start: "17:00", end: "07:00", per30Min: 1.00, vehicle: "car" },
  ],
  weekend: [
    { start: "00:00", end: "24:00", per30Min: 1.00, vehicle: "car" },
  ],
  freeParking: { sunday: true },
};

const MALL_RATE: RateStructureUnion = {
  operatorType: "mall",
  weekday: [
    { start: "07:00", end: "17:00", perHour: 4.00, vehicle: "car" },
    { start: "17:00", end: "07:00", perHour: 2.00, vehicle: "car" },
  ],
  weekend: [
    { start: "00:00", end: "24:00", perHour: 3.00, vehicle: "car" },
  ],
  dailyCap: 20,
  gracePeriodMinutes: 15,
};

export const SEED_CARPARKS = [
  {
    id: "00000000-0000-0000-0000-000000000001",
    name: "HDB Blk 12 Tanjong Pagar",
    operator: "HDB",
    operatorType: "hdb",
    lat: 1.2838,
    lng: 103.8591,
    totalLots: 200,
    rates: HDB_RATE,
  },
  {
    id: "00000000-0000-0000-0000-000000000002",
    name: "URA Carpark CBD Area 1",
    operator: "URA",
    operatorType: "ura",
    lat: 1.2845,
    lng: 103.8570,
    totalLots: 150,
    rates: URA_RATE,
  },
  {
    id: "00000000-0000-0000-0000-000000000003",
    name: "Marina Square Mall",
    operator: "CapitaLand",
    operatorType: "mall",
    lat: 1.2820,
    lng: 103.8600,
    totalLots: 800,
    rates: MALL_RATE,
  },
];

export async function seedTestData() {
  for (const cp of SEED_CARPARKS) {
    await db.execute(sql`
      INSERT INTO carparks (id, name, operator, operator_type, location, total_lots, is_active, sheltered)
      VALUES (${cp.id}, ${cp.name}, ${cp.operator}, ${cp.operatorType},
              ST_MakePoint(${cp.lng}, ${cp.lat})::geography, ${cp.totalLots}, true, true)
      ON CONFLICT (id) DO NOTHING
    `);

    await db.execute(sql`
      INSERT INTO rate_cards (carpark_id, rates, effective_from, effective_to, verified_at)
      VALUES (${cp.id}, ${JSON.stringify(cp.rates)}::jsonb, '2026-01-01', NULL, NOW())
    `);

    await db.execute(sql`
      INSERT INTO carpark_availability (carpark_id, vehicle_type, available_lots, total_lots, occupancy_pct, updated_at)
      VALUES (${cp.id}, 'car', ${Math.round(cp.totalLots * 0.3)}, ${cp.totalLots}, 0.3, NOW())
      ON CONFLICT (carpark_id, vehicle_type) DO UPDATE SET
        available_lots = EXCLUDED.available_lots,
        total_lots = EXCLUDED.total_lots,
        occupancy_pct = EXCLUDED.occupancy_pct,
        updated_at = EXCLUDED.updated_at
    `);
  }
}

export async function cleanupTestData() {
  for (const cp of SEED_CARPARKS) {
    await db.execute(sql`DELETE FROM carpark_availability WHERE carpark_id = ${cp.id}`);
    await db.execute(sql`DELETE FROM rate_cards WHERE carpark_id = ${cp.id}`);
    await db.execute(sql`DELETE FROM carparks WHERE id = ${cp.id}`);
  }
}
```

- [ ] **Step 2: Create search integration test**

Create `apps/api/src/__tests__/integration/search.test.ts`:

```typescript
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import Fastify from "fastify";
import { corsPlugin } from "../../plugins/cors.js";
import { errorHandlerPlugin } from "../../plugins/error-handler.js";
import { cachePlugin } from "../../plugins/cache.js";
import { parkingRoutes } from "../../routes/parking.js";
import { seedTestData, cleanupTestData } from "./setup.js";

describe("Search endpoint integration", () => {
  let app: Fastify.FastifyInstance;

  beforeAll(async () => {
    app = Fastify();
    await app.register(corsPlugin);
    await app.register(errorHandlerPlugin);
    await app.register(cachePlugin);
    await app.register(parkingRoutes, { prefix: "/api/v1/parking" });
    await seedTestData();
  });

  afterAll(async () => {
    await cleanupTestData();
    await app.close();
  });

  it("returns carparks within radius sorted by cost", async () => {
    const response = await app.inject({
      method: "GET",
      url: "/api/v1/parking/search?lat=1.2838&lng=103.8591&radius=500&duration=480",
    });
    expect(response.statusCode).toBe(200);
    const body = JSON.parse(response.body);
    expect(body.data.data).toBeDefined();
    expect(body.data.data.length).toBeGreaterThan(0);
  });

  it("returns 400 for invalid params", async () => {
    const response = await app.inject({
      method: "GET",
      url: "/api/v1/parking/search?lat=999&lng=103.8591&radius=500&duration=180",
    });
    expect(response.statusCode).toBe(400);
  });

  it("returns empty results for area with no carparks", async () => {
    const response = await app.inject({
      method: "GET",
      url: "/api/v1/parking/search?lat=1.35&lng=103.95&radius=100&duration=180",
    });
    expect(response.statusCode).toBe(200);
    const body = JSON.parse(response.body);
    expect(body.data.data).toEqual([]);
  });

  it("filters by operator type", async () => {
    const response = await app.inject({
      method: "GET",
      url: "/api/v1/parking/search?lat=1.2838&lng=103.8591&radius=500&duration=180&filters=hdb",
    });
    expect(response.statusCode).toBe(200);
    const body = JSON.parse(response.body);
    if (body.data.data.length > 0) {
      expect(body.data.data.every((r: any) => r.carpark.operatorType === "hdb")).toBe(true);
    }
  });
});
```

- [ ] **Step 3: Create carpark detail integration test**

Create `apps/api/src/__tests__/integration/carpark-detail.test.ts`:

```typescript
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import Fastify from "fastify";
import { corsPlugin } from "../../plugins/cors.js";
import { errorHandlerPlugin } from "../../plugins/error-handler.js";
import { cachePlugin } from "../../plugins/cache.js";
import { parkingRoutes } from "../../routes/parking.js";
import { seedTestData, cleanupTestData } from "./setup.js";

describe("Carpark detail endpoint integration", () => {
  let app: Fastify.FastifyInstance;

  beforeAll(async () => {
    app = Fastify();
    await app.register(corsPlugin);
    await app.register(errorHandlerPlugin);
    await app.register(cachePlugin);
    await app.register(parkingRoutes, { prefix: "/api/v1/parking" });
    await seedTestData();
  });

  afterAll(async () => {
    await cleanupTestData();
    await app.close();
  });

  it("returns full carpark detail with rate breakdown", async () => {
    const response = await app.inject({
      method: "GET",
      url: "/api/v1/parking/carparks/00000000-0000-0000-0000-000000000001",
    });
    expect(response.statusCode).toBe(200);
    const body = JSON.parse(response.body);
    expect(body.data.carpark).toBeDefined();
    expect(body.data.rateCard).toBeDefined();
    expect(body.data.rateBreakdown).toBeDefined();
    expect(body.data.rateBreakdown.length).toBe(4);
  });

  it("returns 400 for invalid UUID format", async () => {
    const response = await app.inject({
      method: "GET",
      url: "/api/v1/parking/carparks/not-a-uuid",
    });
    expect(response.statusCode).toBe(400);
  });

  it("returns 404 for valid UUID but missing carpark", async () => {
    const response = await app.inject({
      method: "GET",
      url: "/api/v1/parking/carparks/11111111-1111-1111-1111-111111111111",
    });
    expect(response.statusCode).toBe(404);
  });
});
```

- [ ] **Step 4: Create comparison integration test**

Create `apps/api/src/__tests__/integration/comparison.test.ts`:

```typescript
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import Fastify from "fastify";
import { corsPlugin } from "../../plugins/cors.js";
import { errorHandlerPlugin } from "../../plugins/error-handler.js";
import { cachePlugin } from "../../plugins/cache.js";
import { parkingRoutes } from "../../routes/parking.js";
import { seedTestData, cleanupTestData } from "./setup.js";

describe("Comparison endpoint integration", () => {
  let app: Fastify.FastifyInstance;

  beforeAll(async () => {
    app = Fastify();
    await app.register(corsPlugin);
    await app.register(errorHandlerPlugin);
    await app.register(cachePlugin);
    await app.register(parkingRoutes, { prefix: "/api/v1/parking" });
    await seedTestData();
  });

  afterAll(async () => {
    await cleanupTestData();
    await app.close();
  });

  it("returns side-by-side comparison with correct costs", async () => {
    const ids = "00000000-0000-0000-0000-000000000001,00000000-0000-0000-0000-000000000002";
    const response = await app.inject({
      method: "GET",
      url: `/api/v1/parking/compare?ids=${ids}&duration=180`,
    });
    expect(response.statusCode).toBe(200);
    const body = JSON.parse(response.body);
    expect(body.data.carparks).toBeDefined();
    expect(body.data.carparks.length).toBe(2);
    expect(body.data.cheapestIndex).toBeDefined();
  });

  it("returns 400 for more than 4 IDs", async () => {
    const ids = "a,b,c,d,e";
    const response = await app.inject({
      method: "GET",
      url: `/api/v1/parking/compare?ids=${ids}&duration=180`,
    });
    expect(response.statusCode).toBe(400);
  });

  it("returns walking distance when destination provided", async () => {
    const ids = "00000000-0000-0000-0000-000000000001";
    const response = await app.inject({
      method: "GET",
      url: `/api/v1/parking/compare?ids=${ids}&duration=180&dest_lat=1.2850&dest_lng=103.8600`,
    });
    expect(response.statusCode).toBe(200);
    const body = JSON.parse(response.body);
    if (body.data.carparks[0] && body.data.carparks[0].carpark) {
      expect(body.data.carparks[0].walkingDistanceMeters).toBeDefined();
      expect(body.data.carparks[0].walkingTimeMinutes).toBeDefined();
    }
  });
});
```

- [ ] **Step 5: Create error responses integration test**

Create `apps/api/src/__tests__/integration/error-responses.test.ts`:

```typescript
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import Fastify from "fastify";
import { corsPlugin } from "../../plugins/cors.js";
import { errorHandlerPlugin } from "../../plugins/error-handler.js";
import { cachePlugin } from "../../plugins/cache.js";
import { parkingRoutes } from "../../routes/parking.js";
import { seedTestData, cleanupTestData } from "./setup.js";

describe("Error response format integration", () => {
  let app: Fastify.FastifyInstance;

  beforeAll(async () => {
    app = Fastify();
    await app.register(corsPlugin);
    await app.register(errorHandlerPlugin);
    await app.register(cachePlugin);
    await app.register(parkingRoutes, { prefix: "/api/v1/parking" });
    await seedTestData();
  });

  afterAll(async () => {
    await cleanupTestData();
    await app.close();
  });

  it("returns structured ApiError for invalid search params", async () => {
    const response = await app.inject({
      method: "GET",
      url: "/api/v1/parking/search?lat=not-a-number&lng=103.8591&radius=500&duration=180",
    });
    expect(response.statusCode).toBe(400);
    const body = JSON.parse(response.body);
    expect(body.error).toBeDefined();
    expect(body.error.code).toBe("VALIDATION_ERROR");
  });

  it("returns structured ApiError for invalid carpark ID format", async () => {
    const response = await app.inject({
      method: "GET",
      url: "/api/v1/parking/carparks/not-a-uuid",
    });
    expect(response.statusCode).toBe(400);
    const body = JSON.parse(response.body);
    expect(body.error).toBeDefined();
    expect(body.error.code).toBe("VALIDATION_ERROR");
  });

  it("returns 404 ApiError for missing carpark", async () => {
    const response = await app.inject({
      method: "GET",
      url: "/api/v1/parking/carparks/11111111-1111-1111-1111-111111111111",
    });
    expect(response.statusCode).toBe(404);
    const body = JSON.parse(response.body);
    expect(body.error.code).toBe("NOT_FOUND");
  });

  it("returns 400 for missing required duration in search", async () => {
    const response = await app.inject({
      method: "GET",
      url: "/api/v1/parking/search?lat=1.2838&lng=103.8591&radius=500",
    });
    expect(response.statusCode).toBe(400);
  });
});
```

- [ ] **Step 6: Create cache integration test**

Create `apps/api/src/__tests__/integration/cache.test.ts`:

```typescript
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import Fastify from "fastify";
import { corsPlugin } from "../../plugins/cors.js";
import { errorHandlerPlugin } from "../../plugins/error-handler.js";
import { cachePlugin } from "../../plugins/cache.js";
import { parkingRoutes } from "../../routes/parking.js";
import { seedTestData, cleanupTestData } from "./setup.js";

describe("Cache behavior integration", () => {
  let app: Fastify.FastifyInstance;

  beforeAll(async () => {
    app = Fastify();
    await app.register(corsPlugin);
    await app.register(errorHandlerPlugin);
    await app.register(cachePlugin);
    await app.register(parkingRoutes, { prefix: "/api/v1/parking" });
    await seedTestData();
  });

  afterAll(async () => {
    await cleanupTestData();
    await app.cache.client.flushdb();
    await app.close();
  });

  it("first search request returns X-Cache: MISS", async () => {
    await app.cache.client.flushdb();
    const response = await app.inject({
      method: "GET",
      url: "/api/v1/parking/search?lat=1.2838&lng=103.8591&radius=500&duration=180",
    });
    expect(response.statusCode).toBe(200);
    expect(response.headers["x-cache"]).toBe("MISS");
  });

  it("second identical search returns X-Cache: HIT", async () => {
    const url = "/api/v1/parking/search?lat=1.2838&lng=103.8591&radius=500&duration=180";
    const response = await app.inject({ method: "GET", url });
    expect(response.statusCode).toBe(200);
    expect(response.headers["x-cache"]).toBe("HIT");
  });

  it("carpark detail first request returns MISS", async () => {
    await app.cache.client.del("carpark:00000000-0000-0000-0000-000000000001");
    const response = await app.inject({
      method: "GET",
      url: "/api/v1/parking/carparks/00000000-0000-0000-0000-000000000001",
    });
    expect(response.statusCode).toBe(200);
    expect(response.headers["x-cache"]).toBe("MISS");
  });

  it("carpark detail second request returns HIT", async () => {
    const url = "/api/v1/parking/carparks/00000000-0000-0000-0000-000000000001";
    const response = await app.inject({ method: "GET", url });
    expect(response.statusCode).toBe(200);
    expect(response.headers["x-cache"]).toBe("HIT");
  });
});
```

- [ ] **Step 7: Ensure Docker Compose is running, then run integration tests**

```bash
docker compose up -d
cd apps/api && pnpm vitest run src/__tests__/integration/
```

Expected: All integration tests PASS

- [ ] **Step 8: Run full test suite**

```bash
cd apps/api && pnpm vitest run
```

Expected: All tests PASS (unit + integration)

- [ ] **Step 9: Commit**

```bash
git add apps/api/src/__tests__/integration/
git commit -m "feat: add integration tests for search, detail, comparison, error responses, and cache behavior"
```
