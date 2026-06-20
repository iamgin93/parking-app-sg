import { describe, it, expect } from "vitest";
import { validateSeedEntries } from "../db/seed.js";
import type { SeedCarparkEntry } from "../fetchers/types.js";
import { HDB_RATE_TEMPLATES } from "../fetchers/rate-templates.js";

const VALID_ENTRY: SeedCarparkEntry = {
  externalId: "HDB-TEST1",
  name: "Test Carpark",
  operator: "HDB",
  operatorType: "hdb",
  address: "1 Test Road",
  postalCode: null,
  lat: 1.2838,
  lng: 103.8591,
  totalLots: 100,
  sheltered: true,
  hasEvCharger: false,
  hasMotorcycle: true,
  hasDisabled: false,
  hasBicycle: false,
  paymentMethods: ["cashcard"],
  confidence: 0.9,
  source: "data.gov.sg",
  lastVerified: "2026-06-20",
  rates: HDB_RATE_TEMPLATES.area1,
  initialOccupancyPct: 0.3,
};

describe("validateSeedEntries", () => {
  it("accepts valid entries", () => {
    const result = validateSeedEntries([VALID_ENTRY]);
    expect(result.valid).length(1);
    expect(result.invalid).length(0);
    expect(result.total).toBe(1);
  });

  it("rejects entries outside CBD bounding box", () => {
    const outsideEntry = { ...VALID_ENTRY, lat: 1.35, lng: 103.95 };
    const result = validateSeedEntries([outsideEntry]);
    expect(result.invalid.length).toBe(1);
    expect(result.invalid[0].reason).toContain("CBD");
  });

  it("rejects entries with confidence below 0.7", () => {
    const lowConfEntry = { ...VALID_ENTRY, confidence: 0.5 };
    const result = validateSeedEntries([lowConfEntry]);
    expect(result.invalid.length).toBe(1);
    expect(result.invalid[0].reason).toContain("confidence");
  });

  it("rejects entries with lastVerified older than 30 days", () => {
    const staleEntry = { ...VALID_ENTRY, lastVerified: "2026-01-01" };
    const result = validateSeedEntries([staleEntry]);
    expect(result.invalid.length).toBe(1);
    expect(result.invalid[0].reason).toContain("verified");
  });

  it("rejects duplicate externalIds", () => {
    const result = validateSeedEntries([VALID_ENTRY, { ...VALID_ENTRY }]);
    expect(result.invalid.length).toBe(1);
    expect(result.invalid[0].reason).toContain("duplicate");
  });

  it("separates valid and invalid entries", () => {
    const outsideEntry = { ...VALID_ENTRY, lat: 1.35, lng: 103.95 };
    const result = validateSeedEntries([VALID_ENTRY, outsideEntry]);
    expect(result.valid.length).toBe(1);
    expect(result.invalid.length).toBe(1);
    expect(result.total).toBe(2);
  });
});
