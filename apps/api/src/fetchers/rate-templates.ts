import type { HdbRate, UraRate, MallRate, OfficeRate, PrivateRate } from "@parksmart/shared";

export const HDB_RATE_TEMPLATES: Record<string, HdbRate> = {
  area1: {
    operatorType: "hdb",
    weekday: [
      { start: "00:00", end: "07:00", per30Min: 0.60 },
      { start: "07:00", end: "17:00", per30Min: 1.20 },
      { start: "17:00", end: "00:00", per30Min: 0.60 },
    ],
    weekend: [
      { start: "00:00", end: "00:00", per30Min: 0.60 },
    ],
    freeParking: { sunday: true, publicHoliday: true },
  },
  area2: {
    operatorType: "hdb",
    weekday: [
      { start: "00:00", end: "07:00", per30Min: 0.50 },
      { start: "07:00", end: "17:00", per30Min: 1.00 },
      { start: "17:00", end: "00:00", per30Min: 0.50 },
    ],
    weekend: [
      { start: "00:00", end: "00:00", per30Min: 0.50 },
    ],
    freeParking: { sunday: true, publicHoliday: true },
  },
  area3: {
    operatorType: "hdb",
    weekday: [
      { start: "00:00", end: "07:00", per30Min: 0.60 },
      { start: "07:00", end: "10:30", per30Min: 0.60 },
      { start: "10:30", end: "14:30", per30Min: 0.90 },
      { start: "14:30", end: "00:00", per30Min: 0.60 },
    ],
    weekend: [
      { start: "00:00", end: "00:00", per30Min: 0.60 },
    ],
    freeParking: { sunday: true, publicHoliday: true },
  },
};

export const URA_RATE_TEMPLATES: Record<string, UraRate> = {
  area1: {
    operatorType: "ura",
    weekday: [
      { start: "00:00", end: "07:00", per30Min: 1.00 },
      { start: "07:00", end: "17:00", per30Min: 2.00 },
      { start: "17:00", end: "00:00", per30Min: 1.00 },
    ],
    weekend: [
      { start: "00:00", end: "00:00", per30Min: 1.00 },
    ],
    freeParking: { sunday: true },
  },
  area2: {
    operatorType: "ura",
    weekday: [
      { start: "00:00", end: "07:00", per30Min: 0.75 },
      { start: "07:00", end: "17:00", per30Min: 1.50 },
      { start: "17:00", end: "00:00", per30Min: 0.75 },
    ],
    weekend: [
      { start: "00:00", end: "00:00", per30Min: 0.75 },
    ],
    freeParking: { sunday: true },
  },
};

export const COMMERCIAL_RATE_TEMPLATES: Record<string, MallRate | OfficeRate | PrivateRate> = {
  capitaLandMall: {
    operatorType: "mall",
    weekday: [
      { start: "00:00", end: "07:00", perHour: 2.00 },
      { start: "07:00", end: "17:00", perHour: 4.00 },
      { start: "17:00", end: "00:00", perHour: 2.00 },
    ],
    weekend: [
      { start: "00:00", end: "00:00", perHour: 3.00 },
    ],
    earlyBird: { enterBefore: "09:00", flatRate: 10.00, until: "17:00" },
    dailyCap: 20,
    gracePeriodMinutes: 15,
  },
  basicMall: {
    operatorType: "mall",
    weekday: [
      { start: "00:00", end: "00:00", perHour: 3.00 },
    ],
    weekend: [
      { start: "00:00", end: "00:00", perHour: 2.50 },
    ],
    dailyCap: 15,
    gracePeriodMinutes: 15,
  },
  cbdOffice: {
    operatorType: "office",
    weekday: [
      { start: "00:00", end: "07:00", per30Min: 2.00 },
      { start: "07:00", end: "18:00", per30Min: 4.00 },
      { start: "18:00", end: "00:00", per30Min: 2.00 },
    ],
    weekend: [
      { start: "00:00", end: "00:00", perHour: 3.00 },
    ],
    earlyBird: { enterBefore: "08:30", flatRate: 8.00, until: "17:30" },
    gracePeriodMinutes: 10,
  },
  hotelPrivate: {
    operatorType: "private",
    perEntryFlatRate: 8.00,
    dailyCap: 24,
  },
  luxuryMall: {
    operatorType: "mall",
    weekday: [
      { start: "00:00", end: "07:00", perHour: 3.00 },
      { start: "07:00", end: "17:00", perHour: 6.00 },
      { start: "17:00", end: "00:00", perHour: 3.00 },
    ],
    weekend: [
      { start: "00:00", end: "00:00", perHour: 4.00 },
    ],
    earlyBird: { enterBefore: "08:00", flatRate: 12.00, until: "18:00" },
    dailyCap: 28,
    gracePeriodMinutes: 10,
  },
};

export const HDB_ZONE_MAP: Record<string, string> = {
  "Area1": "area1",
  "Area2": "area2",
  "Area3": "area3",
  "A1": "area1",
  "A2": "area2",
  "A3": "area3",
};

export const URA_AREA_MAP: Record<string, string> = {
  "CBD Area 1": "area1",
  "CBD Area 2": "area2",
  "Area 1": "area1",
  "Area 2": "area2",
};
