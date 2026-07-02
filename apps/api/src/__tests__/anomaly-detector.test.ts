import { describe, it, expect } from "vitest";
import { detectRateAnomaly } from "../jobs/anomaly-detector.js";
import type { HdbRate, UraRate, MallRate, OfficeRate, PrivateRate } from "@parksmart/shared";

describe("anomaly-detector", () => {
  describe("new carpark (no old rates)", () => {
    it("should not flag when oldRates is null", () => {
      const newRates: HdbRate = {
        operatorType: "hdb",
        weekday: [{ start: "07:00", end: "17:00", per30Min: 1.20 }],
        weekend: [{ start: "00:00", end: "00:00", per30Min: 0.60 }],
      };
      const result = detectRateAnomaly(null, newRates);
      expect(result.flagged).toBe(false);
    });
  });

  describe("minor rate changes (<=50%)", () => {
    it("should not flag a 5% increase in per30Min", () => {
      const oldRates: HdbRate = {
        operatorType: "hdb",
        weekday: [{ start: "07:00", end: "17:00", per30Min: 1.20 }],
        weekend: [{ start: "00:00", end: "00:00", per30Min: 0.60 }],
      };
      const newRates: HdbRate = {
        operatorType: "hdb",
        weekday: [{ start: "07:00", end: "17:00", per30Min: 1.26 }],
        weekend: [{ start: "00:00", end: "00:00", per30Min: 0.60 }],
      };
      const result = detectRateAnomaly(oldRates, newRates);
      expect(result.flagged).toBe(false);
    });

    it("should not flag a 40% increase", () => {
      const oldRates: UraRate = {
        operatorType: "ura",
        weekday: [{ start: "07:00", end: "17:00", per30Min: 2.00 }],
        weekend: [{ start: "00:00", end: "00:00", per30Min: 1.00 }],
      };
      const newRates: UraRate = {
        operatorType: "ura",
        weekday: [{ start: "07:00", end: "17:00", per30Min: 2.80 }],
        weekend: [{ start: "00:00", end: "00:00", per30Min: 1.00 }],
      };
      const result = detectRateAnomaly(oldRates, newRates);
      expect(result.flagged).toBe(false);
    });
  });

  describe("major rate changes (>50%)", () => {
    it("should flag a 60% increase in per30Min", () => {
      const oldRates: HdbRate = {
        operatorType: "hdb",
        weekday: [{ start: "07:00", end: "17:00", per30Min: 1.20 }],
        weekend: [{ start: "00:00", end: "00:00", per30Min: 0.60 }],
      };
      const newRates: HdbRate = {
        operatorType: "hdb",
        weekday: [{ start: "07:00", end: "17:00", per30Min: 2.00 }],
        weekend: [{ start: "00:00", end: "00:00", per30Min: 0.60 }],
      };
      const result = detectRateAnomaly(oldRates, newRates);
      expect(result.flagged).toBe(true);
      expect(result.reason).toContain("50%");
      expect(result.changePct).toBeGreaterThan(50);
    });

    it("should flag a >50% change in dailyCap", () => {
      const oldRates: MallRate = {
        operatorType: "mall",
        weekday: [{ start: "07:00", end: "17:00", perHour: 4.00 }],
        weekend: [{ start: "00:00", end: "00:00", perHour: 3.00 }],
        dailyCap: 20,
      };
      const newRates: MallRate = {
        operatorType: "mall",
        weekday: [{ start: "07:00", end: "17:00", perHour: 4.00 }],
        weekend: [{ start: "00:00", end: "00:00", perHour: 3.00 }],
        dailyCap: 40,
      };
      const result = detectRateAnomaly(oldRates, newRates);
      expect(result.flagged).toBe(true);
    });

    it("should flag a >50% change in earlyBird flatRate", () => {
      const oldRates: OfficeRate = {
        operatorType: "office",
        weekday: [{ start: "07:00", end: "18:00", per30Min: 4.00 }],
        earlyBird: { enterBefore: "08:30", flatRate: 8.00, until: "17:30" },
      };
      const newRates: OfficeRate = {
        operatorType: "office",
        weekday: [{ start: "07:00", end: "18:00", per30Min: 4.00 }],
        earlyBird: { enterBefore: "08:30", flatRate: 16.00, until: "17:30" },
      };
      const result = detectRateAnomaly(oldRates, newRates);
      expect(result.flagged).toBe(true);
    });
  });

  describe("structural mismatch", () => {
    it("should flag when operatorType changes", () => {
      const oldRates: HdbRate = {
        operatorType: "hdb",
        weekday: [{ start: "07:00", end: "17:00", per30Min: 1.20 }],
        weekend: [{ start: "00:00", end: "00:00", per30Min: 0.60 }],
      };
      const newRates: MallRate = {
        operatorType: "mall",
        weekday: [{ start: "07:00", end: "17:00", perHour: 4.00 }],
        weekend: [{ start: "00:00", end: "00:00", perHour: 3.00 }],
      };
      const result = detectRateAnomaly(oldRates, newRates);
      expect(result.flagged).toBe(true);
      expect(result.reason).toContain("operatorType");
    });
  });

  describe("identical rates", () => {
    it("should not flag when rates are identical", () => {
      const oldRates: HdbRate = {
        operatorType: "hdb",
        weekday: [{ start: "07:00", end: "17:00", per30Min: 1.20 }],
        weekend: [{ start: "00:00", end: "00:00", per30Min: 0.60 }],
      };
      const result = detectRateAnomaly(oldRates, oldRates);
      expect(result.flagged).toBe(false);
    });
  });

  describe("private rate perEntryFlatRate changes", () => {
    it("should flag >50% change in perEntryFlatRate", () => {
      const oldRates: PrivateRate = {
        operatorType: "private",
        perEntryFlatRate: 8.00,
        dailyCap: 24,
      };
      const newRates: PrivateRate = {
        operatorType: "private",
        perEntryFlatRate: 16.00,
        dailyCap: 24,
      };
      const result = detectRateAnomaly(oldRates, newRates);
      expect(result.flagged).toBe(true);
    });
  });
});
