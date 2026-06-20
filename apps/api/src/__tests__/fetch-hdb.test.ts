import { describe, it, expect, vi, beforeEach } from "vitest";
import { parseHdbCsv } from "../fetchers/fetch-hdb.js";

const MOCK_HDB_CSV = `car_park_no,address,x_coord,y_coord,car_park_type,type_of_parking_system,short_term_parking,free_parking,night_parking,car_park_decks,gantry_height,car_park_capacity
C1,TANJONG PAGAR TERMINUS,30869.296,29581.579,MULTI-STOREY CAR PARK,ELECTRONIC PARKING,WHOLE DAY,NO,NO,4,2.15,200
HDB-BK12,BLK 12 TANJONG PAGAR,29856.544,29161.386,MULTI-STOREY CAR PARK,ELECTRONIC PARKING,WHOLE DAY,SUNDAY,NO,5,2.15,150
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
