import {
  RateCalculatorInput,
  RateCalculatorOutput,
  RateCalculationError,
  CostBreakdown,
  CostPeriod,
  RateStructureUnion,
  RatePeriod,
  FreeParkingRules,
  EarlyBirdRule,
  SpendRebate,
  VehicleType,
} from "@parksmart/shared";

function isPublicHoliday(date: string): boolean {
  return false;
}

function getDayType(startTime: string): "weekday" | "weekend" {
  const day = new Date(startTime).getDay();
  return day === 0 || day === 6 ? "weekend" : "weekday";
}

function parseTimeToMinutes(time: string): number {
  const parts = time.split(":");
  return parseInt(parts[0], 10) * 60 + parseInt(parts[1], 10);
}

function parseEndTimeToMinutes(time: string): number {
  if (time === "00:00") return 1440;
  return parseTimeToMinutes(time);
}

function getRatePeriodsForDay(rate: RateStructureUnion, dayType: "weekday" | "weekend"): RatePeriod[] {
  switch (rate.operatorType) {
    case "hdb":
      return dayType === "weekday" ? rate.weekday : rate.weekend;
    case "ura":
      return dayType === "weekday" ? rate.weekday : rate.weekend;
    case "mall":
      return dayType === "weekday" ? rate.weekday : rate.weekend;
    case "office":
      return dayType === "weekday" ? rate.weekday : (rate.weekend ?? []);
    case "private":
      return dayType === "weekday" ? (rate.weekday ?? []) : (rate.weekend ?? []);
  }
}

function getFreeParkingRules(rate: RateStructureUnion): FreeParkingRules | undefined {
  switch (rate.operatorType) {
    case "hdb":
      return rate.freeParking;
    case "ura":
      return rate.freeParking;
    default:
      return undefined;
  }
}

function getEarlyBirdRule(rate: RateStructureUnion): EarlyBirdRule | undefined {
  switch (rate.operatorType) {
    case "mall":
      return rate.earlyBird;
    case "office":
      return rate.earlyBird;
    default:
      return undefined;
  }
}

function getAfterEarlyBirdRatePeriods(rate: RateStructureUnion): RatePeriod[] | undefined {
  if (rate.operatorType === "office") return rate.afterEarlyBird;
  return undefined;
}

function getDailyCap(rate: RateStructureUnion): number | undefined {
  switch (rate.operatorType) {
    case "mall":
      return rate.dailyCap;
    case "private":
      return rate.dailyCap;
    default:
      return undefined;
  }
}

function getGracePeriodMinutes(rate: RateStructureUnion): number | undefined {
  switch (rate.operatorType) {
    case "mall":
      return rate.gracePeriodMinutes;
    case "office":
      return rate.gracePeriodMinutes;
    default:
      return undefined;
  }
}

function getSpendRebate(rate: RateStructureUnion): SpendRebate | undefined {
  if (rate.operatorType === "mall") return rate.spendRebate;
  return undefined;
}

function findRatePeriodForTime(
  timeMinutes: number,
  ratePeriods: RatePeriod[],
  vehicleType?: VehicleType
): RatePeriod | null {
  for (const rp of ratePeriods) {
    if (rp.vehicle && rp.vehicle !== vehicleType) continue;
    const rpStart = parseTimeToMinutes(rp.start);
    const rpEnd = parseEndTimeToMinutes(rp.end);
    if (timeMinutes >= rpStart && timeMinutes < rpEnd) {
      return rp;
    }
  }
  return null;
}

function calculateBlockCost(durationMinutes: number, ratePeriod: RatePeriod): number {
  if (ratePeriod.flatRate != null) {
    const windowDuration = parseEndTimeToMinutes(ratePeriod.end) - parseTimeToMinutes(ratePeriod.start);
    return windowDuration > 0 ? ratePeriod.flatRate * (durationMinutes / windowDuration) : ratePeriod.flatRate;
  }
  if (ratePeriod.per30Min != null) {
    const blocks = Math.ceil(durationMinutes / 30);
    return blocks * ratePeriod.per30Min;
  }
  if (ratePeriod.perHour != null) {
    const blocks = Math.ceil(durationMinutes / 60);
    return blocks * ratePeriod.perHour;
  }
  return 0;
}

function getRateValue(ratePeriod: RatePeriod): number {
  return ratePeriod.per30Min ?? ratePeriod.perHour ?? ratePeriod.flatRate ?? 0;
}

function getRateLabel(ratePeriod: RatePeriod): string {
  if (ratePeriod.flatRate != null) return "Flat rate";
  if (ratePeriod.per30Min != null) return "Per 30-min rate";
  if (ratePeriod.perHour != null) return "Per hour rate";
  return "Rate";
}

interface DaySegment {
  start: Date;
  end: Date;
  dayType: "weekday" | "weekend";
}

function splitAtMidnights(start: Date, end: Date): DaySegment[] {
  const segments: DaySegment[] = [];
  let currentStart = new Date(start);

  while (currentStart < end) {
    const nextMidnight = new Date(currentStart);
    nextMidnight.setHours(24, 0, 0, 0);
    const currentEnd = nextMidnight < end ? new Date(nextMidnight) : new Date(end);
    const dayType = getDayType(currentStart.toISOString());
    segments.push({ start: currentStart, end: currentEnd, dayType });
    currentStart = new Date(currentEnd);
  }

  return segments;
}

type SplitResult =
  | { ok: true; periods: CostPeriod[] }
  | { ok: false; error: RateCalculationError };

function splitDayAtRateBoundaries(
  dayStart: Date,
  dayEnd: Date,
  ratePeriods: RatePeriod[],
  vehicleType?: VehicleType
): SplitResult {
  const resultPeriods: CostPeriod[] = [];

  const dayStartMs = dayStart.getTime();
  const dayStartMinutes = dayStart.getHours() * 60 + dayStart.getMinutes();
  const isMidnightEnd = dayEnd.getHours() === 0 && dayEnd.getMinutes() === 0 && dayEnd.getTime() > dayStart.getTime();
  const dayEndMinutes = isMidnightEnd ? 1440 : dayEnd.getHours() * 60 + dayEnd.getMinutes();

  let pos = dayStartMinutes;

  while (pos < dayEndMinutes) {
    const rp = findRatePeriodForTime(pos, ratePeriods, vehicleType);

    if (rp === null) {
      return {
        ok: false,
        error: {
          code: "MISSING_RATE_PERIOD",
          message: `No matching rate period at time ${String(Math.floor(pos / 60)).padStart(2, "0")}:${String(pos % 60).padStart(2, "0")}`,
        },
      };
    }

    const rpEnd = parseEndTimeToMinutes(rp.end);
    const segmentEnd = Math.min(rpEnd, dayEndMinutes);
    const segmentDuration = segmentEnd - pos;

    if (segmentDuration > 0) {
      const cost = calculateBlockCost(segmentDuration, rp);
      const segStart = new Date(dayStartMs + (pos - dayStartMinutes) * 60000);
      const segEnd = new Date(dayStartMs + (segmentEnd - dayStartMinutes) * 60000);

      resultPeriods.push({
        startTime: segStart.toISOString(),
        endTime: segEnd.toISOString(),
        rate: getRateValue(rp),
        durationMinutes: segmentDuration,
        cost,
        label: getRateLabel(rp),
      });
    }

    pos = segmentEnd;
  }

  return { ok: true, periods: resultPeriods };
}

function buildZeroBreakdown(durationMinutes: number, appliedRules: string[], notes: string[], conditionalFree: boolean): CostBreakdown {
  return {
    totalCost: 0,
    currency: "SGD",
    durationMinutes,
    periods: [],
    appliedRules,
    notes,
    conditionalFree,
  };
}

function buildError(code: RateCalculationError["code"], message: string, carparkId?: string): RateCalculationError {
  return { code, message, ...(carparkId != null ? { carparkId } : {}) };
}

type ExcessResult =
  | { ok: true; costPeriods: CostPeriod[]; totalCost: number }
  | { ok: false; error: RateCalculationError };

function calculateExcessAfterEarlyBird(
  excessStart: Date,
  excessEnd: Date,
  rate: RateStructureUnion,
  vehicleType?: VehicleType,
  carparkId?: string
): ExcessResult {
  const afterEarlyBirdPeriods = getAfterEarlyBirdRatePeriods(rate);
  const daySegments = splitAtMidnights(excessStart, excessEnd);
  const costPeriods: CostPeriod[] = [];
  let totalCost = 0;

  for (const daySeg of daySegments) {
    let periodsToUse: RatePeriod[];

    if (afterEarlyBirdPeriods != null && afterEarlyBirdPeriods.length > 0) {
      periodsToUse = afterEarlyBirdPeriods;
    } else {
      periodsToUse = getRatePeriodsForDay(rate, daySeg.dayType);
    }

    if (periodsToUse.length === 0) {
      return { ok: false, error: buildError("MISSING_RATE_PERIOD", `No rate periods for excess after early bird on ${daySeg.dayType}`, carparkId) };
    }

    const result = splitDayAtRateBoundaries(daySeg.start, daySeg.end, periodsToUse, vehicleType);

    if (!result.ok) {
      return { ok: false, error: { ...result.error, ...(carparkId != null ? { carparkId } : {}) } };
    }

    costPeriods.push(...result.periods);
    totalCost += result.periods.reduce((sum, p) => sum + p.cost, 0);
  }

  return { ok: true, costPeriods, totalCost };
}

function validateRateStructure(rate: RateStructureUnion, carparkId?: string): RateCalculationError | null {
  if (rate.operatorType === "hdb" || rate.operatorType === "ura" || rate.operatorType === "mall") {
    if (rate.weekday.length === 0) {
      return buildError("UNPARSEABLE_RATE", `${rate.operatorType} rate has empty weekday periods`, carparkId);
    }
    if (rate.weekend.length === 0) {
      return buildError("UNPARSEABLE_RATE", `${rate.operatorType} rate has empty weekend periods`, carparkId);
    }
  }
  if (rate.operatorType === "office") {
    if (rate.weekday.length === 0) {
      return buildError("UNPARSEABLE_RATE", "office rate has empty weekday periods", carparkId);
    }
    if (rate.weekend != null && rate.weekend.length === 0) {
      return buildError("UNPARSEABLE_RATE", "office rate has empty weekend periods", carparkId);
    }
  }
  if (rate.operatorType === "private") {
    if (rate.perEntryFlatRate == null && (!rate.weekday || rate.weekday.length === 0) && (!rate.weekend || rate.weekend.length === 0)) {
      return buildError("UNPARSEABLE_RATE", "private rate has no perEntryFlatRate and no rate periods", carparkId);
    }
    if (rate.weekday != null && rate.weekday.length === 0) {
      return buildError("UNPARSEABLE_RATE", "private rate has empty weekday periods", carparkId);
    }
    if (rate.weekend != null && rate.weekend.length === 0) {
      return buildError("UNPARSEABLE_RATE", "private rate has empty weekend periods", carparkId);
    }
  }
  return null;
}

export function calculateParkingCost(
  input: RateCalculatorInput
): RateCalculatorOutput | RateCalculationError {
  const { rateCard, startTime, durationMinutes, vehicleType } = input;
  const rate = rateCard.rates;
  const carparkId = rateCard.carparkId;
  const appliedRules: string[] = [];
  const notes: string[] = [];
  let conditionalFree = false;

  const validationError = validateRateStructure(rate, carparkId);
  if (validationError) return validationError;

  if (durationMinutes < 0) {
    return buildError("INVALID_DURATION", "Duration cannot be negative", carparkId);
  }

  if (durationMinutes === 0) {
    return {
      breakdown: buildZeroBreakdown(0, appliedRules, notes, conditionalFree),
      warnings: [],
    };
  }

  const startDate = new Date(startTime);
  const freeParkingRules = getFreeParkingRules(rate);

  if (freeParkingRules) {
    if (freeParkingRules.sunday && startDate.getDay() === 0) {
      appliedRules.push("Sunday free parking");
      return {
        breakdown: buildZeroBreakdown(durationMinutes, appliedRules, notes, conditionalFree),
        warnings: [],
      };
    }
    if (freeParkingRules.publicHoliday && isPublicHoliday(startTime)) {
      appliedRules.push("Public holiday free parking");
      return {
        breakdown: buildZeroBreakdown(durationMinutes, appliedRules, notes, conditionalFree),
        warnings: [],
      };
    }
  }

  const gracePeriod = getGracePeriodMinutes(rate);
  let effectiveDuration = durationMinutes;

  if (gracePeriod != null && gracePeriod > 0) {
    if (effectiveDuration <= gracePeriod) {
      appliedRules.push("Grace period - free parking");
      return {
        breakdown: buildZeroBreakdown(durationMinutes, appliedRules, notes, conditionalFree),
        warnings: [],
      };
    }
    effectiveDuration -= gracePeriod;
    appliedRules.push(`${gracePeriod}-min grace period deducted`);
  }

  let freeMinutes = 0;
  if (freeParkingRules) {
    if (freeParkingRules.firstHour) freeMinutes = 60;
    else if (freeParkingRules.first30Min) freeMinutes = 30;
  }

  if (freeMinutes > 0) {
    effectiveDuration = Math.max(0, effectiveDuration - freeMinutes);
    appliedRules.push(`First ${freeMinutes} minutes free`);
  }

  if (effectiveDuration <= 0) {
    return {
      breakdown: buildZeroBreakdown(durationMinutes, appliedRules, notes, conditionalFree),
      warnings: [],
    };
  }

  const effectiveStartMs = startDate.getTime() + (gracePeriod ?? 0) * 60000 + freeMinutes * 60000;
  const effectiveStart = new Date(effectiveStartMs);
  const effectiveEnd = new Date(effectiveStartMs + effectiveDuration * 60000);

  if (rate.operatorType === "private" && rate.perEntryFlatRate != null && !rate.weekday && !rate.weekend) {
    const perEntryCost = rate.perEntryFlatRate;
    const cappedCost = rate.dailyCap != null ? Math.min(perEntryCost, rate.dailyCap) : perEntryCost;
    appliedRules.push("Per-entry flat rate applied");
    if (rate.dailyCap != null && perEntryCost > rate.dailyCap) {
      appliedRules.push(`Daily cap of $${rate.dailyCap} applied`);
    }

    return {
      breakdown: {
        totalCost: cappedCost,
        currency: "SGD",
        durationMinutes,
        periods: [{
          startTime: startTime,
          endTime: new Date(startDate.getTime() + durationMinutes * 60000).toISOString(),
          rate: perEntryCost,
          durationMinutes,
          cost: cappedCost,
          label: "Per-entry flat rate",
        }],
        appliedRules,
        notes,
        conditionalFree,
      },
      warnings: [],
    };
  }

  const earlyBird = getEarlyBirdRule(rate);
  let costPeriods: CostPeriod[] = [];
  let totalCost = 0;
  let usedEarlyBird = false;

  if (earlyBird) {
    const entryMinutes = startDate.getHours() * 60 + startDate.getMinutes();
    const enterBeforeMinutes = parseTimeToMinutes(earlyBird.enterBefore);

    if (entryMinutes < enterBeforeMinutes) {
      const untilMinutes = parseEndTimeToMinutes(earlyBird.until);
      const effectiveStartDayMinutes = effectiveStart.getHours() * 60 + effectiveStart.getMinutes();
      const effectiveStartDate = effectiveStart.getDate();
      const startDateDay = startDate.getDate();

      let ebDuration: number;

      if (effectiveStartDate === startDateDay && effectiveStartDayMinutes < untilMinutes) {
        ebDuration = Math.min(untilMinutes - effectiveStartDayMinutes, effectiveDuration);
        usedEarlyBird = true;
      } else if (effectiveStartDate !== startDateDay) {
        ebDuration = 0;
      } else {
        ebDuration = 0;
      }

      if (usedEarlyBird) {
        appliedRules.push(`Early bird: enter before ${earlyBird.enterBefore}, flat rate $${earlyBird.flatRate} until ${earlyBird.until}`);

        if (ebDuration > 0) {
          costPeriods.push({
            startTime: effectiveStart.toISOString(),
            endTime: new Date(effectiveStartMs + ebDuration * 60000).toISOString(),
            rate: earlyBird.flatRate,
            durationMinutes: ebDuration,
            cost: earlyBird.flatRate,
            label: "Early bird flat rate",
          });
        }

        totalCost += earlyBird.flatRate;

        const remainingDuration = effectiveDuration - ebDuration;

        if (remainingDuration > 0) {
          const excessStart = new Date(effectiveStartMs + ebDuration * 60000);
          const excessResult = calculateExcessAfterEarlyBird(excessStart, effectiveEnd, rate, vehicleType, carparkId);

          if (!excessResult.ok) {
            return excessResult.error;
          }

          costPeriods.push(...excessResult.costPeriods);
          totalCost += excessResult.totalCost;
        }
      }
    }
  }

  if (!usedEarlyBird) {
    const daySegments = splitAtMidnights(effectiveStart, effectiveEnd);

    for (const daySeg of daySegments) {
      const ratePeriods = getRatePeriodsForDay(rate, daySeg.dayType);
      if (ratePeriods.length === 0) {
        return buildError("MISSING_RATE_PERIOD", `No rate periods for ${daySeg.dayType}`, carparkId);
      }

      const result = splitDayAtRateBoundaries(daySeg.start, daySeg.end, ratePeriods, vehicleType);

      if (!result.ok) {
        return { ...result.error, ...(carparkId != null ? { carparkId } : {}) };
      }

      costPeriods.push(...result.periods);
      totalCost += result.periods.reduce((sum, p) => sum + p.cost, 0);
    }
  }

  if (rate.operatorType === "private" && rate.perEntryFlatRate != null && totalCost < rate.perEntryFlatRate) {
    totalCost = rate.perEntryFlatRate;
    appliedRules.push(`Per-entry minimum of $${rate.perEntryFlatRate} applied`);
  }

  const dailyCap = getDailyCap(rate);
  if (dailyCap != null && totalCost > dailyCap) {
    totalCost = dailyCap;
    appliedRules.push(`Daily cap of $${dailyCap} applied`);
  }

  totalCost = Math.max(0, totalCost);

  const spendRebate = getSpendRebate(rate);
  if (spendRebate != null) {
    conditionalFree = true;
    notes.push(`Free with $${spendRebate.minSpend} minimum spend`);
  }

  const breakdown: CostBreakdown = {
    totalCost,
    currency: "SGD",
    durationMinutes,
    periods: costPeriods,
    appliedRules,
    notes,
    conditionalFree,
  };

  return { breakdown, warnings: [] };
}
