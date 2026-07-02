import type { RateStructureUnion } from "@parksmart/shared";

export interface AnomalyResult {
  flagged: boolean;
  reason?: string;
  changePct?: number;
}

function extractKeyRates(rate: RateStructureUnion): number[] {
  const values: number[] = [];

  switch (rate.operatorType) {
    case "hdb":
    case "ura":
      for (const rp of rate.weekday) {
        if (rp.per30Min != null) values.push(rp.per30Min);
        if (rp.perHour != null) values.push(rp.perHour);
      }
      for (const rp of rate.weekend) {
        if (rp.per30Min != null) values.push(rp.per30Min);
        if (rp.perHour != null) values.push(rp.perHour);
      }
      break;
    case "mall":
      for (const rp of rate.weekday) {
        if (rp.per30Min != null) values.push(rp.per30Min);
        if (rp.perHour != null) values.push(rp.perHour);
      }
      for (const rp of rate.weekend) {
        if (rp.per30Min != null) values.push(rp.per30Min);
        if (rp.perHour != null) values.push(rp.perHour);
      }
      if (rate.dailyCap != null) values.push(rate.dailyCap);
      if (rate.earlyBird?.flatRate != null) values.push(rate.earlyBird.flatRate);
      break;
    case "office":
      for (const rp of rate.weekday) {
        if (rp.per30Min != null) values.push(rp.per30Min);
        if (rp.perHour != null) values.push(rp.perHour);
      }
      if (rate.weekend) {
        for (const rp of rate.weekend) {
          if (rp.per30Min != null) values.push(rp.per30Min);
          if (rp.perHour != null) values.push(rp.perHour);
        }
      }
      if (rate.earlyBird?.flatRate != null) values.push(rate.earlyBird.flatRate);
      break;
    case "private":
      if (rate.perEntryFlatRate != null) values.push(rate.perEntryFlatRate);
      if (rate.dailyCap != null) values.push(rate.dailyCap);
      if (rate.weekday) {
        for (const rp of rate.weekday) {
          if (rp.per30Min != null) values.push(rp.per30Min);
          if (rp.perHour != null) values.push(rp.perHour);
        }
      }
      if (rate.weekend) {
        for (const rp of rate.weekend) {
          if (rp.per30Min != null) values.push(rp.per30Min);
          if (rp.perHour != null) values.push(rp.perHour);
        }
      }
      break;
  }

  return values;
}

function pctChange(oldVal: number, newVal: number): number {
  if (oldVal === 0) return newVal === 0 ? 0 : Infinity;
  return ((newVal - oldVal) / oldVal) * 100;
}

export function detectRateAnomaly(
  oldRates: RateStructureUnion | null,
  newRates: RateStructureUnion
): AnomalyResult {
  if (oldRates === null) {
    return { flagged: false };
  }

  if (oldRates.operatorType !== newRates.operatorType) {
    return {
      flagged: true,
      reason: `operatorType changed from ${oldRates.operatorType} to ${newRates.operatorType}`,
    };
  }

  const oldKeyRates = extractKeyRates(oldRates);
  const newKeyRates = extractKeyRates(newRates);

  for (let i = 0; i < Math.min(oldKeyRates.length, newKeyRates.length); i++) {
    const change = pctChange(oldKeyRates[i], newKeyRates[i]);
    if (Math.abs(change) > 50) {
      return {
        flagged: true,
        reason: `Rate change exceeds 50% threshold: ${oldKeyRates[i]} → ${newKeyRates[i]} (${change.toFixed(1)}% change)`,
        changePct: change,
      };
    }
  }

  return { flagged: false };
}
