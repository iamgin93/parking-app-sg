import { calculateParkingCost } from "../services/rate-calculator.js";
import type { SeedCarparkEntry } from "./types.js";
import type { RateStructureUnion, RateCard } from "@parksmart/shared";

const CBD_LAT_MIN = 1.27;
const CBD_LAT_MAX = 1.29;
const CBD_LNG_MIN = 103.84;
const CBD_LNG_MAX = 103.87;

const SVY21_A = 6378137.0;
const SVY21_F = 1 / 298.257223563;
const SVY21_E2 = 2 * SVY21_F - SVY21_F * SVY21_F;
const SVY21_EPRIME2 = SVY21_E2 / (1 - SVY21_E2);
const SVY21_CENTRAL_MERIDIAN_RAD = 103.833333 * Math.PI / 180;
const SVY21_LAT_OF_ORIGIN_RAD = 1.366667 * Math.PI / 180;
const SVY21_FALSE_EASTING = 28001.642;
const SVY21_FALSE_NORTHING = 38744.572;
const SVY21_K0 = 1.0;

function computeMeridianDistance(latRad: number): number {
  const e2 = SVY21_E2;
  const e4 = e2 * e2;
  const e6 = e4 * e2;
  return SVY21_A * (
    (1 - e2 / 4 - 3 * e4 / 64 - 5 * e6 / 256) * latRad
    - (3 * e2 / 8 + 3 * e4 / 32 + 45 * e6 / 1024) * Math.sin(2 * latRad)
    + (15 * e4 / 256 + 45 * e6 / 1024) * Math.sin(4 * latRad)
    - (35 * e6 / 3072) * Math.sin(6 * latRad)
  );
}

export function svy21ToWgs84(eastings: number, northings: number): { lat: number; lng: number } {
  const M0 = computeMeridianDistance(SVY21_LAT_OF_ORIGIN_RAD);
  const N = northings - SVY21_FALSE_NORTHING;
  const E = eastings - SVY21_FALSE_EASTING;

  const Mf = M0 + N / SVY21_K0;
  const e2 = SVY21_E2;
  const e4 = e2 * e2;
  const e6 = e4 * e2;
  const mu = Mf / (SVY21_A * (1 - e2 / 4 - 3 * e4 / 64 - 5 * e6 / 256));

  const e1 = (1 - Math.sqrt(1 - e2)) / (1 + Math.sqrt(1 - e2));
  const e1_2 = e1 * e1;
  const e1_3 = e1_2 * e1;
  const e1_4 = e1_3 * e1;

  const lat1 = mu
    + (3 * e1 / 2 - 27 * e1_3 / 32) * Math.sin(2 * mu)
    + (21 * e1_2 / 16 - 55 * e1_4 / 32) * Math.sin(4 * mu)
    + (151 * e1_3 / 96) * Math.sin(6 * mu)
    + (1097 * e1_4 / 512) * Math.sin(8 * mu);

  const sinLat1 = Math.sin(lat1);
  const cosLat1 = Math.cos(lat1);
  const tanLat1 = Math.tan(lat1);

  const N1 = SVY21_A / Math.sqrt(1 - e2 * sinLat1 * sinLat1);
  const T1 = tanLat1 * tanLat1;
  const C1 = SVY21_EPRIME2 * cosLat1 * cosLat1;
  const R1 = SVY21_A * (1 - e2) / Math.pow(1 - e2 * sinLat1 * sinLat1, 1.5);
  const D = E / (N1 * SVY21_K0);

  const D2 = D * D;
  const D3 = D2 * D;
  const D4 = D2 * D2;
  const D5 = D4 * D;
  const D6 = D3 * D3;
  const D7 = D5 * D2;

  const lat = lat1 - (N1 * tanLat1 / R1) * (
    D2 / 2
    - (5 + 3 * T1 + 10 * C1 - 4 * C1 * C1 - 9 * SVY21_EPRIME2) * D4 / 24
    + (61 + 90 * T1 + 298 * C1 + 45 * T1 * T1 - 252 * SVY21_EPRIME2 - 3 * C1 * C1) * D6 / 720
  );

  const lng = SVY21_CENTRAL_MERIDIAN_RAD + (
    D
    - (1 + 2 * T1 + C1) * D3 / 6
    + (5 - 2 * C1 + 28 * T1 - 3 * C1 * C1 + 8 * SVY21_EPRIME2 + 24 * T1 * T1) * D5 / 120
    + (61 + 662 * T1 + 1320 * T1 * T1 + 720 * T1 * T1 * T1) * D7 / 5040
  ) / cosLat1;

  return {
    lat: lat * 180 / Math.PI,
    lng: lng * 180 / Math.PI,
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
