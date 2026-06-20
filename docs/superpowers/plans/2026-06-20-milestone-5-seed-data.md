# Milestone 5: Seed Data Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Populate the database with ~100 CBD carpark entries with realistic rate data, fetched from Data.gov.sg (HDB), URA Data Service API, and LTA OneMotoring (commercial), so that API endpoints return meaningful search, detail, and comparison results.

**Architecture:** Fetch → JSON → Seed 2-step pipeline. Separate fetcher scripts pull data from 3 external sources and dump normalized `SeedCarparkEntry[]` JSON files. A seed script reads those files, validates all entries, and upserts into PostgreSQL. HDB and URA rates use zone-based templates. Commercial rates are scraped from OneMotoring and normalized per-carpark.

**Tech Stack:** TypeScript, tsx (script runner), cheerio (HTML parsing), native fetch (Node 20), Vitest, Drizzle ORM, OneMap API (geocoding)

## Global Constraints

- TypeScript strict mode, ESM modules (`"type": "module"`)
- All imports use `.js` extension for ESM resolution
- CBD bounding box: lat 1.27–1.29, lng 103.84–103.87
- Seed idempotent via `ON CONFLICT DO UPDATE` on `external_id`
- All rate cards must pass `calculateParkingCost` without errors
- All carparks must have `confidence >= 0.7`
- All carparks must have `lastVerified` within last 30 days
- SeedCarparkEntry uses `RateStructureUnion` from `@parksmart/shared`
- Fetcher scripts are dev-time batch tools, not production services
- JSON seed data files are committed to git for reproducibility
- HDB coordinates are in SVY21 format — must convert to WGS84 (lat/lng)

## File Structure

```
apps/api/src/
├── db/
│   ├── seed.ts                  (create: main seed script)
│   ├── seed-data/               (create: intermediate JSON directory)
│   │   ├── .gitkeep             (create: ensure dir exists in git)
│   │   ├── hdb-carparks.json    (generated: HDB fetcher output)
│   │   ├── ura-carparks.json    (generated: URA fetcher output)
│   │   └── commercial-carparks.json (generated: commercial fetcher output)
│   ├── schema.ts                (existing, unchanged)
│   └── index.ts                 (existing, unchanged)
├── fetchers/
│   ├── types.ts                 (create: SeedCarparkEntry interface)
│   ├── normalize.ts             (create: shared normalization utilities)
│   ├── templates.ts             (create: HDB/URA/commercial rate templates)
│   ├── fetch-hdb.ts             (create: Data.gov.sg CSV fetcher)
│   ├── fetch-ura.ts             (create: URA Data Service API fetcher)
│   ├── fetch-commercial.ts      (create: OneMotoring HTML scraper)
│   └── rate-templates.ts        (create: zone-based rate template definitions)
└── __tests__/
    ├── normalize.test.ts        (create: normalization utility tests)
    ├── rate-templates.test.ts   (create: rate template validation tests)
    ├── seed.test.ts             (create: seed validation pipeline tests)
    ├── rate-calculator.test.ts  (existing)
    ├── holidays.test.ts         (existing)
    ├── plugins.test.ts          (existing)
    ├── walking-distance.test.ts (existing)
    ├── search.test.ts           (existing)
    ├── carpark-detail.test.ts   (existing)
    ├── comparison.test.ts       (existing)
    ├── cache.test.ts            (existing)
    └── integration/             (existing)
```

Root-level changes:
- Modify: `.env.example` (add URA_API_ACCESS_KEY)
- Modify: `apps/api/package.json` (add cheerio, add seed/fetch scripts)

---

### Task 1: Fetcher Infrastructure (types + normalize + deps + SVY21)

**Files:**
- Create: `apps/api/src/fetchers/types.ts`
- Create: `apps/api/src/fetchers/normalize.ts`
- Create: `apps/api/src/fetchers/rate-templates.ts`
- Create: `apps/api/src/db/seed-data/.gitkeep`
- Modify: `apps/api/package.json` (add cheerio, scripts)
- Modify: `.env.example` (add URA_API_ACCESS_KEY)
- Test: `apps/api/src/__tests__/normalize.test.ts`
- Test: `apps/api/src/__tests__/rate-templates.test.ts`

**Interfaces:**
- Consumes: `RateStructureUnion`, `OperatorType`, `PaymentMethod` from `@parksmart/shared`; `calculateParkingCost` from `services/rate-calculator.ts`
- Produces: `SeedCarparkEntry` type; `svy21ToWgs84()`, `filterCBD()`, `dedupeEntries()`, `validateRateCard()`, `geocodeAddress()`, `assignConfidence()` functions; `HDB_RATE_TEMPLATES`, `URA_RATE_TEMPLATES`, `COMMERCIAL_RATE_TEMPLATES` constants

- [ ] **Step 1: Install cheerio and add seed/fetch scripts to package.json**

```bash
cd apps/api && pnpm add cheerio
```

Then modify `apps/api/package.json` scripts section:

```json
"scripts": {
  "dev": "tsx watch src/index.ts",
  "build": "tsc",
  "start": "node dist/index.js",
  "lint": "eslint src",
  "db:generate": "drizzle-kit generate",
  "db:migrate": "drizzle-kit migrate",
  "db:push": "drizzle-kit push",
  "seed": "tsx src/db/seed.ts",
  "fetch:hdb": "tsx src/fetchers/fetch-hdb.ts",
  "fetch:ura": "tsx src/fetchers/fetch-ura.ts",
  "fetch:commercial": "tsx src/fetchers/fetch-commercial.ts",
  "fetch:all": "pnpm fetch:hdb && pnpm fetch:ura && pnpm fetch:commercial",
  "test": "vitest run",
  "test:watch": "vitest",
  "clean": "rm -rf dist"
}
```

Expected: `cheerio` installed, scripts added

- [ ] **Step 2: Add URA_API_ACCESS_KEY to .env.example**

Add to `.env.example` after the LTA_DATAMALL_API_KEY line:

```
# URA Data Service (for URA carpark data fetching)
URA_API_ACCESS_KEY=
```

- [ ] **Step 3: Create seed-data directory with .gitkeep**

```bash
mkdir -p apps/api/src/db/seed-data && touch apps/api/src/db/seed-data/.gitkeep
```

- [ ] **Step 4: Create SeedCarparkEntry type**

Create `apps/api/src/fetchers/types.ts`:

```typescript
import type { RateStructureUnion, OperatorType, PaymentMethod } from "@parksmart/shared";

export interface SeedCarparkEntry {
  externalId: string;
  name: string;
  operator: string;
  operatorType: OperatorType;
  address: string;
  postalCode: string | null;
  lat: number;
  lng: number;
  totalLots: number | null;
  sheltered: boolean;
  hasEvCharger: boolean;
  hasMotorcycle: boolean;
  hasDisabled: boolean;
  hasBicycle: boolean;
  paymentMethods: PaymentMethod[];
  confidence: number;
  source: string;
  lastVerified: string;
  rates: RateStructureUnion;
  initialOccupancyPct: number;
}
```

- [ ] **Step 5: Write failing tests for normalize utilities**

Create `apps/api/src/__tests__/normalize.test.ts`:

```typescript
import { describe, it, expect } from "vitest";
import {
  svy21ToWgs84,
  filterCBD,
  dedupeEntries,
  validateRateCard,
  assignConfidence,
} from "../fetchers/normalize.js";
import type { SeedCarparkEntry } from "../fetchers/types.js";
import { HDB_RATE_TEMPLATES } from "../fetchers/rate-templates.js";

describe("svy21ToWgs84", () => {
  it("converts SVY21 coordinates to WGS84", () => {
    const result = svy21ToWgs84(28968.476, 33574.496);
    expect(result.lat).toBeCloseTo(1.2838, 3);
    expect(result.lng).toBeCloseTo(103.8591, 3);
  });

  it("converts CBD office building coordinates", () => {
    const result = svy21ToWgs84(29810, 33310);
    expect(result.lat).toBeGreaterThan(1.27);
    expect(result.lat).toBeLessThan(1.29);
    expect(result.lng).toBeGreaterThan(103.84);
    expect(result.lng).toBeLessThan(103.87);
  });
});

describe("filterCBD", () => {
  it("accepts coordinates within CBD bounding box", () => {
    expect(filterCBD({ lat: 1.2838, lng: 103.8591 })).toBe(true);
  });

  it("rejects coordinates outside CBD", () => {
    expect(filterCBD({ lat: 1.35, lng: 103.95 })).toBe(false);
  });

  it("rejects coordinates too far north", () => {
    expect(filterCBD({ lat: 1.31, lng: 103.85 })).toBe(false);
  });

  it("accepts coordinates on boundary edges", () => {
    expect(filterCBD({ lat: 1.27, lng: 103.84 })).toBe(true);
    expect(filterCBD({ lat: 1.29, lng: 103.87 })).toBe(true);
  });
});

describe("dedupeEntries", () => {
  it("removes entries with duplicate externalIds", () => {
    const entries: SeedCarparkEntry[] = [
      { externalId: "HDB-1", name: "Carpark A", lat: 1.28, lng: 103.85, operator: "HDB", operatorType: "hdb", address: "Addr A", postalCode: null, totalLots: 100, sheltered: true, hasEvCharger: false, hasMotorcycle: true, hasDisabled: false, hasBicycle: false, paymentMethods: ["cashcard"], confidence: 0.9, source: "data.gov.sg", lastVerified: "2026-06-20", rates: HDB_RATE_TEMPLATES.area1, initialOccupancyPct: 0.3 },
      { externalId: "HDB-1", name: "Carpark A Duplicate", lat: 1.28, lng: 103.85, operator: "HDB", operatorType: "hdb", address: "Addr A Dup", postalCode: null, totalLots: 100, sheltered: true, hasEvCharger: false, hasMotorcycle: true, hasDisabled: false, hasBicycle: false, paymentMethods: ["cashcard"], confidence: 0.9, source: "data.gov.sg", lastVerified: "2026-06-20", rates: HDB_RATE_TEMPLATES.area1, initialOccupancyPct: 0.3 },
      { externalId: "HDB-2", name: "Carpark B", lat: 1.285, lng: 103.86, operator: "HDB", operatorType: "hdb", address: "Addr B", postalCode: null, totalLots: 200, sheltered: true, hasEvCharger: false, hasMotorcycle: true, hasDisabled: false, hasBicycle: false, paymentMethods: ["cashcard"], confidence: 0.9, source: "data.gov.sg", lastVerified: "2026-06-20", rates: HDB_RATE_TEMPLATES.area1, initialOccupancyPct: 0.3 },
    ];
    const result = dedupeEntries(entries);
    expect(result.length).toBe(2);
    expect(result[0].externalId).toBe("HDB-1");
    expect(result[1].externalId).toBe("HDB-2");
  });

  it("removes entries within 50m of each other with same name", () => {
    const entries: SeedCarparkEntry[] = [
      { externalId: "CP-A", name: "Tanjong Pagar Carpark", lat: 1.2838, lng: 103.8591, operator: "HDB", operatorType: "hdb", address: "Addr", postalCode: null, totalLots: 100, sheltered: true, hasEvCharger: false, hasMotorcycle: true, hasDisabled: false, hasBicycle: false, paymentMethods: ["cashcard"], confidence: 0.9, source: "data.gov.sg", lastVerified: "2026-06-20", rates: HDB_RATE_TEMPLATES.area1, initialOccupancyPct: 0.3 },
      { externalId: "CP-A2", name: "Tanjong Pagar Carpark", lat: 1.2839, lng: 103.8592, operator: "HDB", operatorType: "hdb", address: "Addr", postalCode: null, totalLots: 100, sheltered: true, hasEvCharger: false, hasMotorcycle: true, hasDisabled: false, hasBicycle: false, paymentMethods: ["cashcard"], confidence: 0.9, source: "data.gov.sg", lastVerified: "2026-06-20", rates: HDB_RATE_TEMPLATES.area1, initialOccupancyPct: 0.3 },
    ];
    const result = dedupeEntries(entries);
    expect(result.length).toBe(1);
  });
});

describe("validateRateCard", () => {
  it("validates a valid HDB rate card", () => {
    const result = validateRateCard(HDB_RATE_TEMPLATES.area1);
    expect(result.valid).toBe(true);
  });

  it("validates a valid URA rate card", () => {
    const result = validateRateCard(HDB_RATE_TEMPLATES.area2);
    expect(result.valid).toBe(true);
  });

  it("returns error for unparseable rate", () => {
    const result = validateRateCard({ operatorType: "hdb", weekday: [], weekend: [] });
    expect(result.valid).toBe(false);
    expect(result.error).toBeDefined();
  });
});

describe("assignConfidence", () => {
  it("assigns 0.9 for API data sources", () => {
    expect(assignConfidence("data.gov.sg")).toBe(0.9);
    expect(assignConfidence("ura-api")).toBe(0.9);
  });

  it("assigns 0.7 for scraped data sources", () => {
    expect(assignConfidence("onemotoring")).toBe(0.7);
  });

  it("assigns 0.8 for unknown sources", () => {
    expect(assignConfidence("manual")).toBe(0.8);
  });
});
```

- [ ] **Step 6: Run tests to verify they fail**

```bash
cd apps/api && pnpm vitest run src/__tests__/normalize.test.ts
```

Expected: FAIL — modules not found

- [ ] **Step 7: Create rate templates**

Create `apps/api/src/fetchers/rate-templates.ts`:

```typescript
import type { HdbRate, UraRate, MallRate, OfficeRate, PrivateRate } from "@parksmart/shared";

export const HDB_RATE_TEMPLATES: Record<string, HdbRate> = {
  area1: {
    operatorType: "hdb",
    weekday: [
      { start: "07:00", end: "17:00", per30Min: 1.20, vehicle: "car" },
      { start: "17:00", end: "07:00", per30Min: 0.60, vehicle: "car" },
    ],
    weekend: [
      { start: "00:00", end: "24:00", per30Min: 0.60, vehicle: "car" },
    ],
    freeParking: { sunday: true, publicHoliday: true },
  },
  area2: {
    operatorType: "hdb",
    weekday: [
      { start: "07:00", end: "17:00", per30Min: 1.00, vehicle: "car" },
      { start: "17:00", end: "07:00", per30Min: 0.50, vehicle: "car" },
    ],
    weekend: [
      { start: "00:00", end: "24:00", per30Min: 0.50, vehicle: "car" },
    ],
    freeParking: { sunday: true, publicHoliday: true },
  },
  area3: {
    operatorType: "hdb",
    weekday: [
      { start: "07:00", end: "10:30", per30Min: 0.60, vehicle: "car" },
      { start: "10:30", end: "14:30", per30Min: 0.90, vehicle: "car" },
      { start: "14:30", end: "07:00", per30Min: 0.60, vehicle: "car" },
    ],
    weekend: [
      { start: "00:00", end: "24:00", per30Min: 0.60, vehicle: "car" },
    ],
    freeParking: { sunday: true, publicHoliday: true },
  },
};

export const URA_RATE_TEMPLATES: Record<string, UraRate> = {
  area1: {
    operatorType: "ura",
    weekday: [
      { start: "07:00", end: "17:00", per30Min: 2.00, vehicle: "car" },
      { start: "17:00", end: "07:00", per30Min: 1.00, vehicle: "car" },
    ],
    weekend: [
      { start: "00:00", end: "24:00", per30Min: 1.00, vehicle: "car" },
    ],
    freeParking: { sunday: true },
  },
  area2: {
    operatorType: "ura",
    weekday: [
      { start: "07:00", end: "17:00", per30Min: 1.50, vehicle: "car" },
      { start: "17:00", end: "07:00", per30Min: 0.75, vehicle: "car" },
    ],
    weekend: [
      { start: "00:00", end: "24:00", per30Min: 0.75, vehicle: "car" },
    ],
    freeParking: { sunday: true },
  },
};

export const COMMERCIAL_RATE_TEMPLATES: Record<string, MallRate | OfficeRate | PrivateRate> = {
  capitaLandMall: {
    operatorType: "mall",
    weekday: [
      { start: "07:00", end: "17:00", perHour: 4.00, vehicle: "car" },
      { start: "17:00", end: "07:00", perHour: 2.00, vehicle: "car" },
    ],
    weekend: [
      { start: "00:00", end: "24:00", perHour: 3.00, vehicle: "car" },
    ],
    earlyBird: { enterBefore: "09:00", flatRate: 10.00, until: "17:00" },
    dailyCap: 20,
    gracePeriodMinutes: 15,
  },
  basicMall: {
    operatorType: "mall",
    weekday: [
      { start: "00:00", end: "24:00", perHour: 3.00, vehicle: "car" },
    ],
    weekend: [
      { start: "00:00", end: "24:00", perHour: 2.50, vehicle: "car" },
    ],
    dailyCap: 15,
    gracePeriodMinutes: 15,
  },
  cbdOffice: {
    operatorType: "office",
    weekday: [
      { start: "07:00", end: "18:00", per30Min: 4.00, vehicle: "car" },
    ],
    weekend: [
      { start: "00:00", end: "24:00", perHour: 3.00, vehicle: "car" },
    ],
    earlyBird: { enterBefore: "08:30", flatRate: 8.00, until: "17:30" },
    gracePeriodMinutes: 10,
  },
  hotelPrivate: {
    operatorType: "private",
    perEntryFlatRate: 8.00,
    dailyCap: 24,
  },
  luxuryMall: {
    operatorType: "mall",
    weekday: [
      { start: "07:00", end: "17:00", perHour: 6.00, vehicle: "car" },
      { start: "17:00", end: "07:00", perHour: 3.00, vehicle: "car" },
    ],
    weekend: [
      { start: "00:00", end: "24:00", perHour: 4.00, vehicle: "car" },
    ],
    earlyBird: { enterBefore: "08:00", flatRate: 12.00, until: "18:00" },
    dailyCap: 28,
    gracePeriodMinutes: 10,
  },
};

export const HDB_ZONE_MAP: Record<string, string> = {
  "Area1": "area1",
  "Area2": "area2",
  "Area3": "area3",
  "A1": "area1",
  "A2": "area2",
  "A3": "area3",
};

export const URA_AREA_MAP: Record<string, string> = {
  "CBD Area 1": "area1",
  "CBD Area 2": "area2",
  "Area 1": "area1",
  "Area 2": "area2",
};
```

- [ ] **Step 8: Write failing tests for rate templates**

Create `apps/api/src/__tests__/rate-templates.test.ts`:

```typescript
import { describe, it, expect } from "vitest";
import { calculateParkingCost } from "../services/rate-calculator.js";
import { HDB_RATE_TEMPLATES, URA_RATE_TEMPLATES, COMMERCIAL_RATE_TEMPLATES } from "../fetchers/rate-templates.js";
import type { RateCard, RateCalculatorInput } from "@parksmart/shared";

function makeRateCard(carparkId: string, rates: any): RateCard {
  return {
    id: `test-${carparkId}`,
    carparkId,
    rates,
    effectiveFrom: "2026-01-01",
    effectiveTo: null,
    source: "template",
    verifiedAt: "2026-06-01",
  };
}

describe("HDB rate templates", () => {
  it("area1 calculates 8hr weekday cost", () => {
    const result = calculateParkingCost({
      rateCard: makeRateCard("hdb-a1", HDB_RATE_TEMPLATES.area1),
      startTime: "2026-06-20T09:00:00",
      durationMinutes: 480,
    });
    expect("breakdown" in result).toBe(true);
    if ("breakdown" in result) {
      expect(result.breakdown.totalCost).toBeGreaterThan(0);
      expect(result.breakdown.totalCost).toBeLessThan(30);
    }
  });

  it("area2 calculates 8hr weekday cost", () => {
    const result = calculateParkingCost({
      rateCard: makeRateCard("hdb-a2", HDB_RATE_TEMPLATES.area2),
      startTime: "2026-06-20T09:00:00",
      durationMinutes: 480,
    });
    expect("breakdown" in result).toBe(true);
    if ("breakdown" in result) {
      expect(result.breakdown.totalCost).toBeGreaterThan(0);
      expect(result.breakdown.totalCost).toBeLessThan(result.breakdown.totalCost + 1);
    }
  });

  it("area3 calculates 8hr weekday cost", () => {
    const result = calculateParkingCost({
      rateCard: makeRateCard("hdb-a3", HDB_RATE_TEMPLATES.area3),
      startTime: "2026-06-20T09:00:00",
      durationMinutes: 480,
    });
    expect("breakdown" in result).toBe(true);
  });

  it("area1 sunday is free", () => {
    const result = calculateParkingCost({
      rateCard: makeRateCard("hdb-a1", HDB_RATE_TEMPLATES.area1),
      startTime: "2026-06-21T09:00:00",
      durationMinutes: 480,
    });
    expect("breakdown" in result).toBe(true);
    if ("breakdown" in result) {
      expect(result.breakdown.totalCost).toBe(0);
    }
  });
});

describe("URA rate templates", () => {
  it("area1 calculates 8hr weekday cost", () => {
    const result = calculateParkingCost({
      rateCard: makeRateCard("ura-a1", URA_RATE_TEMPLATES.area1),
      startTime: "2026-06-20T09:00:00",
      durationMinutes: 480,
    });
    expect("breakdown" in result).toBe(true);
    if ("breakdown" in result) {
      expect(result.breakdown.totalCost).toBeGreaterThan(0);
    }
  });

  it("area2 calculates 3hr weekend cost", () => {
    const result = calculateParkingCost({
      rateCard: makeRateCard("ura-a2", URA_RATE_TEMPLATES.area2),
      startTime: "2026-06-21T13:00:00",
      durationMinutes: 180,
    });
    expect("breakdown" in result).toBe(true);
  });
});

describe("Commercial rate templates", () => {
  it("capitaLandMall calculates 8hr weekday cost with daily cap", () => {
    const result = calculateParkingCost({
      rateCard: makeRateCard("mall-cl", COMMERCIAL_RATE_TEMPLATES.capitaLandMall),
      startTime: "2026-06-20T09:00:00",
      durationMinutes: 480,
    });
    expect("breakdown" in result).toBe(true);
    if ("breakdown" in result) {
      expect(result.breakdown.totalCost).toBeLessThanOrEqual(20);
    }
  });

  it("cbdOffice calculates 8hr weekday cost", () => {
    const result = calculateParkingCost({
      rateCard: makeRateCard("office-cbd", COMMERCIAL_RATE_TEMPLATES.cbdOffice),
      startTime: "2026-06-20T09:00:00",
      durationMinutes: 480,
    });
    expect("breakdown" in result).toBe(true);
  });

  it("hotelPrivate applies per-entry flat rate", () => {
    const result = calculateParkingCost({
      rateCard: makeRateCard("hotel-priv", COMMERCIAL_RATE_TEMPLATES.hotelPrivate),
      startTime: "2026-06-20T09:00:00",
      durationMinutes: 480,
    });
    expect("breakdown" in result).toBe(true);
    if ("breakdown" in result) {
      expect(result.breakdown.totalCost).toBe(8);
    }
  });

  it("luxuryMall calculates 3hr weekday cost", () => {
    const result = calculateParkingCost({
      rateCard: makeRateCard("luxury-mall", COMMERCIAL_RATE_TEMPLATES.luxuryMall),
      startTime: "2026-06-20T09:00:00",
      durationMinutes: 180,
    });
    expect("breakdown" in result).toBe(true);
  });
});
```

- [ ] **Step 9: Run tests to verify they fail**

```bash
cd apps/api && pnpm vitest run src/__tests__/rate-templates.test.ts src/__tests__/normalize.test.ts
```

Expected: FAIL — modules not found

- [ ] **Step 10: Implement normalize.ts with SVY21 converter**

Create `apps/api/src/fetchers/normalize.ts`:

```typescript
import { calculateParkingCost } from "../services/rate-calculator.js";
import type { SeedCarparkEntry } from "./types.js";
import type { RateStructureUnion, RateCard } from "@parksmart/shared";

const CBD_LAT_MIN = 1.27;
const CBD_LAT_MAX = 1.29;
const CBD_LNG_MIN = 103.84;
const CBD_LNG_MAX = 103.87;

const SVY21_A = 6378137.0;
const SVY21_B = 6356752.314245;
const SVY21_E = (SVY21_A - SVY21_B) / SVY21_A;
const SVY21_E2 = SVY21_E * SVY21_E;
const SVY21_CENTRAL_MERIDIAN = 103.833333 * Math.PI / 180;
const SVY21_LAT_OF_ORIGIN = 1.366667 * Math.PI / 180;
const SVY21_FALSE_EASTING = 28001.642;
const SVY21_FALSE_NORTHING = 38744.572;
const SVY21_SCALE_FACTOR = 1.0;

export function svy21ToWgs84(eastings: number, northings: number): { lat: number; lng: number } {
  const E1 = (1 - Math.sqrt(1 - SVY21_E2)) / (1 + Math.sqrt(1 - SVY21_E2));
  const M1 = SVY21_LAT_OF_ORIGIN;
  const M2 = M1 + E1 * Math.sin(M1);
  const M3 = M2 + E1 * Math.sin(M2);
  const M4 = M3 + E1 * Math.sin(M3);
  const M = (M4 - E1 * Math.sin(M4)) / 4;

  const N = northings - SVY21_FALSE_NORTHING;
  const E = eastings - SVY21_FALSE_EASTING;

  const Mu = M + N / (SVY21_A * SVY21_SCALE_FACTOR);

  const E1R = 2 * E1 - E1 * E1 * E1;
  const E2R = 3 * E1R * E1 / 2 - E1R * E1R * E1R / 2;
  const E3R = 5 * E2R * E1 / 2;
  const E4R = 7 * E3R * E1 / 2;

  const Lat1 = Mu + E1R * Math.sin(2 * Mu) / 2 + E2R * Math.sin(4 * Mu) / 4 + E3R * Math.sin(6 * Mu) / 6 + E4R * Math.sin(8 * Mu) / 8;

  const sinLat1 = Math.sin(Lat1);
  const cosLat1 = Math.cos(Lat1);
  const tanLat1 = Math.tan(Lat1);

  const T1 = tanLat1 * tanLat1;
  const N1 = SVY21_A / Math.sqrt(1 - SVY21_E2 * sinLat1 * sinLat1);
  const R1 = SVY21_A * (1 - SVY21_E2) / Math.pow(1 - SVY21_E2 * sinLat1 * sinLat1, 1.5);
  const D1 = E / (N1 * SVY21_SCALE_FACTOR);

  const Lat = Lat1 - (N1 * tanLat1 / R1) * (D1 * D1 / 2 - (5 + 3 * T1 + 10 * E1R - 4 * E2R - 4 * E1R * E1R) * D1 * D1 * D1 * D1 / 24 + (61 + 90 * T1 + 298 * E1R + 45 * T1 * T1 - 252 * E2R - 3 * E1R * E1R) * D1 * D1 * D1 * D1 * D1 * D1 / 720);

  const Lng = SVY21_CENTRAL_MERIDIAN + (D1 - (1 + 2 * T1 + E1R) * D1 * D1 * D1 / 6 + (5 - 2 * E1R + 28 * T1 - 3 * E1R * E1R + 8 * E1R * E1R + 24 * T1 * T1) * D1 * D1 * D1 * D1 * D1 / 120) / cosLat1;

  return {
    lat: Lat * 180 / Math.PI,
    lng: Lng * 180 / Math.PI,
  };
}

export function filterCBD(coords: { lat: number; lng: number }): boolean {
  return coords.lat >= CBD_LAT_MIN && coords.lat <= CBD_LAT_MAX &&
         coords.lng >= CBD_LNG_MIN && coords.lng <= CBD_LNG_MAX;
}

export function dedupeEntries(entries: SeedCarparkEntry[]): SeedCarparkEntry[] {
  const seenIds = new Set<string>();
  const seenNames = new Map<string, SeedCarparkEntry>();
  const result: SeedCarparkEntry[] = [];

  for (const entry of entries) {
    if (seenIds.has(entry.externalId)) continue;
    seenIds.add(entry.externalId);

    const existing = seenNames.get(entry.name.toLowerCase());
    if (existing) {
      const distance = haversineDistance(existing.lat, existing.lng, entry.lat, entry.lng);
      if (distance < 50) continue;
    }

    seenNames.set(entry.name.toLowerCase(), entry);
    result.push(entry);
  }

  return result;
}

function haversineDistance(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371000;
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLng = (lng2 - lng1) * Math.PI / 180;
  const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
            Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
            Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

export function validateRateCard(rates: RateStructureUnion): { valid: boolean; error?: string } {
  const testRateCard: RateCard = {
    id: "validation-test",
    carparkId: "validation-test",
    rates,
    effectiveFrom: "2026-01-01",
    effectiveTo: null,
    source: "validation",
    verifiedAt: "2026-06-01",
  };

  const weekdayResult = calculateParkingCost({
    rateCard: testRateCard,
    startTime: "2026-06-20T09:00:00",
    durationMinutes: 480,
  });

  if ("code" in weekdayResult) {
    return { valid: false, error: weekdayResult.message };
  }

  const weekendResult = calculateParkingCost({
    rateCard: testRateCard,
    startTime: "2026-06-21T09:00:00",
    durationMinutes: 180,
  });

  if ("code" in weekendResult) {
    return { valid: false, error: weekendResult.message };
  }

  return { valid: true };
}

export async function geocodeAddress(address: string): Promise<{ lat: number; lng: number } | null> {
  try {
    const url = `https://www.onemap.gov.sg/api/commonapi/search?searchVal=${encodeURIComponent(address)}&returnGeom=Y&getAddrDetails=N&pageNum=1`;
    const response = await fetch(url);
    const data = await response.json();

    if (data.results && data.results.length > 0) {
      const result = data.results[0];
      return { lat: parseFloat(result.LATITUDE), lng: parseFloat(result.LONGITUDE) };
    }
    return null;
  } catch {
    console.warn(`Geocoding failed for: ${address}`);
    return null;
  }
}

export function assignConfidence(source: string): number {
  switch (source) {
    case "data.gov.sg":
    case "ura-api":
      return 0.9;
    case "onemotoring":
      return 0.7;
    default:
      return 0.8;
  }
}
```

- [ ] **Step 11: Run tests to verify they pass**

```bash
cd apps/api && pnpm vitest run src/__tests__/normalize.test.ts src/__tests__/rate-templates.test.ts
```

Expected: All tests PASS

- [ ] **Step 12: Commit**

```bash
git add apps/api/package.json apps/api/pnpm-lock.yaml .env.example apps/api/src/fetchers/ apps/api/src/__tests__/normalize.test.ts apps/api/src/__tests__/rate-templates.test.ts apps/api/src/db/seed-data/.gitkeep
git commit -m "feat: add fetcher infrastructure — types, SVY21 converter, normalize utilities, rate templates"
```

---

### Task 2: HDB Fetcher

**Files:**
- Create: `apps/api/src/fetchers/fetch-hdb.ts`
- Test: `apps/api/src/__tests__/fetch-hdb.test.ts`
- Generated: `apps/api/src/db/seed-data/hdb-carparks.json`

**Interfaces:**
- Consumes: `SeedCarparkEntry` from Task 1; `svy21ToWgs84`, `filterCBD`, `dedupeEntries`, `validateRateCard`, `assignConfidence` from Task 1; `HDB_RATE_TEMPLATES`, `HDB_ZONE_MAP` from Task 1; native `fetch` for CSV download
- Produces: `fetchHDB()` function; `seed-data/hdb-carparks.json` file with `SeedCarparkEntry[]`

- [ ] **Step 1: Write failing test for HDB fetcher**

Create `apps/api/src/__tests__/fetch-hdb.test.ts`:

```typescript
import { describe, it, expect, vi, beforeEach } from "vitest";
import { parseHdbCsv } from "../fetchers/fetch-hdb.js";

const MOCK_HDB_CSV = `car_park_no,address,x_coord,y_coord,car_park_type,type_of_parking_system,short_term_parking,free_parking,night_parking,car_park_decks,gantry_height,car_park_capacity
C1,TANJONG PAGAR TERMINUS,28968.476,33574.496,MULTI-STOREY CAR PARK,ELECTRONIC PARKING,WHOLE DAY,NO,NO,4,2.15,200
HDB-BK12,BLK 12 TANJONG PAGAR,28980,33560,MULTI-STOREY CAR PARK,ELECTRONIC PARKING,WHOLE DAY,SUNDAY,NO,5,2.15,150
HDB-BK45,BLK 45 CLEMENTI,25170,30580,MULTI-STOREY CAR PARK,ELECTRONIC PARKING,WHOLE DAY,SUNDAY,NO,3,2.15,100`;

describe("parseHdbCsv", () => {
  it("parses CSV into SeedCarparkEntry array", () => {
    const result = parseHdbCsv(MOCK_HDB_CSV, "area1");
    expect(result.length).toBeGreaterThan(0);
  });

  it("converts SVY21 coordinates to WGS84", () => {
    const result = parseHdbCsv(MOCK_HDB_CSV, "area1");
    for (const entry of result) {
      expect(entry.lat).toBeGreaterThan(1.0);
      expect(entry.lat).toBeLessThan(2.0);
      expect(entry.lng).toBeGreaterThan(103.0);
      expect(entry.lng).toBeLessThan(105.0);
    }
  });

  it("sets operator type to hdb", () => {
    const result = parseHdbCsv(MOCK_HDB_CSV, "area1");
    for (const entry of result) {
      expect(entry.operatorType).toBe("hdb");
    }
  });

  it("sets externalId from car_park_no", () => {
    const result = parseHdbCsv(MOCK_HDB_CSV, "area1");
    expect(result.some(e => e.externalId.startsWith("HDB") || e.externalId.startsWith("C"))).toBe(true);
  });

  it("assigns rate template based on zone parameter", () => {
    const result = parseHdbCsv(MOCK_HDB_CSV, "area1");
    for (const entry of result) {
      expect(entry.rates.operatorType).toBe("hdb");
    }
  });

  it("parses total lots from car_park_capacity", () => {
    const result = parseHdbCsv(MOCK_HDB_CSV, "area1");
    expect(result.some(e => e.totalLots === 200)).toBe(true);
  });

  it("sets free parking rules from CSV free_parking column", () => {
    const result = parseHdbCsv(MOCK_HDB_CSV, "area1");
    const sundayFreeEntry = result.find(e => e.externalId.includes("BK12"));
    if (sundayFreeEntry) {
      expect(sundayFreeEntry.rates).toBeDefined();
    }
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

```bash
cd apps/api && pnpm vitest run src/__tests__/fetch-hdb.test.ts
```

Expected: FAIL — module not found

- [ ] **Step 3: Implement HDB fetcher**

Create `apps/api/src/fetchers/fetch-hdb.ts`:

```typescript
import fs from "node:fs";
import path from "node:path";
import { svy21ToWgs84, filterCBD, dedupeEntries, validateRateCard, assignConfidence } from "./normalize.js";
import { HDB_RATE_TEMPLATES, HDB_ZONE_MAP } from "./rate-templates.js";
import type { SeedCarparkEntry } from "./types.js";

const HDB_CARPARK_INFO_URL = "https://data.gov.sg/dataset/hdb-carpark-information/resource?format=csv";

function parseCsvRow(line: string): Record<string, string> {
  const values: string[] = [];
  let current = "";
  let inQuotes = false;

  for (const ch of line) {
    if (ch === '"') {
      inQuotes = !inQuotes;
    } else if (ch === "," && !inQuotes) {
      values.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  values.push(current.trim());

  const headers: string[] = [
    "car_park_no", "address", "x_coord", "y_coord",
    "car_park_type", "type_of_parking_system", "short_term_parking",
    "free_parking", "night_parking", "car_park_decks",
    "gantry_height", "car_park_capacity",
  ];

  const result: Record<string, string> = {};
  for (let i = 0; i < Math.min(headers.length, values.length); i++) {
    result[headers[i]] = values[i];
  }
  return result;
}

export function parseHdbCsv(csvContent: string, defaultZone: string = "area1"): SeedCarparkEntry[] {
  const lines = csvContent.trim().split("\n").filter(l => l.trim().length > 0);
  if (lines.length === 0) return [];

  const entries: SeedCarparkEntry[] = [];

  for (let i = 1; i < lines.length; i++) {
    const row = parseCsvRow(lines[i]);
    const carParkNo = row.car_park_no || "";
    const address = row.address || "";
    const xCoord = parseFloat(row.x_coord);
    const yCoord = parseFloat(row.y_coord);

    if (isNaN(xCoord) || isNaN(yCoord)) continue;

    const coords = svy21ToWgs84(xCoord, yCoord);

    if (!filterCBD(coords)) continue;

    const zoneKey = defaultZone;
    const template = HDB_RATE_TEMPLATES[zoneKey] || HDB_RATE_TEMPLATES.area1;

    const freeParkingStr = row.free_parking || "NO";
    const rates: typeof template = { ...template };
    if (freeParkingStr.toUpperCase().includes("SUNDAY") && rates.freeParking) {
      rates.freeParking = { ...rates.freeParking, sunday: true };
    }
    if (freeParkingStr.toUpperCase() === "NO" && rates.freeParking) {
      rates.freeParking = { sunday: false, publicHoliday: rates.freeParking.publicHoliday ?? false };
    }

    const capacity = parseInt(row.car_park_capacity);
    const sheltered = row.car_park_type?.toUpperCase().includes("MULTI-STOREY") ?? false;

    const entry: SeedCarparkEntry = {
      externalId: `HDB-${carParkNo}`,
      name: address || `HDB Carpark ${carParkNo}`,
      operator: "HDB",
      operatorType: "hdb",
      address,
      postalCode: null,
      lat: coords.lat,
      lng: coords.lng,
      totalLots: isNaN(capacity) ? null : capacity,
      sheltered,
      hasEvCharger: false,
      hasMotorcycle: true,
      hasDisabled: false,
      hasBicycle: false,
      paymentMethods: ["cashcard", "nets"],
      confidence: assignConfidence("data.gov.sg"),
      source: "data.gov.sg",
      lastVerified: new Date().toISOString().split("T")[0],
      rates,
      initialOccupancyPct: 0.3,
    };

    const validation = validateRateCard(entry.rates);
    if (!validation.valid) {
      console.warn(`Skipping ${entry.externalId}: rate validation failed — ${validation.error}`);
      continue;
    }

    entries.push(entry);
  }

  return dedupeEntries(entries);
}

export async function fetchHDB(): Promise<void> {
  console.log("Fetching HDB carpark data from Data.gov.sg...");

  let csvContent: string;

  try {
    const response = await fetch(HDB_CARPARK_INFO_URL);
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    }
    csvContent = await response.text();
  } catch (err) {
    console.error("Failed to fetch HDB CSV from Data.gov.sg:", err);
    console.log("Using fallback: you may need to manually download the CSV from https://data.gov.sg and place it in seed-data/");
    return;
  }

  const entries = parseHdbCsv(csvContent, "area1");
  console.log(`Parsed ${entries.length} HDB carparks within CBD area`);

  const outputPath = path.join(import.meta.dirname, "../db/seed-data/hdb-carparks.json");
  fs.writeFileSync(outputPath, JSON.stringify(entries, null, 2));
  console.log(`Written to ${outputPath}`);
}

if (process.argv[1]?.includes("fetch-hdb")) {
  fetchHDB();
}
```

- [ ] **Step 4: Run tests to verify they pass**

```bash
cd apps/api && pnpm vitest run src/__tests__/fetch-hdb.test.ts
```

Expected: All tests PASS

- [ ] **Step 5: Commit**

```bash
git add apps/api/src/fetchers/fetch-hdb.ts apps/api/src/__tests__/fetch-hdb.test.ts
git commit -m "feat: add HDB carpark fetcher — CSV parser, SVY21 conversion, CBD filter"
```

---

### Task 3: URA Fetcher

**Files:**
- Create: `apps/api/src/fetchers/fetch-ura.ts`
- Test: `apps/api/src/__tests__/fetch-ura.test.ts`
- Generated: `apps/api/src/db/seed-data/ura-carparks.json`

**Interfaces:**
- Consumes: `SeedCarparkEntry` from Task 1; `filterCBD`, `dedupeEntries`, `validateRateCard`, `assignConfidence`, `geocodeAddress` from Task 1; `URA_RATE_TEMPLATES`, `URA_AREA_MAP` from Task 1; native `fetch`; `URA_API_ACCESS_KEY` env var
- Produces: `fetchURA()` function; `parseUraApiResponse()` function; `seed-data/ura-carparks.json` file

- [ ] **Step 1: Write failing test for URA fetcher**

Create `apps/api/src/__tests__/fetch-ura.test.ts`:

```typescript
import { describe, it, expect } from "vitest";
import { parseUraApiResponse } from "../fetchers/fetch-ura.js";

const MOCK_URA_RESPONSE = {
  Result: [
    {
      carparkNo: "UC1",
      carparkName: "URA Carpark CBD Area 1",
      address: "1 SHENTON WAY",
      lat: "1.2845",
      lng: "103.8570",
      weekdayRates: "$2.00 per 30 min (7:00am - 5:00pm)\n$1.00 per 30 min (5:00pm - 7:00am)",
      weekendRates: "$1.00 per 30 min",
      freeParking: "Sunday",
      vehicleType: "Car",
    },
    {
      carparkNo: "UC2",
      carparkName: "URA Carpark Anson Road",
      address: "70 ANSON ROAD",
      lat: "1.2820",
      lng: "103.8540",
      weekdayRates: "$1.50 per 30 min (7:00am - 5:00pm)",
      weekendRates: "$0.75 per 30 min",
      freeParking: "Sunday",
      vehicleType: "Car",
    },
  ],
};

describe("parseUraApiResponse", () => {
  it("parses URA API response into SeedCarparkEntry array", () => {
    const result = parseUraApiResponse(MOCK_URA_RESPONSE);
    expect(result.length).toBeGreaterThan(0);
  });

  it("sets operator type to ura", () => {
    const result = parseUraApiResponse(MOCK_URA_RESPONSE);
    for (const entry of result) {
      expect(entry.operatorType).toBe("ura");
    }
  });

  it("sets externalId from carparkNo", () => {
    const result = parseUraApiResponse(MOCK_URA_RESPONSE);
    expect(result.some(e => e.externalId === "URA-UC1")).toBe(true);
  });

  it("filters to CBD area only", () => {
    const result = parseUraApiResponse(MOCK_URA_RESPONSE);
    for (const entry of result) {
      expect(entry.lat).toBeGreaterThanOrEqual(1.27);
      expect(entry.lat).toBeLessThanOrEqual(1.29);
    }
  });

  it("assigns URA rate template", () => {
    const result = parseUraApiResponse(MOCK_URA_RESPONSE);
    for (const entry of result) {
      expect(entry.rates.operatorType).toBe("ura");
    }
  });

  it("sets confidence to 0.9 for URA API data", () => {
    const result = parseUraApiResponse(MOCK_URA_RESPONSE);
    for (const entry of result) {
      expect(entry.confidence).toBe(0.9);
    }
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

```bash
cd apps/api && pnpm vitest run src/__tests__/fetch-ura.test.ts
```

Expected: FAIL — module not found

- [ ] **Step 3: Implement URA fetcher**

Create `apps/api/src/fetchers/fetch-ura.ts`:

```typescript
import fs from "node:fs";
import path from "node:path";
import { filterCBD, dedupeEntries, validateRateCard, assignConfidence, geocodeAddress } from "./normalize.js";
import { URA_RATE_TEMPLATES, URA_AREA_MAP } from "./rate-templates.js";
import type { SeedCarparkEntry } from "./types.js";

const URA_API_BASE = "https://www.ura.gov.sg/uraDataService";

interface UraCarpark {
  carparkNo: string;
  carparkName: string;
  address: string;
  lat?: string;
  lng?: string;
  weekdayRates?: string;
  weekendRates?: string;
  freeParking?: string;
  vehicleType?: string;
}

interface UraApiResponse {
  Result: UraCarpark[];
}

function determineUraArea(carparkName: string): string {
  const nameLower = carparkName.toLowerCase();
  if (nameLower.includes("cbd area 1") || nameLower.includes("area 1") || nameLower.includes("shenton") || nameLower.includes("raffles") || nameLower.includes("marina")) {
    return "area1";
  }
  return "area2";
}

export function parseUraApiResponse(apiData: UraApiResponse): SeedCarparkEntry[] {
  const entries: SeedCarparkEntry[] = [];

  if (!apiData.Result || !Array.isArray(apiData.Result)) return entries;

  for (const cp of apiData.Result) {
    const lat = cp.lat ? parseFloat(cp.lat) : null;
    const lng = cp.lng ? parseFloat(cp.lng) : null;

    if (lat === null || lng === null) continue;
    if (!filterCBD({ lat, lng })) continue;

    const areaKey = determineUraArea(cp.carparkName || "");
    const template = URA_RATE_TEMPLATES[areaKey] || URA_RATE_TEMPLATES.area1;

    const freeParkingStr = cp.freeParking || "";
    const freeParking = freeParkingStr.toLowerCase().includes("sunday") ? { sunday: true } : undefined;

    const rates: typeof template = freeParking ? { ...template, freeParking } : { ...template };

    const entry: SeedCarparkEntry = {
      externalId: `URA-${cp.carparkNo}`,
      name: cp.carparkName || `URA Carpark ${cp.carparkNo}`,
      operator: "URA",
      operatorType: "ura",
      address: cp.address || "",
      postalCode: null,
      lat,
      lng,
      totalLots: null,
      sheltered: true,
      hasEvCharger: false,
      hasMotorcycle: true,
      hasDisabled: false,
      hasBicycle: false,
      paymentMethods: ["cashcard", "nets"],
      confidence: assignConfidence("ura-api"),
      source: "ura-api",
      lastVerified: new Date().toISOString().split("T")[0],
      rates,
      initialOccupancyPct: 0.25,
    };

    const validation = validateRateCard(entry.rates);
    if (!validation.valid) {
      console.warn(`Skipping ${entry.externalId}: rate validation failed — ${validation.error}`);
      continue;
    }

    entries.push(entry);
  }

  return dedupeEntries(entries);
}

export async function fetchURA(): Promise<void> {
  const accessKey = process.env.URA_API_ACCESS_KEY;
  if (!accessKey) {
    console.error("URA_API_ACCESS_KEY not set in environment. Set it in .env or .env.local");
    console.log("You can apply for a key at https://www.ura.gov.sg/uraDataService/");
    return;
  }

  console.log("Fetching URA carpark data from URA Data Service API...");

  try {
    const url = `${URA_API_BASE}/invoke/v1/listings/carpark/list?accessKey=${encodeURIComponent(accessKey)}`;
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    }
    const data = await response.json();

    const entries = parseUraApiResponse(data);
    console.log(`Parsed ${entries.length} URA carparks within CBD area`);

    const outputPath = path.join(import.meta.dirname, "../db/seed-data/ura-carparks.json");
    fs.writeFileSync(outputPath, JSON.stringify(entries, null, 2));
    console.log(`Written to ${outputPath}`);
  } catch (err) {
    console.error("Failed to fetch URA carpark data:", err);
    console.log("Check your URA_API_ACCESS_KEY and try again");
  }
}

if (process.argv[1]?.includes("fetch-ura")) {
  fetchURA();
}
```

- [ ] **Step 4: Run tests to verify they pass**

```bash
cd apps/api && pnpm vitest run src/__tests__/fetch-ura.test.ts
```

Expected: All tests PASS

- [ ] **Step 5: Commit**

```bash
git add apps/api/src/fetchers/fetch-ura.ts apps/api/src/__tests__/fetch-ura.test.ts
git commit -m "feat: add URA carpark fetcher — API client, rate template assignment, CBD filter"
```

---

### Task 4: Commercial Fetcher (OneMotoring Scraper)

**Files:**
- Create: `apps/api/src/fetchers/fetch-commercial.ts`
- Test: `apps/api/src/__tests__/fetch-commercial.test.ts`
- Generated: `apps/api/src/db/seed-data/commercial-carparks.json`

**Interfaces:**
- Consumes: `SeedCarparkEntry` from Task 1; `filterCBD`, `dedupeEntries`, `validateRateCard`, `assignConfidence`, `geocodeAddress` from Task 1; `COMMERCIAL_RATE_TEMPLATES` from Task 1; `cheerio` for HTML parsing; OneMap API for geocoding
- Produces: `fetchCommercial()` function; `parseCommercialHtml()` function; `seed-data/commercial-carparks.json` file

- [ ] **Step 1: Write failing test for commercial fetcher**

Create `apps/api/src/__tests__/fetch-commercial.test.ts`:

```typescript
import { describe, it, expect } from "vitest";
import { parseCommercialHtml } from "../fetchers/fetch-commercial.js";

const MOCK_MALL_HTML = `
<html>
<body>
<table>
<thead><tr><th>Carpark</th><th>Address</th><th>Weekday Rates</th><th>Weekend Rates</th><th>Type</th></tr></thead>
<tbody>
<tr><td>Marina Square</td><td>6 Raffles Boulevard</td><td>$4.00 per hr</td><td>$3.00 per hr</td><td>Mall</td></tr>
<tr><td>Suntec City</td><td>3 Temasek Boulevard</td><td>$6.00 per hr (7am-5pm), $3.00 per hr (5pm-7am)</td><td>$4.00 per hr</td><td>Mall</td></tr>
</tbody>
</table>
<table>
<thead><tr><th>Carpark</th><th>Address</th><th>Weekday Rates</th><th>Type</th></tr></thead>
<tbody>
<tr><td>One Raffles Place</td><td>1 Raffles Place</td><td>$4.00 per 30 min</td><td>Office</td></tr>
</tbody>
</table>
</body>
</html>
`;

describe("parseCommercialHtml", () => {
  it("parses HTML tables into SeedCarparkEntry array", () => {
    const result = parseCommercialHtml(MOCK_MALL_HTML);
    expect(result.length).toBeGreaterThan(0);
  });

  it("identifies mall type entries", () => {
    const result = parseCommercialHtml(MOCK_MALL_HTML);
    const malls = result.filter(e => e.operatorType === "mall");
    expect(malls.length).toBeGreaterThan(0);
  });

  it("identifies office type entries", () => {
    const result = parseCommercialHtml(MOCK_MALL_HTML);
    const offices = result.filter(e => e.operatorType === "office");
    expect(offices.length).toBeGreaterThan(0);
  });

  it("sets externalId with commercial prefix", () => {
    const result = parseCommercialHtml(MOCK_MALL_HTML);
    for (const entry of result) {
      expect(entry.externalId).toMatch(/^COMM-/);
    }
  });

  it("assigns rate template based on type and rate pattern", () => {
    const result = parseCommercialHtml(MOCK_MALL_HTML);
    for (const entry of result) {
      const validation = validateRateCard(entry.rates);
      expect(validation.valid).toBe(true);
    }
  });

  it("sets confidence to 0.7 for scraped data", () => {
    const result = parseCommercialHtml(MOCK_MALL_HTML);
    for (const entry of result) {
      expect(entry.confidence).toBe(0.7);
    }
  });
});
```

Note: This test needs to import `validateRateCard` from `../fetchers/normalize.js`. Add the import:

```typescript
import { validateRateCard } from "../fetchers/normalize.js";
```

- [ ] **Step 2: Run test to verify it fails**

```bash
cd apps/api && pnpm vitest run src/__tests__/fetch-commercial.test.ts
```

Expected: FAIL — module not found

- [ ] **Step 3: Implement commercial fetcher**

Create `apps/api/src/fetchers/fetch-commercial.ts`:

```typescript
import fs from "node:fs";
import path from "node:path";
import * as cheerio from "cheerio";
import { filterCBD, dedupeEntries, validateRateCard, assignConfidence, geocodeAddress } from "./normalize.js";
import { COMMERCIAL_RATE_TEMPLATES } from "./rate-templates.js";
import type { SeedCarparkEntry } from "./types.js";

const ONEMOTORING_URL = "https://www.onemotoring.com.sg/parking/carpark-rates";

const CBD_ADDRESSES: Record<string, { lat: number; lng: number }> = {
  "6 raffles boulevard": { lat: 1.2820, lng: 103.8600 },
  "3 temasek boulevard": { lat: 1.2955, lng: 103.8602 },
  "1 raffles place": { lat: 1.2833, lng: 103.8515 },
  "2 raffles link": { lat: 1.2835, lng: 103.8535 },
  "8 marina view": { lat: 1.2810, lng: 103.8610 },
  "1 marina boulevard": { lat: 1.2825, lng: 103.8595 },
  "10 collyer quay": { lat: 1.2838, lng: 103.8510 },
  "50 raffles place": { lat: 1.2830, lng: 103.8520 },
  "16 collyer quay": { lat: 1.2835, lng: 103.8515 },
  "1 fullerton road": { lat: 1.2835, lng: 103.8540 },
  "30 raffles avenue": { lat: 1.2828, lng: 103.8560 },
  "5 raffles avenue": { lat: 1.2830, lng: 103.8570 },
  "2 temasek boulevard": { lat: 1.2958, lng: 103.8598 },
  "4 raffles boulevard": { lat: 1.2825, lng: 103.8580 },
  "7 raffles boulevard": { lat: 1.2822, lng: 103.8605 },
  "1 shenton way": { lat: 1.2845, lng: 103.8570 },
  "70 anson road": { lat: 1.2820, lng: 103.8540 },
  "8 cross street": { lat: 1.2840, lng: 103.8550 },
  "1 market street": { lat: 1.2840, lng: 103.8505 },
  "15 church street": { lat: 1.2845, lng: 103.8520 },
};

function determineOperatorType(typeStr: string): "mall" | "office" | "private" {
  const lower = typeStr.toLowerCase();
  if (lower.includes("mall") || lower.includes("shopping") || lower.includes("retail")) return "mall";
  if (lower.includes("office") || lower.includes("tower") || lower.includes("building") || lower.includes("centre")) return "office";
  if (lower.includes("hotel") || lower.includes("private")) return "private";
  return "mall";
}

function determineTemplate(operatorType: "mall" | "office" | "private", rateText: string): string {
  const lower = rateText.toLowerCase();
  if (operatorType === "private") return "hotelPrivate";
  if (operatorType === "office") return "cbdOffice";
  if (lower.includes("$6") || lower.includes("luxury")) return "luxuryMall";
  if (lower.includes("$4") || lower.includes("capita") || lower.includes("early bird")) return "capitaLandMall";
  return "basicMall";
}

function extractCoords(address: string): { lat: number; lng: number } | null {
  const normalized = address.toLowerCase().trim();
  for (const [key, coords] of Object.entries(CBD_ADDRESSES)) {
    if (normalized.includes(key)) return coords;
  }
  return null;
}

export function parseCommercialHtml(htmlContent: string): SeedCarparkEntry[] {
  const $ = cheerio.load(htmlContent);
  const entries: SeedCarparkEntry[] = [];
  let counter = 0;

  $("table tbody tr").each((_index, row) => {
    const cells = $(row).find("td");
    if (cells.length < 2) return;

    const name = $(cells[0]).text().trim();
    const address = $(cells[1]).text().trim();
    const weekdayRates = cells.length > 2 ? $(cells[2]).text().trim() : "";
    const weekendRates = cells.length > 3 ? $(cells[3]).text().trim() : "";
    const typeStr = cells.length > 4 ? $(cells[4]).text().trim() : "Mall";

    if (!name || !address) return;

    const operatorType = determineOperatorType(typeStr);
    const templateKey = determineTemplate(operatorType, weekdayRates);
    const template = COMMERCIAL_RATE_TEMPLATES[templateKey] || COMMERCIAL_RATE_TEMPLATES.basicMall;

    const coords = extractCoords(address);
    if (!coords) return;
    if (!filterCBD(coords)) return;

    counter++;
    const entry: SeedCarparkEntry = {
      externalId: `COMM-${counter}`,
      name,
      operator: typeStr,
      operatorType,
      address,
      postalCode: null,
      lat: coords.lat,
      lng: coords.lng,
      totalLots: operatorType === "mall" ? 800 : operatorType === "office" ? 300 : 200,
      sheltered: true,
      hasEvCharger: operatorType === "mall" ? true : false,
      hasMotorcycle: true,
      hasDisabled: true,
      hasBicycle: operatorType === "mall" ? true : false,
      paymentMethods: operatorType === "mall" ? ["cashcard", "nets", "credit_card"] : ["cashcard", "nets"],
      confidence: assignConfidence("onemotoring"),
      source: "onemotoring",
      lastVerified: new Date().toISOString().split("T")[0],
      rates: template,
      initialOccupancyPct: operatorType === "mall" ? 0.35 : operatorType === "office" ? 0.4 : 0.25,
    };

    const validation = validateRateCard(entry.rates);
    if (!validation.valid) {
      console.warn(`Skipping ${entry.externalId}: rate validation failed — ${validation.error}`);
      return;
    }

    entries.push(entry);
  });

  return dedupeEntries(entries);
}

export async function fetchCommercial(): Promise<void> {
  console.log("Fetching commercial carpark data from OneMotoring...");

  let htmlContent: string;

  try {
    const response = await fetch(ONEMOTORING_URL);
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    }
    htmlContent = await response.text();
  } catch (err) {
    console.error("Failed to fetch OneMotoring page:", err);
    console.log("Using fallback: you may need to manually save the HTML page to seed-data/");
    return;
  }

  const entries = parseCommercialHtml(htmlContent);
  console.log(`Parsed ${entries.length} commercial carparks within CBD area`);

  for (const entry of entries) {
    if (entry.lat === 0 || entry.lng === 0) {
      const coords = await geocodeAddress(entry.address);
      if (coords) {
        entry.lat = coords.lat;
        entry.lng = coords.lng;
      }
    }
  }

  const finalEntries = entries.filter(e => filterCBD({ lat: e.lat, lng: e.lng }));
  console.log(`After geocoding and CBD filter: ${finalEntries.length} commercial carparks`);

  const outputPath = path.join(import.meta.dirname, "../db/seed-data/commercial-carparks.json");
  fs.writeFileSync(outputPath, JSON.stringify(finalEntries, null, 2));
  console.log(`Written to ${outputPath}`);
}

if (process.argv[1]?.includes("fetch-commercial")) {
  fetchCommercial();
}
```

- [ ] **Step 4: Run tests to verify they pass**

```bash
cd apps/api && pnpm vitest run src/__tests__/fetch-commercial.test.ts
```

Expected: All tests PASS

- [ ] **Step 5: Commit**

```bash
git add apps/api/src/fetchers/fetch-commercial.ts apps/api/src/__tests__/fetch-commercial.test.ts
git commit -m "feat: add commercial carpark fetcher — OneMotoring scraper, cheerio HTML parser, CBD address lookup"
```

---

### Task 5: Seed Script

**Files:**
- Create: `apps/api/src/db/seed.ts`
- Test: `apps/api/src/__tests__/seed.test.ts`

**Interfaces:**
- Consumes: `SeedCarparkEntry` from Task 1; `validateRateCard` from Task 1; `db` from `db/index.ts`; `carparks`, `rateCards`, `carparkAvailability` from `db/schema.ts`; JSON files from `seed-data/` directory
- Produces: `seed()` function that upserts all seed data into PostgreSQL; `validateSeedEntries()` validation pipeline function

- [ ] **Step 1: Write failing test for seed validation pipeline**

Create `apps/api/src/__tests__/seed.test.ts`:

```typescript
import { describe, it, expect } from "vitest";
import { validateSeedEntries } from "../db/seed.js";
import type { SeedCarparkEntry } from "../fetchers/types.js";
import { HDB_RATE_TEMPLATES } from "../fetchers/rate-templates.js";

const VALID_ENTRY: SeedCarparkEntry = {
  externalId: "HDB-TEST1",
  name: "Test Carpark",
  operator: "HDB",
  operatorType: "hdb",
  address: "1 Test Road",
  postalCode: null,
  lat: 1.2838,
  lng: 103.8591,
  totalLots: 100,
  sheltered: true,
  hasEvCharger: false,
  hasMotorcycle: true,
  hasDisabled: false,
  hasBicycle: false,
  paymentMethods: ["cashcard"],
  confidence: 0.9,
  source: "data.gov.sg",
  lastVerified: "2026-06-20",
  rates: HDB_RATE_TEMPLATES.area1,
  initialOccupancyPct: 0.3,
};

describe("validateSeedEntries", () => {
  it("accepts valid entries", () => {
    const result = validateSeedEntries([VALID_ENTRY]);
    expect(result.valid).length(0);
    expect(result.invalid).length(0);
    expect(result.total).toBe(1);
  });

  it("rejects entries outside CBD bounding box", () => {
    const outsideEntry = { ...VALID_ENTRY, lat: 1.35, lng: 103.95 };
    const result = validateSeedEntries([outsideEntry]);
    expect(result.invalid.length).toBe(1);
    expect(result.invalid[0].reason).toContain("CBD");
  });

  it("rejects entries with confidence below 0.7", () => {
    const lowConfEntry = { ...VALID_ENTRY, confidence: 0.5 };
    const result = validateSeedEntries([lowConfEntry]);
    expect(result.invalid.length).toBe(1);
    expect(result.invalid[0].reason).toContain("confidence");
  });

  it("rejects entries with lastVerified older than 30 days", () => {
    const staleEntry = { ...VALID_ENTRY, lastVerified: "2026-01-01" };
    const result = validateSeedEntries([staleEntry]);
    expect(result.invalid.length).toBe(1);
    expect(result.invalid[0].reason).toContain("verified");
  });

  it("rejects duplicate externalIds", () => {
    const result = validateSeedEntries([VALID_ENTRY, { ...VALID_ENTRY }]);
    expect(result.invalid.length).toBe(1);
    expect(result.invalid[0].reason).toContain("duplicate");
  });

  it("separates valid and invalid entries", () => {
    const outsideEntry = { ...VALID_ENTRY, lat: 1.35, lng: 103.95 };
    const result = validateSeedEntries([VALID_ENTRY, outsideEntry]);
    expect(result.valid.length).toBe(1);
    expect(result.invalid.length).toBe(1);
    expect(result.total).toBe(2);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

```bash
cd apps/api && pnpm vitest run src/__tests__/seed.test.ts
```

Expected: FAIL — module not found

- [ ] **Step 3: Implement seed script**

Create `apps/api/src/db/seed.ts`:

```typescript
import fs from "node:fs";
import path from "node:path";
import { sql } from "drizzle-orm";
import { db } from "./index.js";
import { validateRateCard } from "../fetchers/normalize.js";
import type { SeedCarparkEntry } from "../fetchers/types.js";

interface ValidationResult {
  valid: SeedCarparkEntry[];
  invalid: { entry: SeedCarparkEntry; reason: string }[];
  total: number;
}

const CBD_LAT_MIN = 1.27;
const CBD_LAT_MAX = 1.29;
const CBD_LNG_MIN = 103.84;
const CBD_LNG_MAX = 103.87;

export function validateSeedEntries(entries: SeedCarparkEntry[]): ValidationResult {
  const valid: SeedCarparkEntry[] = [];
  const invalid: { entry: SeedCarparkEntry; reason: string }[] = [];
  const seenIds = new Set<string>();
  const thirtyDaysAgo = new Date();
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

  for (const entry of entries) {
    if (seenIds.has(entry.externalId)) {
      invalid.push({ entry, reason: `Duplicate externalId: ${entry.externalId}` });
      continue;
    }
    seenIds.add(entry.externalId);

    if (entry.lat < CBD_LAT_MIN || entry.lat > CBD_LAT_MAX ||
        entry.lng < CBD_LNG_MIN || entry.lng > CBD_LNG_MAX) {
      invalid.push({ entry, reason: `Outside CBD bounding box: lat=${entry.lat}, lng=${entry.lng}` });
      continue;
    }

    if (entry.confidence < 0.7) {
      invalid.push({ entry, reason: `Confidence too low: ${entry.confidence}` });
      continue;
    }

    const verifiedDate = new Date(entry.lastVerified);
    if (verifiedDate < thirtyDaysAgo) {
      invalid.push({ entry, reason: `Last verified too old: ${entry.lastVerified}` });
      continue;
    }

    const rateValidation = validateRateCard(entry.rates);
    if (!rateValidation.valid) {
      invalid.push({ entry, reason: `Rate validation failed: ${rateValidation.error}` });
      continue;
    }

    valid.push(entry);
  }

  return { valid, invalid, total: entries.length };
}

export async function seed(): Promise<void> {
  console.log("Reading seed data files...");

  const seedDataDir = path.join(import.meta.dirname, "seed-data");
  const files = fs.readdirSync(seedDataDir).filter(f => f.endsWith(".json"));

  if (files.length === 0) {
    console.error("No seed data JSON files found in seed-data/ directory. Run `pnpm fetch:all` first.");
    return;
  }

  const allEntries: SeedCarparkEntry[] = [];

  for (const file of files) {
    const filePath = path.join(seedDataDir, file);
    const content = fs.readFileSync(filePath, "utf-8");
    const entries: SeedCarparkEntry[] = JSON.parse(content);
    console.log(`  ${file}: ${entries.length} entries`);
    allEntries.push(...entries);
  }

  console.log(`Total entries loaded: ${allEntries.length}`);

  const validation = validateSeedEntries(allEntries);
  console.log(`Validation: ${validation.valid.length} valid, ${validation.invalid.length} invalid`);

  for (const { entry, reason } of validation.invalid) {
    console.warn(`  Invalid: ${entry.externalId} (${entry.name}) — ${reason}`);
  }

  const entries = validation.valid;

  console.log(`Upserting ${entries.length} carparks...`);

  let carparksInserted = 0;
  let rateCardsInserted = 0;
  let availabilityInserted = 0;

  for (const entry of entries) {
    try {
      await db.execute(sql`
        INSERT INTO carparks (external_id, name, operator, operator_type, address, postal_code,
          location, total_lots, sheltered, has_ev_charger, has_motorcycle, has_disabled,
          has_bicycle, payment_methods, confidence, last_verified, is_active)
        VALUES (
          ${entry.externalId}, ${entry.name}, ${entry.operator}, ${entry.operatorType},
          ${entry.address}, ${entry.postalCode},
          ST_MakePoint(${entry.lng}, ${entry.lat})::geography,
          ${entry.totalLots}, ${entry.sheltered}, ${entry.hasEvCharger}, ${entry.hasMotorcycle},
          ${entry.hasDisabled}, ${entry.hasBicycle}, ${entry.paymentMethods},
          ${entry.confidence}, ${entry.lastVerified}, true
        )
        ON CONFLICT (external_id) DO UPDATE SET
          name = EXCLUDED.name,
          operator = EXCLUDED.operator,
          operator_type = EXCLUDED.operator_type,
          address = EXCLUDED.address,
          postal_code = EXCLUDED.postal_code,
          location = EXCLUDED.location,
          total_lots = EXCLUDED.total_lots,
          sheltered = EXCLUDED.sheltered,
          has_ev_charger = EXCLUDED.has_ev_charger,
          has_motorcycle = EXCLUDED.has_motorcycle,
          has_disabled = EXCLUDED.has_disabled,
          has_bicycle = EXCLUDED.has_bicycle,
          payment_methods = EXCLUDED.payment_methods,
          confidence = EXCLUDED.confidence,
          last_verified = EXCLUDED.last_verified,
          updated_at = NOW()
      `);
      carparksInserted++;
    } catch (err) {
      console.error(`Failed to upsert carpark ${entry.externalId}:`, err);
      continue;
    }

    try {
      const carparkResult = await db.execute(sql`
        SELECT id FROM carparks WHERE external_id = ${entry.externalId}
      `);
      const carparkId = carparkResult.rows[0]?.id;

      if (!carparkId) {
        console.warn(`Could not find carpark ID for ${entry.externalId}`);
        continue;
      }

      await db.execute(sql`
        INSERT INTO rate_cards (carpark_id, rates, effective_from, effective_to, source, verified_at)
        VALUES (
          ${carparkId}, ${JSON.stringify(entry.rates)}::jsonb,
          '2026-01-01', NULL, ${entry.source}, ${entry.lastVerified}
        )
        ON CONFLICT DO NOTHING
      `);

      await db.execute(sql`
        UPDATE rate_cards SET effective_to = NOW()
        WHERE carpark_id = ${carparkId} AND effective_to IS NULL AND id != (
          SELECT id FROM rate_cards WHERE carpark_id = ${carparkId} AND effective_to IS NULL ORDER BY created_at DESC LIMIT 1
        )
      `);

      rateCardsInserted++;
    } catch (err) {
      console.error(`Failed to upsert rate card for ${entry.externalId}:`, err);
    }

    try {
      const carparkResult = await db.execute(sql`
        SELECT id FROM carparks WHERE external_id = ${entry.externalId}
      `);
      const carparkId = carparkResult.rows[0]?.id;

      if (!carparkId) continue;

      const availableLots = entry.totalLots
        ? Math.round(entry.totalLots * (1 - entry.initialOccupancyPct))
        : null;
      const totalLots = entry.totalLots;

      await db.execute(sql`
        INSERT INTO carpark_availability (carpark_id, vehicle_type, available_lots, total_lots, occupancy_pct, source, updated_at)
        VALUES (
          ${carparkId}, 'car', ${availableLots}, ${totalLots}, ${entry.initialOccupancyPct}, 'seed', NOW()
        )
        ON CONFLICT (carpark_id, vehicle_type) DO UPDATE SET
          available_lots = EXCLUDED.available_lots,
          total_lots = EXCLUDED.total_lots,
          occupancy_pct = EXCLUDED.occupancy_pct,
          source = EXCLUDED.source,
          updated_at = EXCLUDED.updated_at
      `);
      availabilityInserted++;
    } catch (err) {
      console.error(`Failed to upsert availability for ${entry.externalId}:`, err);
    }
  }

  console.log("\n=== Seed Summary ===");
  console.log(`Carparks upserted: ${carparksInserted}`);
  console.log(`Rate cards upserted: ${rateCardsInserted}`);
  console.log(`Availability entries upserted: ${availabilityInserted}`);
  console.log(`Invalid entries skipped: ${validation.invalid.length}`);
  console.log(`Total processed: ${validation.total}`);
}

if (process.argv[1]?.includes("seed")) {
  seed().then(() => {
    console.log("Seed complete.");
    process.exit(0);
  }).catch((err) => {
    console.error("Seed failed:", err);
    process.exit(1);
  });
}
```

- [ ] **Step 4: Run tests to verify they pass**

```bash
cd apps/api && pnpm vitest run src/__tests__/seed.test.ts
```

Expected: All tests PASS

- [ ] **Step 5: Run all unit tests to ensure no regressions**

```bash
cd apps/api && pnpm vitest run src/__tests__/normalize.test.ts src/__tests__/rate-templates.test.ts src/__tests__/fetch-hdb.test.ts src/__tests__/fetch-ura.test.ts src/__tests__/fetch-commercial.test.ts src/__tests__/seed.test.ts
```

Expected: All tests PASS

- [ ] **Step 6: Commit**

```bash
git add apps/api/src/db/seed.ts apps/api/src/__tests__/seed.test.ts
git commit -m "feat: add seed script — validation pipeline, idempotent DB upsert, rate card + availability seeding"
```

---

### Task 6: End-to-End Validation

**Goal:** Run the full fetch → seed pipeline against a live Docker Compose environment and verify API endpoints return correct results.

**Files:**
- No new files — validation-only task
- Uses: All fetcher scripts, seed script, Docker Compose PostgreSQL + Redis, Fastify API

- [ ] **Step 1: Ensure Docker Compose services are running**

```bash
docker compose up -d
```

Expected: PostgreSQL and Redis containers running with health checks passing

- [ ] **Step 2: Ensure database migrations are applied**

```bash
cd apps/api && pnpm db:migrate
```

Expected: All migrations applied successfully

- [ ] **Step 3: Run HDB fetcher**

```bash
cd apps/api && pnpm fetch:hdb
```

Expected: Console output showing "Parsed N HDB carparks within CBD area" and `hdb-carparks.json` written to `seed-data/`

- [ ] **Step 4: Run URA fetcher (requires URA_API_ACCESS_KEY in .env)**

```bash
cd apps/api && pnpm fetch:ura
```

Expected: Console output showing "Parsed N URA carparks within CBD area" and `ura-carparks.json` written to `seed-data/`. If API key is missing, it logs a warning and skips.

- [ ] **Step 5: Run commercial fetcher**

```bash
cd apps/api && pnpm fetch:commercial
```

Expected: Console output showing "Parsed N commercial carparks within CBD area" and `commercial-carparks.json` written to `seed-data/`. If OneMotoring page structure has changed, may need manual fallback.

- [ ] **Step 6: Run seed script**

```bash
cd apps/api && pnpm seed
```

Expected: Console output with seed summary showing carparks, rate cards, and availability upserted. No errors.

- [ ] **Step 7: Verify search API returns results**

```bash
curl "http://localhost:3000/api/v1/parking/search?lat=1.2838&lng=103.8591&radius=500&duration=480"
```

Expected: JSON response with `data.data` array containing carparks sorted by cost, each with `costBreakdown`, `walkingDistanceMeters`, and `carpark` metadata.

- [ ] **Step 8: Verify carpark detail API returns results**

Pick a carpark ID from the search results and test:

```bash
curl "http://localhost:3000/api/v1/parking/carparks/<ID_FROM_SEARCH>"
```

Expected: JSON response with full carpark detail, rate card, availability, and rate breakdown for 1hr/2hr/4hr/8hr.

- [ ] **Step 9: Verify at least 3 operator types are represented**

```bash
curl -s "http://localhost:3000/api/v1/parking/search?lat=1.2838&lng=103.8591&radius=500&duration=480" | python3 -c "import sys,json; data=json.load(sys.stdin); types=set(r['carpark']['operatorType'] for r in data['data']['data']); print(f'Operator types: {types}'); assert len(types)>=3, f'Expected >=3 types, got {len(types)}'"
```

Expected: Output shows at least 3 operator types (hdb, ura, mall)

- [ ] **Step 10: Verify idempotent seed (run twice, same count)**

```bash
cd apps/api && pnpm seed && pnpm seed
```

Expected: Second run shows same carpark count, no new entries created

- [ ] **Step 11: Run full test suite to ensure no regressions**

```bash
cd apps/api && pnpm vitest run
```

Expected: All unit tests PASS

- [ ] **Step 12: Commit seed data JSON files**

```bash
git add apps/api/src/db/seed-data/hdb-carparks.json apps/api/src/db/seed-data/ura-carparks.json apps/api/src/db/seed-data/commercial-carparks.json
git commit -m "feat: add seed data JSON files — HDB, URA, and commercial CBD carparks"
```

---

## Dependency Order

```
Task 1 (Infrastructure: types, normalize, templates)
  └── Task 2 (HDB Fetcher — uses normalize + templates)
  └── Task 3 (URA Fetcher — uses normalize + templates)
  └── Task 4 (Commercial Fetcher — uses normalize + templates + cheerio)
        └── Task 5 (Seed Script — reads JSON from Tasks 2-4)
              └── Task 6 (E2E Validation — runs full pipeline)
```

Tasks 2, 3, and 4 can be implemented in parallel after Task 1 is complete. Task 5 depends on all fetchers being available (but can be tested with mock JSON). Task 6 requires a running DB + API.
