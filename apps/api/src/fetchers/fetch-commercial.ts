import fs from "node:fs";
import path from "node:path";
import * as cheerio from "cheerio";
import { filterCBD, dedupeEntries, validateRateCard, assignConfidence, geocodeAddress } from "./normalize.js";
import { COMMERCIAL_RATE_TEMPLATES } from "./rate-templates.js";
import type { SeedCarparkEntry } from "./types.js";

const ONEMOTORING_URL = "https://www.onemotoring.com.sg/parking/carpark-rates";

const CBD_ADDRESSES: Record<string, { lat: number; lng: number }> = {
  "6 raffles boulevard": { lat: 1.2820, lng: 103.8600 },
  "3 temasek boulevard": { lat: 1.2895, lng: 103.8598 },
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
  "2 temasek boulevard": { lat: 1.2860, lng: 103.8595 },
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
    const weekendRates = cells.length > 4 ? $(cells[3]).text().trim() : "";
    const typeStr = cells.length > 4 ? $(cells[4]).text().trim() : cells.length === 4 ? $(cells[3]).text().trim() : "Mall";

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
