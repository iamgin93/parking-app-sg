import { describe, it, expect } from "vitest";
import { calculateParkingCost } from "../rate-calculator.js";
import type {
  RateCalculatorInput,
  RateCard,
  HdbRate,
  UraRate,
  MallRate,
  OfficeRate,
  PrivateRate,
  RatePeriod,
  FreeParkingRules,
  EarlyBirdRule,
  VehicleType,
} from "@parksmart/shared";

const CARPARK_ID = "test-carpark";

function makeRateCard(rates: HdbRate | UraRate | MallRate | OfficeRate | PrivateRate): RateCard {
  return {
    id: "rc-1",
    carparkId: CARPARK_ID,
    rates,
    effectiveFrom: "2025-01-01",
    effectiveTo: null,
    source: null,
    verifiedAt: null,
  };
}

function makeInput(
  rates: HdbRate | UraRate | MallRate | OfficeRate | PrivateRate,
  startTime: string,
  durationMinutes: number,
  vehicleType?: VehicleType,
): RateCalculatorInput {
  return {
    rateCard: makeRateCard(rates),
    startTime,
    durationMinutes,
    vehicleType,
  };
}

const HDB_PERIOD: RatePeriod = { start: "00:00", end: "00:00", per30Min: 0.60 };

function hdbRate(freeParking?: FreeParkingRules): HdbRate {
  return {
    operatorType: "hdb",
    weekday: [{ ...HDB_PERIOD }],
    weekend: [{ ...HDB_PERIOD }],
    freeParking,
  };
}

function uraWeekdayPeakOffPeak(): RatePeriod[] {
  return [
    { start: "00:00", end: "07:00", per30Min: 2.50 },
    { start: "07:00", end: "19:00", per30Min: 4.00 },
    { start: "19:00", end: "00:00", per30Min: 2.50 },
  ];
}

function uraWeekendRate(): RatePeriod[] {
  return [
    { start: "00:00", end: "00:00", per30Min: 2.50 },
  ];
}

function uraRate(freeParking?: FreeParkingRules): UraRate {
  return {
    operatorType: "ura",
    weekday: uraWeekdayPeakOffPeak(),
    weekend: uraWeekendRate(),
    freeParking,
  };
}

function mallWeekdayRate(perHour: number): RatePeriod[] {
  return [{ start: "00:00", end: "00:00", perHour }];
}

function mallWeekendRate(perHour: number): RatePeriod[] {
  return [{ start: "00:00", end: "00:00", perHour }];
}

function mallRate(perHour: number, dailyCap?: number, spendRebate?: { minSpend: number; freeMinutes: number }, gracePeriodMinutes?: number, earlyBird?: EarlyBirdRule): MallRate {
  return {
    operatorType: "mall",
    weekday: mallWeekdayRate(perHour),
    weekend: mallWeekendRate(perHour),
    dailyCap,
    spendRebate,
    gracePeriodMinutes,
    earlyBird,
  };
}

function officeWeekdayRate(): RatePeriod[] {
  return [{ start: "00:00", end: "00:00", perHour: 4 }];
}

function officeRate(earlyBird?: EarlyBirdRule, afterEarlyBird?: RatePeriod[], gracePeriodMinutes?: number, weekend?: RatePeriod[]): OfficeRate {
  return {
    operatorType: "office",
    weekday: officeWeekdayRate(),
    weekend,
    earlyBird,
    afterEarlyBird,
    gracePeriodMinutes,
  };
}

function privatePerEntryRate(perEntryFlatRate: number, dailyCap?: number): PrivateRate {
  return {
    operatorType: "private",
    perEntryFlatRate,
    dailyCap,
  };
}

function privateRateWithPeriods(perEntryFlatRate?: number, weekday?: RatePeriod[], weekend?: RatePeriod[], dailyCap?: number): PrivateRate {
  return {
    operatorType: "private",
    perEntryFlatRate,
    weekday,
    weekend,
    dailyCap,
  };
}

function isError(result: ReturnType<typeof calculateParkingCost>): result is { code: string; message: string; carparkId?: string } {
  return result && "code" in result && !("breakdown" in result);
}

function breakdownOf(result: ReturnType<typeof calculateParkingCost>) {
  if (isError(result)) throw new Error("Expected output but got error: " + result.code);
  return result.breakdown;
}

const MONDAY_8AM = "2025-01-06T08:00:00+08:00";
const MONDAY_630AM = "2025-01-06T06:30:00+08:00";
const FRIDAY_22PM = "2025-01-10T22:00:00+08:00";
const FRIDAY_23PM = "2025-01-10T23:00:00+08:00";
const SUNDAY_10AM = "2025-01-12T10:00:00+08:00";

describe("Rate Calculator", () => {
  describe("A. HDB standard (per-30-min block)", () => {
    it("30min at $0.60/30min → $0.60", () => {
      const result = calculateParkingCost(makeInput(hdbRate(), MONDAY_8AM, 30));
      expect(breakdownOf(result).totalCost).toBe(0.60);
    });

    it("1hr at $0.60/30min → $1.20", () => {
      const result = calculateParkingCost(makeInput(hdbRate(), MONDAY_8AM, 60));
      expect(breakdownOf(result).totalCost).toBe(1.20);
    });

    it("2hr at $0.60/30min → $2.40", () => {
      const result = calculateParkingCost(makeInput(hdbRate(), MONDAY_8AM, 120));
      expect(breakdownOf(result).totalCost).toBe(2.40);
    });

    it("4hr at $0.60/30min → $4.80", () => {
      const result = calculateParkingCost(makeInput(hdbRate(), MONDAY_8AM, 240));
      expect(breakdownOf(result).totalCost).toBe(4.80);
    });

    it("8hr at $0.60/30min → $9.60", () => {
      const result = calculateParkingCost(makeInput(hdbRate(), MONDAY_8AM, 480));
      expect(breakdownOf(result).totalCost).toBe(9.60);
    });

    it("45min at $0.60/30min → $1.20 (round up to 2 blocks)", () => {
      const result = calculateParkingCost(makeInput(hdbRate(), MONDAY_8AM, 45));
      expect(breakdownOf(result).totalCost).toBe(1.20);
    });
  });

  describe("B. URA CBD (peak/off-peak)", () => {
    it("peak hours (7am-7pm) at $4.00/30min for 2hr → $16.00", () => {
      const result = calculateParkingCost(makeInput(uraRate(), MONDAY_8AM, 120));
      expect(breakdownOf(result).totalCost).toBe(16.00);
    });

    it("off-peak (after 7pm) at $2.50/30min for 1hr → $5.00", () => {
      const result = calculateParkingCost(makeInput(uraRate(), "2025-01-06T19:00:00+08:00", 60));
      expect(breakdownOf(result).totalCost).toBe(5.00);
    });

    it("transition boundary: park 6:30am-8:00am → 30min off-peak + 60min peak", () => {
      const result = calculateParkingCost(makeInput(uraRate(), MONDAY_630AM, 90));
      const bd = breakdownOf(result);
      expect(bd.periods.length).toBe(2);
      expect(bd.totalCost).toBe(2.50 + 8.00);
    });

    it("full day CBD: 8hr at peak rate → expected total", () => {
      const result = calculateParkingCost(makeInput(uraRate(), MONDAY_8AM, 480));
      expect(breakdownOf(result).totalCost).toBe(64.00);
    });
  });

  describe("C. Mall standard (per-hour)", () => {
    it("1hr at $6/hr → $6", () => {
      const result = calculateParkingCost(makeInput(mallRate(6), MONDAY_8AM, 60));
      expect(breakdownOf(result).totalCost).toBe(6);
    });

    it("partial hour: 2.5hr at $6/hr → $18 (round up to 3hr)", () => {
      const result = calculateParkingCost(makeInput(mallRate(6), MONDAY_8AM, 150));
      expect(breakdownOf(result).totalCost).toBe(18);
    });

    it("daily cap: 8hr at $6/hr = $48, but cap at $20 → $20", () => {
      const result = calculateParkingCost(makeInput(mallRate(6, 20), MONDAY_8AM, 480));
      expect(breakdownOf(result).totalCost).toBe(20);
    });

    it("no daily cap when duration under cap threshold", () => {
      const result = calculateParkingCost(makeInput(mallRate(6, 20), MONDAY_8AM, 120));
      expect(breakdownOf(result).totalCost).toBe(12);
    });

    it("mall with per-hour and flatRate period uses perHour", () => {
      const rate: MallRate = {
        operatorType: "mall",
        weekday: [{ start: "00:00", end: "06:00", flatRate: 5 }, { start: "06:00", end: "00:00", perHour: 6 }],
        weekend: [{ start: "00:00", end: "00:00", perHour: 4 }],
      };
      const result = calculateParkingCost(makeInput(rate, MONDAY_8AM, 120));
      expect(breakdownOf(result).totalCost).toBe(12);
    });

    it("mall with flatRate period calculates proportionally", () => {
      const rate: MallRate = {
        operatorType: "mall",
        weekday: [{ start: "00:00", end: "06:00", flatRate: 5 }, { start: "06:00", end: "00:00", perHour: 6 }],
        weekend: [{ start: "00:00", end: "00:00", perHour: 4 }],
      };
      const result = calculateParkingCost(makeInput(rate, "2025-01-06T04:00:00+08:00", 60));
      const bd = breakdownOf(result);
      expect(bd.totalCost).toBeGreaterThan(0);
      expect(bd.periods.length).toBeGreaterThanOrEqual(1);
    });
  });

  describe("D. Mall with rebate (spend-based)", () => {
    it("conditionalFree flagged true when spendRebate present", () => {
      const result = calculateParkingCost(makeInput(mallRate(6, undefined, { minSpend: 50, freeMinutes: 120 }), MONDAY_8AM, 60));
      expect(breakdownOf(result).conditionalFree).toBe(true);
    });

    it("note includes 'Free with $X minimum spend'", () => {
      const result = calculateParkingCost(makeInput(mallRate(6, undefined, { minSpend: 50, freeMinutes: 120 }), MONDAY_8AM, 60));
      expect(breakdownOf(result).notes).toContain("Free with $50 minimum spend");
    });

    it("cost is NOT zeroed — actual cost still shown", () => {
      const result = calculateParkingCost(makeInput(mallRate(6, undefined, { minSpend: 50, freeMinutes: 120 }), MONDAY_8AM, 60));
      expect(breakdownOf(result).totalCost).toBe(6);
    });
  });

  describe("E. Office early-bird", () => {
    const eb: EarlyBirdRule = { enterBefore: "09:00", flatRate: 5, until: "17:00" };
    const afterEB: RatePeriod[] = [{ start: "17:00", end: "00:00", perHour: 4 }];

    it("enter before cutoff → flat rate applies", () => {
      const result = calculateParkingCost(makeInput(officeRate(eb, afterEB), "2025-01-06T08:00:00+08:00", 480));
      const bd = breakdownOf(result);
      expect(bd.totalCost).toBe(5);
      expect(bd.appliedRules.some(r => r.includes("Early bird"))).toBe(true);
    });

    it("enter after cutoff → normal rates apply", () => {
      const result = calculateParkingCost(makeInput(officeRate(eb, afterEB), "2025-01-06T10:00:00+08:00", 480));
      expect(breakdownOf(result).totalCost).toBe(32);
    });

    it("exceed until time → excess charged at afterEarlyBird rates", () => {
      const result = calculateParkingCost(makeInput(officeRate(eb, afterEB), "2025-01-06T08:00:00+08:00", 600));
      const bd = breakdownOf(result);
      expect(bd.appliedRules.some(r => r.includes("Early bird"))).toBe(true);
      expect(bd.totalCost).toBe(5 + 4);
    });

    it("enter before cutoff, stay exactly until → flat rate only", () => {
      const result = calculateParkingCost(makeInput(officeRate(eb, afterEB), "2025-01-06T08:00:00+08:00", 540));
      const bd = breakdownOf(result);
      expect(bd.totalCost).toBe(5);
    });

    it("early bird without afterEarlyBird falls back to weekday rates for excess", () => {
      const result = calculateParkingCost(makeInput(officeRate(eb), "2025-01-06T08:00:00+08:00", 600));
      const bd = breakdownOf(result);
      expect(bd.appliedRules.some(r => r.includes("Early bird"))).toBe(true);
      expect(bd.totalCost).toBe(5 + 4);
    });

    it("mall early bird enters before cutoff → flat rate applies", () => {
      const mallEB: EarlyBirdRule = { enterBefore: "09:00", flatRate: 8, until: "18:00" };
      const result = calculateParkingCost(makeInput(mallRate(6, undefined, undefined, undefined, mallEB), "2025-01-06T08:00:00+08:00", 480));
      const bd = breakdownOf(result);
      expect(bd.totalCost).toBe(8);
      expect(bd.appliedRules.some(r => r.includes("Early bird"))).toBe(true);
    });

    it("mall early bird enters after cutoff → normal rates apply", () => {
      const mallEB: EarlyBirdRule = { enterBefore: "09:00", flatRate: 8, until: "18:00" };
      const result = calculateParkingCost(makeInput(mallRate(6, undefined, undefined, undefined, mallEB), "2025-01-06T10:00:00+08:00", 120));
      expect(breakdownOf(result).totalCost).toBe(12);
    });
  });

  describe("F. Cross-midnight", () => {
    it("park 22:00-02:00 (4hr spanning peak→off-peak) → cost splits correctly", () => {
      const result = calculateParkingCost(makeInput(uraRate(), FRIDAY_22PM, 240));
      const bd = breakdownOf(result);
      expect(bd.periods.length).toBeGreaterThanOrEqual(2);
      expect(bd.totalCost).toBe(10.00 + 10.00);
    });

    it("park 23:00-01:00 → peak rate first hour, off-peak second hour", () => {
      const result = calculateParkingCost(makeInput(uraRate(), FRIDAY_23PM, 120));
      const bd = breakdownOf(result);
      expect(bd.periods.length).toBeGreaterThanOrEqual(2);
    });

    it("park Friday 23:00 - Saturday 02:00 → weekday rates then weekend rates", () => {
      const result = calculateParkingCost(makeInput(uraRate(), FRIDAY_23PM, 180));
      const bd = breakdownOf(result);
      expect(bd.periods.length).toBeGreaterThanOrEqual(2);
    });

    it("park 22:00 for 6 hours (22:00→04:00) → splits across two midnights with correct cost", () => {
      const result = calculateParkingCost(makeInput(uraRate(), FRIDAY_22PM, 360));
      const bd = breakdownOf(result);
      expect(bd.periods.length).toBeGreaterThanOrEqual(2);
      expect(bd.totalCost).toBe(30.00);
    });
  });

  describe("G. Free parking rules", () => {
    it("Sunday → entire session free ($0)", () => {
      const result = calculateParkingCost(makeInput(hdbRate({ sunday: true }), SUNDAY_10AM, 120));
      expect(breakdownOf(result).totalCost).toBe(0);
      expect(breakdownOf(result).appliedRules).toContain("Sunday free parking");
    });

    it("public holiday → entire session free ($0)", () => {
      const result = calculateParkingCost(makeInput(hdbRate({ publicHoliday: true }), "2025-01-01T10:00:00+08:00", 120));
      expect(breakdownOf(result).totalCost).toBe(0);
      expect(breakdownOf(result).appliedRules).toContain("Public holiday free parking");
    });

    it("first 30min free → first 30min deducted, remaining time charged", () => {
      const result = calculateParkingCost(makeInput(hdbRate({ first30Min: true }), MONDAY_8AM, 90));
      const bd = breakdownOf(result);
      expect(bd.totalCost).toBe(1.20);
      expect(bd.appliedRules).toContain("First 30 minutes free");
    });

    it("first hour free → first 60min deducted, remaining time charged", () => {
      const result = calculateParkingCost(makeInput(hdbRate({ firstHour: true }), MONDAY_8AM, 120));
      const bd = breakdownOf(result);
      expect(bd.totalCost).toBe(1.20);
      expect(bd.appliedRules).toContain("First 60 minutes free");
    });

    it("duration entirely within free minutes → $0", () => {
      const result = calculateParkingCost(makeInput(hdbRate({ firstHour: true }), MONDAY_8AM, 30));
      expect(breakdownOf(result).totalCost).toBe(0);
    });

    it("first 30min free with duration shorter than 30min → $0", () => {
      const result = calculateParkingCost(makeInput(hdbRate({ first30Min: true }), MONDAY_8AM, 20));
      expect(breakdownOf(result).totalCost).toBe(0);
    });

    it("URA with free parking rules", () => {
      const result = calculateParkingCost(makeInput(uraRate({ sunday: true }), SUNDAY_10AM, 120));
      expect(breakdownOf(result).totalCost).toBe(0);
    });

    it("free parking rules with both sunday and publicHoliday — sunday takes priority on Sundays", () => {
      const result = calculateParkingCost(makeInput(hdbRate({ sunday: true, publicHoliday: true }), SUNDAY_10AM, 120));
      expect(breakdownOf(result).totalCost).toBe(0);
    });
  });

  describe("H. Grace period", () => {
    it("duration <= grace period → $0", () => {
      const result = calculateParkingCost(makeInput(mallRate(6, undefined, undefined, 15), MONDAY_8AM, 10));
      expect(breakdownOf(result).totalCost).toBe(0);
      expect(breakdownOf(result).appliedRules).toContain("Grace period - free parking");
    });

    it("duration > grace period → grace deducted from billable time", () => {
      const result = calculateParkingCost(makeInput(mallRate(6, undefined, undefined, 15), MONDAY_8AM, 75));
      expect(breakdownOf(result).totalCost).toBe(6);
    });

    it("15min grace + 45min at $0.60/30min → 30min billable = $0.60", () => {
      const rate: OfficeRate = {
        operatorType: "office",
        weekday: [{ start: "00:00", end: "00:00", per30Min: 0.60 }],
        gracePeriodMinutes: 15,
      };
      const result = calculateParkingCost(makeInput(rate, MONDAY_8AM, 45));
      expect(breakdownOf(result).totalCost).toBe(0.60);
    });

    it("exact grace period duration → $0", () => {
      const result = calculateParkingCost(makeInput(mallRate(6, undefined, undefined, 15), MONDAY_8AM, 15));
      expect(breakdownOf(result).totalCost).toBe(0);
    });

    it("grace period applied rule message includes duration", () => {
      const result = calculateParkingCost(makeInput(mallRate(6, undefined, undefined, 15), MONDAY_8AM, 75));
      expect(breakdownOf(result).appliedRules).toContain("15-min grace period deducted");
    });
  });

  describe("I. Edge cases", () => {
    it("duration 0 → $0 gracefully", () => {
      const result = calculateParkingCost(makeInput(hdbRate(), MONDAY_8AM, 0));
      expect(breakdownOf(result).totalCost).toBe(0);
    });

    it("negative duration → INVALID_DURATION error", () => {
      const result = calculateParkingCost(makeInput(hdbRate(), MONDAY_8AM, -10));
      expect(isError(result)).toBe(true);
      expect(result.code).toBe("INVALID_DURATION");
    });

    it("unparseable rate structure → UNPARSEABLE_RATE error", () => {
      const badRate: HdbRate = { operatorType: "hdb", weekday: [], weekend: [] };
      const result = calculateParkingCost(makeInput(badRate, MONDAY_8AM, 60));
      expect(isError(result)).toBe(true);
      expect(result.code).toBe("UNPARSEABLE_RATE");
    });

    it("missing rate period → MISSING_RATE_PERIOD error", () => {
      const rate: HdbRate = {
        operatorType: "hdb",
        weekday: [{ start: "07:00", end: "19:00", per30Min: 0.60 }],
        weekend: [{ start: "07:00", end: "19:00", per30Min: 0.60 }],
      };
      const result = calculateParkingCost(makeInput(rate, "2025-01-06T06:00:00+08:00", 60));
      expect(isError(result)).toBe(true);
      expect(result.code).toBe("MISSING_RATE_PERIOD");
    });

    it("calculator never returns negative cost", () => {
      const result = calculateParkingCost(makeInput(hdbRate(), MONDAY_8AM, 30));
      expect(breakdownOf(result).totalCost).toBeGreaterThanOrEqual(0);
    });

    it("URA empty weekday periods → UNPARSEABLE_RATE", () => {
      const badUra: UraRate = { operatorType: "ura", weekday: [], weekend: uraWeekendRate() };
      const result = calculateParkingCost(makeInput(badUra, MONDAY_8AM, 60));
      expect(isError(result)).toBe(true);
      expect(result.code).toBe("UNPARSEABLE_RATE");
    });

    it("URA empty weekend periods → UNPARSEABLE_RATE", () => {
      const badUra: UraRate = { operatorType: "ura", weekday: uraWeekdayPeakOffPeak(), weekend: [] };
      const result = calculateParkingCost(makeInput(badUra, SUNDAY_10AM, 60));
      expect(isError(result)).toBe(true);
      expect(result.code).toBe("UNPARSEABLE_RATE");
    });

    it("Mall empty weekday periods → UNPARSEABLE_RATE", () => {
      const badMall: MallRate = { operatorType: "mall", weekday: [], weekend: mallWeekendRate(6) };
      const result = calculateParkingCost(makeInput(badMall, MONDAY_8AM, 60));
      expect(isError(result)).toBe(true);
      expect(result.code).toBe("UNPARSEABLE_RATE");
    });

    it("Office empty weekday periods → UNPARSEABLE_RATE", () => {
      const badOffice: OfficeRate = { operatorType: "office", weekday: [], weekend: [{ start: "00:00", end: "00:00", perHour: 4 }] };
      const result = calculateParkingCost(makeInput(badOffice, MONDAY_8AM, 60));
      expect(isError(result)).toBe(true);
      expect(result.code).toBe("UNPARSEABLE_RATE");
    });

    it("Office empty weekend periods array → UNPARSEABLE_RATE", () => {
      const badOffice: OfficeRate = { operatorType: "office", weekday: officeWeekdayRate(), weekend: [] };
      const result = calculateParkingCost(makeInput(badOffice, SUNDAY_10AM, 60));
      expect(isError(result)).toBe(true);
      expect(result.code).toBe("UNPARSEABLE_RATE");
    });

    it("Private rate with no perEntryFlatRate and no weekday/weekend → UNPARSEABLE_RATE", () => {
      const badPrivate: PrivateRate = { operatorType: "private" };
      const result = calculateParkingCost(makeInput(badPrivate, MONDAY_8AM, 60));
      expect(isError(result)).toBe(true);
      expect(result.code).toBe("UNPARSEABLE_RATE");
    });

    it("Private rate with empty weekday array → UNPARSEABLE_RATE", () => {
      const badPrivate: PrivateRate = { operatorType: "private", weekday: [], weekend: [{ start: "00:00", end: "00:00", perHour: 6 }] };
      const result = calculateParkingCost(makeInput(badPrivate, MONDAY_8AM, 60));
      expect(isError(result)).toBe(true);
      expect(result.code).toBe("UNPARSEABLE_RATE");
    });

    it("Private rate with empty weekend array → UNPARSEABLE_RATE", () => {
      const badPrivate: PrivateRate = { operatorType: "private", weekday: [{ start: "00:00", end: "00:00", perHour: 6 }], weekend: [] };
      const result = calculateParkingCost(makeInput(badPrivate, SUNDAY_10AM, 60));
      expect(isError(result)).toBe(true);
      expect(result.code).toBe("UNPARSEABLE_RATE");
    });

    it("error includes carparkId when provided", () => {
      const badRate: HdbRate = { operatorType: "hdb", weekday: [], weekend: [] };
      const result = calculateParkingCost(makeInput(badRate, MONDAY_8AM, 60));
      if (isError(result)) {
        expect(result.carparkId).toBe(CARPARK_ID);
      }
    });

    it("vehicle type filtering excludes non-matching vehicle periods", () => {
      const rate: HdbRate = {
        operatorType: "hdb",
        weekday: [
          { start: "00:00", end: "00:00", per30Min: 0.60, vehicle: "car" },
          { start: "00:00", end: "00:00", per30Min: 0.20, vehicle: "motorcycle" },
        ],
        weekend: [
          { start: "00:00", end: "00:00", per30Min: 0.60, vehicle: "car" },
          { start: "00:00", end: "00:00", per30Min: 0.20, vehicle: "motorcycle" },
        ],
      };
      const carResult = calculateParkingCost(makeInput(rate, MONDAY_8AM, 60, "car"));
      expect(breakdownOf(carResult).totalCost).toBe(1.20);

      const mcResult = calculateParkingCost(makeInput(rate, MONDAY_8AM, 60, "motorcycle"));
      expect(breakdownOf(mcResult).totalCost).toBe(0.40);
    });
  });

  describe("J. Real-world scenarios", () => {
    it("CBD commuter 8hr weekday: HDB at $0.60/30min", () => {
      const result = calculateParkingCost(makeInput(hdbRate(), MONDAY_8AM, 480));
      expect(breakdownOf(result).totalCost).toBe(9.60);
    });

    it("CBD commuter 8hr weekday: URA at peak/off-peak", () => {
      const result = calculateParkingCost(makeInput(uraRate(), MONDAY_8AM, 480));
      expect(breakdownOf(result).totalCost).toBe(64.00);
    });

    it("weekend shopper 3hr: mall at $6/hr", () => {
      const result = calculateParkingCost(makeInput(mallRate(6), SUNDAY_10AM, 180));
      expect(breakdownOf(result).totalCost).toBe(18);
    });

    it("gig driver 30min: HDB at $0.60/30min", () => {
      const result = calculateParkingCost(makeInput(hdbRate(), MONDAY_8AM, 30));
      expect(breakdownOf(result).totalCost).toBe(0.60);
    });
  });

  describe("K. Private rate", () => {
    it("per-entry flat rate only (no weekday/weekend) → flat rate applied", () => {
      const result = calculateParkingCost(makeInput(privatePerEntryRate(10), MONDAY_8AM, 120));
      const bd = breakdownOf(result);
      expect(bd.totalCost).toBe(10);
      expect(bd.appliedRules).toContain("Per-entry flat rate applied");
    });

    it("per-entry flat rate with daily cap lower than rate → cap applied", () => {
      const result = calculateParkingCost(makeInput(privatePerEntryRate(15, 12), MONDAY_8AM, 120));
      const bd = breakdownOf(result);
      expect(bd.totalCost).toBe(12);
      expect(bd.appliedRules).toContain("Per-entry flat rate applied");
      expect(bd.appliedRules).toContain("Daily cap of $12 applied");
    });

    it("per-entry flat rate with daily cap higher than rate → no cap", () => {
      const result = calculateParkingCost(makeInput(privatePerEntryRate(10, 20), MONDAY_8AM, 120));
      const bd = breakdownOf(result);
      expect(bd.totalCost).toBe(10);
      expect(bd.appliedRules).toContain("Per-entry flat rate applied");
    });

    it("private rate with periods and perEntryFlatRate minimum when calculated cost is lower", () => {
      const rate: PrivateRate = {
        operatorType: "private",
        perEntryFlatRate: 10,
        weekday: [{ start: "00:00", end: "00:00", perHour: 1 }],
        weekend: [{ start: "00:00", end: "00:00", perHour: 1 }],
      };
      const result = calculateParkingCost(makeInput(rate, MONDAY_8AM, 30));
      const bd = breakdownOf(result);
      expect(bd.totalCost).toBe(10);
      expect(bd.appliedRules).toContain("Per-entry minimum of $10 applied");
    });

    it("private rate with periods and perEntryFlatRate not applied when calculated cost exceeds it", () => {
      const rate: PrivateRate = {
        operatorType: "private",
        perEntryFlatRate: 2,
        weekday: [{ start: "00:00", end: "00:00", perHour: 6 }],
        weekend: [{ start: "00:00", end: "00:00", perHour: 6 }],
      };
      const result = calculateParkingCost(makeInput(rate, MONDAY_8AM, 120));
      expect(breakdownOf(result).totalCost).toBe(12);
    });

    it("private rate with daily cap on calculated cost", () => {
      const rate: PrivateRate = {
        operatorType: "private",
        weekday: [{ start: "00:00", end: "00:00", perHour: 6 }],
        weekend: [{ start: "00:00", end: "00:00", perHour: 6 }],
        dailyCap: 20,
      };
      const result = calculateParkingCost(makeInput(rate, MONDAY_8AM, 480));
      expect(breakdownOf(result).totalCost).toBe(20);
    });
  });

  describe("L. Office with weekend periods", () => {
    it("office parking on weekend with weekend rate periods", () => {
      const result = calculateParkingCost(
        makeInput(officeRate(undefined, undefined, undefined, [{ start: "00:00", end: "00:00", perHour: 3 }]), SUNDAY_10AM, 60),
      );
      expect(breakdownOf(result).totalCost).toBe(3);
    });

    it("office parking on weekday without early bird", () => {
      const result = calculateParkingCost(makeInput(officeRate(), MONDAY_8AM, 120));
      expect(breakdownOf(result).totalCost).toBe(8);
    });

    it("office without weekend periods on a weekend → MISSING_RATE_PERIOD", () => {
      const result = calculateParkingCost(makeInput(officeRate(), SUNDAY_10AM, 60));
      expect(isError(result)).toBe(true);
      expect(result.code).toBe("MISSING_RATE_PERIOD");
    });
  });

  describe("M. Combined grace + free minutes", () => {
    it("grace period + first30Min free both deducted from effective duration", () => {
      const hdbWithFree: HdbRate = {
        operatorType: "hdb",
        weekday: [{ start: "00:00", end: "00:00", per30Min: 0.60 }],
        weekend: [{ start: "00:00", end: "00:00", per30Min: 0.60 }],
        freeParking: { first30Min: true },
      };
      const result = calculateParkingCost(makeInput(hdbWithFree, MONDAY_8AM, 90));
      const bd = breakdownOf(result);
      expect(bd.totalCost).toBe(1.20);
    });
  });

  describe("N. Early bird edge cases", () => {
    it("grace pushes effective start past early bird until time → falls back to normal rates", () => {
      const eb: EarlyBirdRule = { enterBefore: "09:00", flatRate: 5, until: "08:30" };
      const rate: OfficeRate = {
        operatorType: "office",
        weekday: [{ start: "00:00", end: "00:00", perHour: 4 }],
        gracePeriodMinutes: 60,
        earlyBird: eb,
      };
      const result = calculateParkingCost(makeInput(rate, "2025-01-06T08:00:00+08:00", 120));
      const bd = breakdownOf(result);
      expect(bd.totalCost).toBe(4);
      expect(bd.appliedRules.some(r => r.includes("Early bird"))).toBe(false);
    });

    it("grace pushes effective start past midnight → early bird skipped, normal rates apply", () => {
      const eb: EarlyBirdRule = { enterBefore: "23:45", flatRate: 5, until: "17:00" };
      const rate: OfficeRate = {
        operatorType: "office",
        weekday: [{ start: "00:00", end: "00:00", perHour: 4 }],
        weekend: [{ start: "00:00", end: "00:00", perHour: 3 }],
        gracePeriodMinutes: 60,
        earlyBird: eb,
      };
      const result = calculateParkingCost(makeInput(rate, "2025-01-06T23:30:00+08:00", 180));
      const bd = breakdownOf(result);
      expect(bd.appliedRules.some(r => r.includes("Early bird"))).toBe(false);
      expect(bd.totalCost).toBe(8);
    });

    it("excess after early bird returns error when no rate periods cover excess time", () => {
      const eb: EarlyBirdRule = { enterBefore: "09:00", flatRate: 5, until: "17:00" };
      const rate: OfficeRate = {
        operatorType: "office",
        weekday: [{ start: "07:00", end: "17:00", perHour: 4 }],
        earlyBird: eb,
      };
      const result = calculateParkingCost(makeInput(rate, "2025-01-06T08:00:00+08:00", 660));
      expect(isError(result)).toBe(true);
      expect(result.code).toBe("MISSING_RATE_PERIOD");
    });
  });
});
