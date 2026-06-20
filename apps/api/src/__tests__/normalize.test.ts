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
    const result = svy21ToWgs84(30869.296, 29581.579);
    expect(result.lat).toBeCloseTo(1.2838, 3);
    expect(result.lng).toBeCloseTo(103.8591, 3);
  });

  it("converts CBD office building coordinates", () => {
    const result = svy21ToWgs84(29856.544, 29161.386);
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
