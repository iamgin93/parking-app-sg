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
      invalid.push({ entry, reason: `duplicate externalId: ${entry.externalId}` });
      continue;
    }
    seenIds.add(entry.externalId);

    if (entry.lat < CBD_LAT_MIN || entry.lat > CBD_LAT_MAX ||
        entry.lng < CBD_LNG_MIN || entry.lng > CBD_LNG_MAX) {
      invalid.push({ entry, reason: `Outside CBD bounding box: lat=${entry.lat}, lng=${entry.lng}` });
      continue;
    }

    if (entry.confidence < 0.7) {
      invalid.push({ entry, reason: `confidence too low: ${entry.confidence}` });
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
          ${entry.hasDisabled}, ${entry.hasBicycle}, ARRAY[${sql.join(entry.paymentMethods.map(m => sql`${m}`), sql`, `)}]::text[],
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
