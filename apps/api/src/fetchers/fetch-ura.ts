import fs from "node:fs";
import path from "node:path";
import { filterCBD, dedupeEntries, validateRateCard, assignConfidence } from "./normalize.js";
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
  for (const [key, value] of Object.entries(URA_AREA_MAP)) {
    if (nameLower.includes(key.toLowerCase())) return value;
  }
  if (nameLower.includes("shenton") || nameLower.includes("raffles") || nameLower.includes("marina")) {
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

export async function fetchUraData(): Promise<SeedCarparkEntry[]> {
  const accessKey = process.env.URA_API_ACCESS_KEY;
  if (!accessKey) {
    console.warn("URA_API_ACCESS_KEY not set — skipping URA data fetch");
    return [];
  }

  try {
    const url = `${URA_API_BASE}/invoke/v1/listings/carpark/list?accessKey=${encodeURIComponent(accessKey)}`;
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    }
    const data: UraApiResponse = await response.json() as UraApiResponse;
    return parseUraApiResponse(data);
  } catch (err) {
    console.error("Failed to fetch URA carpark data:", err);
    return [];
  }
}

export async function fetchURA(): Promise<void> {
  const accessKey = process.env.URA_API_ACCESS_KEY;
  if (!accessKey) {
    console.error("URA_API_ACCESS_KEY not set in environment. Set it in .env or .env.local");
    console.log("You can apply for a key at https://www.ura.gov.sg/uraDataService/");
    return;
  }

  console.log("Fetching URA carpark data from URA Data Service API...");

  const entries = await fetchUraData();
  console.log(`Parsed ${entries.length} URA carparks within CBD area`);

  const outputPath = path.join(import.meta.dirname, "../db/seed-data/ura-carparks.json");
  fs.writeFileSync(outputPath, JSON.stringify(entries, null, 2));
  console.log(`Written to ${outputPath}`);
}

if (process.argv[1]?.includes("fetch-ura")) {
  fetchURA();
}
