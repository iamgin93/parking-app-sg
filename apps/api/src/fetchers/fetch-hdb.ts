import fs from "node:fs";
import path from "node:path";
import { svy21ToWgs84, filterCBD, dedupeEntries, validateRateCard, assignConfidence } from "./normalize.js";
import { HDB_RATE_TEMPLATES } from "./rate-templates.js";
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
    const rates = { ...template };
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
