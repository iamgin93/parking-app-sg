# Milestone 5: Seed Data Design — Fetch → JSON → Seed

> **Date:** 2026-06-20
> **Status:** Approved
> **Milestone:** 5 — Seed Data (~100 CBD Carparks)

---

## Goal

Populate the database with ~100 realistic, verified carpark entries covering the CBD area so that the API endpoints (search, detail, comparison) return meaningful results with correct cost calculations.

## Approach

**Fetch → JSON → Seed (2-step):** Separate fetcher scripts pull data from 3 external sources and dump normalized JSON files. A seed script reads those JSON files, validates, and upserts into PostgreSQL. This decouples fetching from seeding, enabling re-seed without re-fetch and easy debugging of intermediate data.

---

## Architecture

### File Structure

```
apps/api/src/
├── db/
│   ├── seed.ts                  # Main seed script — reads JSON, validates, upserts
│   ├── seed-data/               # Intermediate JSON files (fetcher output)
│   │   ├── hdb-carparks.json
│   │   ├── ura-carparks.json
│   │   └── commercial-carparks.json
│   ├── schema.ts                # (existing, unchanged)
│   └── index.ts                 # (existing, unchanged)
├── fetchers/
│   ├── fetch-hdb.ts             # Fetch from Data.gov.sg → hdb-carparks.json
│   ├── fetch-ura.ts             # Fetch from URA Data Service API → ura-carparks.json
│   ├── fetch-commercial.ts      # Scrape OneMotoring → commercial-carparks.json
│   ├── normalize.ts             # Shared normalization utilities
│   └── types.ts                 # SeedCarparkEntry type
└── __tests__/
    ├── seed.test.ts              # Seed validation logic tests
    ├── normalize.test.ts         # Normalization utility tests
    ├── fetch-hdb.test.ts         # HDB fetcher tests (mocked CSV)
    ├── fetch-ura.test.ts         # URA fetcher tests (mocked API)
    └── fetch-commercial.test.ts  # Commercial fetcher tests (mocked HTML)
```

### Data Flow

```
Data.gov.sg (CSV) ──→ fetch-hdb.ts ──→ hdb-carparks.json ──┐
URA API (JSON) ─────→ fetch-ura.ts ───→ ura-carparks.json ──┤──→ seed.ts ──→ PostgreSQL
OneMotoring (HTML) ─→ fetch-commercial.ts → commercial.json ─┘
```

---

## Intermediate JSON Schema

Every fetcher outputs an array of `SeedCarparkEntry`:

```typescript
interface SeedCarparkEntry {
  // Carpark metadata
  externalId: string;              // Source ID (HDB carpark code, URA ref, etc.)
  name: string;
  operator: string;                // "HDB", "URA", "CapitaLand", etc.
  operatorType: OperatorType;      // "hdb" | "ura" | "mall" | "office" | "private"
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
  confidence: number;              // 0.7–1.0
  source: string;                  // "data.gov.sg" | "ura-api" | "onemotoring"
  lastVerified: string;            // ISO date string

  // Rate card
  rates: RateStructureUnion;       // Normalized into existing shared type format

  // Availability placeholder
  initialOccupancyPct: number;     // 0.0–1.0, e.g. 0.3 for 30% occupied
}
```

This type uses `RateStructureUnion`, `OperatorType`, and `PaymentMethod` from `@parksmart/shared` — fetchers must normalize their source data into these existing types.

---

## Fetcher Details

### HDB Fetcher (`fetch-hdb.ts`)

**Source:** Data.gov.sg
- HDB Carpark Information CSV — carpark codes, addresses, coordinates, type, total lots
- HDB Carpark Rates — per-30min rates by zone (Area 1, Area 2, etc.)

**Fetch flow:**
1. Download HDB carpark info CSV → parse rows
2. Download HDB rate table → parse into zone-based rate templates
3. Filter to CBD area (lat 1.27–1.29, lng 103.84–103.87)
4. Assign each carpark its rate template based on HDB zone
5. Output `SeedCarparkEntry[]` to `seed-data/hdb-carparks.json`

**HDB rate templates:** HDB has standardized rates by zone, not per-carpark. ~5 templates covering CBD HDB zones. Each template is an `HdbRate` object with weekday/weekend `RatePeriod[]`.

**Expected output:** ~30 HDB carparks

**Confidence:** 0.9 (official government data, well-structured)

---

### URA Fetcher (`fetch-ura.ts`)

**Source:** URA Data Service API (`https://www.ura.gov.sg/uraDataService`)
- Endpoint: `retrieveCarParkList` — returns available URA carparks with details
- Requires URA API access key (passed as query param `accessKey`)
- Rate info included in carpark response; coordinates may need OneMap geocoding if not provided

**Fetch flow:**
1. Call URA carpark API → get JSON response
2. Parse each carpark entry (name, address, coordinates, rate info)
3. Filter to CBD area
4. Normalize URA rate format into `UraRate` — per-30min with peak/off-peak tiers
5. Output `SeedCarparkEntry[]` to `seed-data/ura-carparks.json`

**URA rate templates:** URA has standardized rates by area. ~3 templates (CBD Area 1, CBD Area 2, non-CBD). Each template is an `UraRate` object.

**Expected output:** ~20 URA carparks

**Confidence:** 0.9 (official government API, structured data)

---

### Commercial Fetcher (`fetch-commercial.ts`)

**Source:** LTA OneMotoring website — commercial carpark rates page

**Fetch flow:**
1. HTTP GET the carpark rates page
2. Parse HTML tables — extract carpark name, address, rate structure
3. Geocode addresses to lat/lng using OneMap API (free, Singapore-specific)
4. Normalize each into `MallRate`, `OfficeRate`, or `PrivateRate` based on operator type
5. Output `SeedCarparkEntry[]` to `seed-data/commercial-carparks.json`

**Challenges:**
- HTML scraping is fragile — page structure may change
- Rate formats vary wildly per mall (per-hour, per-entry, early-bird)
- Geocoding needed — OneMotoring doesn't provide coordinates

**Mitigation:**
- If scraping fails, fall back to manually curated JSON backup
- OneMap API for geocoding (free, no key required for basic usage)
- Template-based rates for similar mall categories (e.g. CapitaLand malls share patterns)

**Expected output:** ~50 commercial carparks (20 malls + 30 offices/hotels)

**Confidence:** 0.7 (scraped data, less structured, may need manual verification)

---

## Shared Normalization Utilities (`normalize.ts`)

- `filterCBD(entry)` — reject entries outside lat 1.27–1.29, lng 103.84–103.87
- `dedupeByNameOrLocation(entries)` — remove duplicates within 50m or same name
- `validateRateCard(rates)` — run `calculateParkingCost` with test inputs (weekday 8hr, weekend 3hr), reject if errors
- `geocodeAddress(address)` — OneMap API lookup for entries missing coordinates
- `assignConfidence(source)` — 0.9 for API data (HDB/URA), 0.7 for scraped (commercial)

---

## Seed Script (`seed.ts`)

**Flow:**
1. Read all JSON files from `seed-data/` directory
2. Merge into single `SeedCarparkEntry[]` array
3. Run validation pipeline:
   - All coordinates within CBD bounding box
   - No duplicates (by externalId, by name, by proximity <50m)
   - All rate cards pass `calculateParkingCost` without errors
   - All confidence >= 0.7
   - All lastVerified within last 30 days
4. Upsert carparks by `external_id` (idempotent — `ON CONFLICT DO UPDATE`)
5. Upsert rate cards (replace current rate where `effective_to IS NULL`)
6. Create availability entries using `initialOccupancyPct`
7. Log summary: count of carparks, rate cards, availability entries, duplicates removed

**Idempotency:** Running `pnpm seed` twice produces no duplicates or errors.

**Package.json scripts:**
```
"seed": "tsx src/db/seed.ts",
"fetch:hdb": "tsx src/fetchers/fetch-hdb.ts",
"fetch:ura": "tsx src/fetchers/fetch-ura.ts",
"fetch:commercial": "tsx src/fetchers/fetch-commercial.ts",
"fetch:all": "pnpm fetch:hdb && pnpm fetch:ura && pnpm fetch:commercial"
```

---

## Testing Strategy

| Test File | What it covers |
|---|---|
| `normalize.test.ts` | CBD filter, dedup logic, geocode mock, confidence assignment |
| `fetch-hdb.test.ts` | Parse mock CSV → validate SeedCarparkEntry output, rate template assignment |
| `fetch-ura.test.ts` | Parse mock API JSON → validate output, rate normalization |
| `fetch-commercial.test.ts` | Parse mock HTML → validate output, MallRate/OfficeRate normalization |
| `seed.test.ts` | Validation pipeline (reject bad coords, bad rates, duplicates), upsert logic (mock DB) |

No new integration tests — existing Milestone 4 integration tests verify that seeded data works when hitting the API endpoints.

---

## Post-Seed Validation (Acceptance Criteria)

After running `pnpm fetch:all && pnpm seed`:

1. `GET /api/v1/parking/search?lat=1.2838&lng=103.8591&radius=500&duration=480` returns results with correct cost calculations
2. At least 3 operator types represented (HDB, URA, mall)
3. No carpark within 50m of another with the same name
4. Every rate card produces valid `calculateParkingCost` output
5. Running `pnpm seed` twice produces same count with no duplicates
6. All carparks have `confidence >= 0.7`
7. All carparks have `last_verified` within last 30 days
8. Total seeded carparks approximately 100 (may vary by CBD filter results)

---

## Dependencies (New Packages)

- `tsx` — already in project for running TypeScript scripts
- `cheerio` — HTML parsing for OneMotoring scraper (lightweight jQuery-like API)
- No new runtime dependencies for the API server — fetchers are dev-time scripts only

---

## Connection to Milestone 6 (Ingestion Pipeline)

The fetcher scripts become the foundation for the ingestion pipeline:
- `fetch-hdb.ts` → evolves into `jobs/availability-poller.ts` (HDB availability) + `jobs/rate-sync.ts` (HDB rate updates)
- `fetch-ura.ts` → evolves into URA availability + rate sync jobs
- `fetch-commercial.ts` → evolves into periodic commercial rate scraper job

The `normalize.ts` utilities are directly reusable in the pipeline. The `SeedCarparkEntry` type informs the pipeline's normalization output format.

No duplication — Milestone 6 builds on top of this work.
