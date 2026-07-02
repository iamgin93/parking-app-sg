import type { FastifyInstance } from "fastify";
import { sql } from "drizzle-orm";
import { db } from "../db/index.js";

const LTA_API_URL = "https://api.datamall.mytransport.sg/ltaodataservice/CarParkAvailabilityv2";

interface LtaCarparkEntry {
  CarParkNo: string;
  AvailableLots: number;
  UpdateDateTime: string;
}

interface LtaApiResponse {
  value: LtaCarparkEntry[];
}

let externalIdMap: Map<string, string> | null = null;

async function loadExternalIdMap(): Promise<Map<string, string>> {
  if (externalIdMap && externalIdMap.size > 0) return externalIdMap;

  const result = await db.execute(sql`
    SELECT id, external_id FROM carparks
    WHERE external_id LIKE 'HDB-%' OR external_id LIKE 'URA-%'
  `);

  const map = new Map<string, string>();
  for (const row of result.rows) {
    if (row.external_id && row.id) {
      map.set(row.external_id as string, row.id as string);
    }
  }

  externalIdMap = map;
  return map;
}

export async function availabilityPollerHandler(app: FastifyInstance): Promise<Record<string, unknown>> {
  const apiKey = process.env.LTA_DATAMALL_API_KEY;
  if (!apiKey) {
    app.log.warn("LTA_DATAMALL_API_KEY not set — skipping availability poll");
    return { skipped: true, reason: "missing API key" };
  }

  const startTime = Date.now();
  let carparks = 0;
  let upserted = 0;
  let errors = 0;

  try {
    const response = await fetch(LTA_API_URL, {
      headers: { AccountKey: apiKey },
    });

    if (!response.ok) {
      throw new Error(`LTA API returned HTTP ${response.status}`);
    }

    const data: LtaApiResponse = await response.json() as LtaApiResponse;
    carparks = data.value?.length ?? 0;

    const idMap = await loadExternalIdMap();
    const matchedEntries: { carparkId: string; availableLots: number }[] = [];

    for (const entry of data.value ?? []) {
      const carparkId = idMap.get(entry.CarParkNo);
      if (carparkId) {
        matchedEntries.push({
          carparkId,
          availableLots: entry.AvailableLots ?? 0,
        });
      }
    }

    for (let i = 0; i < matchedEntries.length; i += 50) {
      const batch = matchedEntries.slice(i, i + 50);
      try {
        for (const item of batch) {
          await db.execute(sql`
            INSERT INTO carpark_availability (carpark_id, vehicle_type, available_lots, total_lots, occupancy_pct, source, updated_at)
            VALUES (${item.carparkId}, 'car', ${item.availableLots}, null, null, 'lta-datamall', NOW())
            ON CONFLICT (carpark_id, vehicle_type) DO UPDATE SET
              available_lots = EXCLUDED.available_lots,
              source = EXCLUDED.source,
              updated_at = EXCLUDED.updated_at
          `);
        }
        upserted += batch.length;

        for (const item of batch) {
          await app.cache.del(`carpark:${item.carparkId}`);
        }
      } catch (err) {
        app.log.error({ error: err, batch: i }, "Batch upsert failed");
        errors += batch.length;
      }
    }

    await app.cache.delByPattern("search:*");
  } catch (err: any) {
    app.log.error({ error: err?.message }, "Availability poller failed");
    errors = carparks;
  }

  const latencyMs = Date.now() - startTime;

  app.log.info({
    job: "availability-poller",
    carparks,
    upserted,
    errors,
    latencyMs,
    source: "lta-datamall",
  });

  return { carparks, upserted, errors, latencyMs, source: "lta-datamall" };
}
