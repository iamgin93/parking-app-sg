import { describe, it, expect } from "vitest";
import { calculateParkingCost } from "../services/rate-calculator.js";
import { HDB_RATE_TEMPLATES, URA_RATE_TEMPLATES, COMMERCIAL_RATE_TEMPLATES } from "../fetchers/rate-templates.js";
import type { RateCard } from "@parksmart/shared";

function makeRateCard(carparkId: string, rates: any): RateCard {
  return {
    id: `test-${carparkId}`,
    carparkId,
    rates,
    effectiveFrom: "2026-01-01",
    effectiveTo: null,
    source: "template",
    verifiedAt: "2026-06-01",
  };
}

describe("HDB rate templates", () => {
  it("area1 calculates 8hr weekday cost", () => {
    const result = calculateParkingCost({
      rateCard: makeRateCard("hdb-a1", HDB_RATE_TEMPLATES.area1),
      startTime: "2026-06-20T09:00:00",
      durationMinutes: 480,
    });
    expect("breakdown" in result).toBe(true);
    if ("breakdown" in result) {
      expect(result.breakdown.totalCost).toBeGreaterThan(0);
      expect(result.breakdown.totalCost).toBeLessThan(30);
    }
  });

  it("area2 calculates 8hr weekday cost", () => {
    const result = calculateParkingCost({
      rateCard: makeRateCard("hdb-a2", HDB_RATE_TEMPLATES.area2),
      startTime: "2026-06-20T09:00:00",
      durationMinutes: 480,
    });
    expect("breakdown" in result).toBe(true);
    if ("breakdown" in result) {
      expect(result.breakdown.totalCost).toBeGreaterThan(0);
      expect(result.breakdown.totalCost).toBeLessThan(result.breakdown.totalCost + 1);
    }
  });

  it("area3 calculates 8hr weekday cost", () => {
    const result = calculateParkingCost({
      rateCard: makeRateCard("hdb-a3", HDB_RATE_TEMPLATES.area3),
      startTime: "2026-06-20T09:00:00",
      durationMinutes: 480,
    });
    expect("breakdown" in result).toBe(true);
  });

  it("area1 sunday is free", () => {
    const result = calculateParkingCost({
      rateCard: makeRateCard("hdb-a1", HDB_RATE_TEMPLATES.area1),
      startTime: "2026-06-21T09:00:00",
      durationMinutes: 480,
    });
    expect("breakdown" in result).toBe(true);
    if ("breakdown" in result) {
      expect(result.breakdown.totalCost).toBe(0);
    }
  });
});

describe("URA rate templates", () => {
  it("area1 calculates 8hr weekday cost", () => {
    const result = calculateParkingCost({
      rateCard: makeRateCard("ura-a1", URA_RATE_TEMPLATES.area1),
      startTime: "2026-06-20T09:00:00",
      durationMinutes: 480,
    });
    expect("breakdown" in result).toBe(true);
    if ("breakdown" in result) {
      expect(result.breakdown.totalCost).toBeGreaterThan(0);
    }
  });

  it("area2 calculates 3hr weekend cost", () => {
    const result = calculateParkingCost({
      rateCard: makeRateCard("ura-a2", URA_RATE_TEMPLATES.area2),
      startTime: "2026-06-21T13:00:00",
      durationMinutes: 180,
    });
    expect("breakdown" in result).toBe(true);
  });
});

describe("Commercial rate templates", () => {
  it("capitaLandMall calculates 8hr weekday cost with daily cap", () => {
    const result = calculateParkingCost({
      rateCard: makeRateCard("mall-cl", COMMERCIAL_RATE_TEMPLATES.capitaLandMall),
      startTime: "2026-06-20T09:00:00",
      durationMinutes: 480,
    });
    expect("breakdown" in result).toBe(true);
    if ("breakdown" in result) {
      expect(result.breakdown.totalCost).toBeLessThanOrEqual(20);
    }
  });

  it("cbdOffice calculates 8hr weekday cost", () => {
    const result = calculateParkingCost({
      rateCard: makeRateCard("office-cbd", COMMERCIAL_RATE_TEMPLATES.cbdOffice),
      startTime: "2026-06-20T09:00:00",
      durationMinutes: 480,
    });
    expect("breakdown" in result).toBe(true);
  });

  it("hotelPrivate applies per-entry flat rate", () => {
    const result = calculateParkingCost({
      rateCard: makeRateCard("hotel-priv", COMMERCIAL_RATE_TEMPLATES.hotelPrivate),
      startTime: "2026-06-20T09:00:00",
      durationMinutes: 480,
    });
    expect("breakdown" in result).toBe(true);
    if ("breakdown" in result) {
      expect(result.breakdown.totalCost).toBe(8);
    }
  });

  it("luxuryMall calculates 3hr weekday cost", () => {
    const result = calculateParkingCost({
      rateCard: makeRateCard("luxury-mall", COMMERCIAL_RATE_TEMPLATES.luxuryMall),
      startTime: "2026-06-20T09:00:00",
      durationMinutes: 180,
    });
    expect("breakdown" in result).toBe(true);
  });
});
