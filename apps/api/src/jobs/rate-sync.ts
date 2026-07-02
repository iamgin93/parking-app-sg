import type { FastifyInstance } from "fastify";
import { sql } from "drizzle-orm";
import { db } from "../db/index.js";
import { fetchHdbData } from "../fetchers/fetch-hdb.js";
import { fetchUraData } from "../fetchers/fetch-ura.js";
import { fetchCommercialData } from "../fetchers/fetch-commercial.js";
import { detectRateAnomaly } from "./anomaly-detector.js";
import type { SeedCarparkEntry } from "../fetchers/types.js";
import type { RateStructureUnion } from "@parksmart/shared";

export async function rateSyncHandler(app: FastifyInstance): Promise<Record<string, unknown>> {
  const startTime = Date.now();
  let totalCarparks = 0;
  let ratesChanged = 0;
  let anomalies = 0;
  let skipped = 0;
  const changedIds: string[] = [];

  const allEntries: SeedCarparkEntry[] = [];

  const fetchers = [
    { name: "hdb", fn: fetchHdbData },
    { name: "ura", fn: fetchUraData },
    { name: "commercial", fn: fetchCommercialData },
  ];

  for (const { name, fn } of fetchers) {
    try {
      const entries = await fn();
      app.log.info({ fetcher: name, count: entries.length }, "Fetcher returned data");
      allEntries.push(...entries);
    } catch (err: any) {
      app.log.error({ fetcher: name, error: err?.message }, "Fetcher failed");
    }
  }

  totalCarparks = allEntries.length;

  for (const entry of allEntries) {
    try {
      const carparkResult = await db.execute(sql`
        SELECT id FROM carparks WHERE external_id = ${entry.externalId}
      `);
      const carparkId = carparkResult.rows[0]?.id as string | undefined;

      if (!carparkId) {
        skipped++;
        continue;
      }

      const currentRateResult = await db.execute(sql`
        SELECT rates FROM rate_cards WHERE carpark_id = ${carparkId} AND effective_to IS NULL ORDER BY created_at DESC LIMIT 1
      `);
      const currentRates = currentRateResult.rows[0]?.rates as RateStructureUnion | undefined;

      if (!currentRates) {
        await db.execute(sql`
          INSERT INTO rate_cards (carpark_id, rates, effective_from, effective_to, source, verified_at)
          VALUES (${carparkId}, ${JSON.stringify(entry.rates)}::jsonb, '2026-01-01', NULL, ${entry.source}, ${entry.lastVerified})
        `);
        ratesChanged++;
        changedIds.push(carparkId);
        continue;
      }

      const isIdentical = JSON.stringify(currentRates) === JSON.stringify(entry.rates);
      if (isIdentical) {
        skipped++;
        continue;
      }

      const anomalyResult = detectRateAnomaly(currentRates, entry.rates);
      if (anomalyResult.flagged) {
        anomalies++;
        app.log.warn({
          carpark: entry.externalId,
          anomaly: anomalyResult.reason,
          changePct: anomalyResult.changePct,
        }, "Rate change flagged as anomaly — skipping auto-apply");

        await db.execute(sql`
          INSERT INTO rate_history (carpark_id, old_rates, new_rates, source)
          VALUES (${carparkId}, ${JSON.stringify(currentRates)}::jsonb, ${JSON.stringify(entry.rates)}::jsonb, ${`rate-sync-flagged: ${anomalyResult.reason}`})
        `);
        continue;
      }

      await db.execute(sql`
        UPDATE rate_cards SET effective_to = NOW()
        WHERE carpark_id = ${carparkId} AND effective_to IS NULL
      `);

      await db.execute(sql`
        INSERT INTO rate_cards (carpark_id, rates, effective_from, effective_to, source, verified_at)
        VALUES (${carparkId}, ${JSON.stringify(entry.rates)}::jsonb, '2026-01-01', NULL, ${entry.source}, ${entry.lastVerified})
      `);

      await db.execute(sql`
        INSERT INTO rate_history (carpark_id, old_rates, new_rates, source)
        VALUES (${carparkId}, ${JSON.stringify(currentRates)}::jsonb, ${JSON.stringify(entry.rates)}::jsonb, 'rate-sync')
      `);

      ratesChanged++;
      changedIds.push(carparkId);
    } catch (err: any) {
      app.log.error({ carpark: entry.externalId, error: err?.message }, "Rate sync failed for carpark");
    }
  }

  for (const id of changedIds) {
    await app.cache.del(`carpark:${id}`);
  }
  await app.cache.delByPattern("search:*");
  await app.cache.delByPattern("compare:*");

  const latencyMs = Date.now() - startTime;

  app.log.info({
    job: "rate-sync",
    totalCarparks,
    ratesChanged,
    anomalies,
    skipped,
    latencyMs,
  });

  return { totalCarparks, ratesChanged, anomalies, skipped, latencyMs };
}
