import { describe, it, expect } from "vitest";
import { isPublicHoliday } from "../holidays.js";

describe("isPublicHoliday", () => {
  it("returns true for a known 2025 holiday (New Year's Day)", () => {
    expect(isPublicHoliday("2025-01-01")).toBe(true);
  });

  it("returns true for a known 2026 holiday (Hari Raya Puasa)", () => {
    expect(isPublicHoliday("2026-03-21")).toBe(true);
  });

  it("returns true for another 2025 holiday (National Day)", () => {
    expect(isPublicHoliday("2025-08-09")).toBe(true);
  });

  it("returns false for a regular weekday", () => {
    expect(isPublicHoliday("2025-01-02")).toBe(false);
  });

  it("returns false for a regular weekend day", () => {
    expect(isPublicHoliday("2025-01-04")).toBe(false);
  });

  it("returns true when given ISO datetime string for a holiday", () => {
    expect(isPublicHoliday("2025-01-01T09:00:00+08:00")).toBe(true);
  });

  it("returns false when given ISO datetime string for a non-holiday", () => {
    expect(isPublicHoliday("2025-01-02T09:00:00+08:00")).toBe(false);
  });

  it("returns false for a non-holiday weekend (Saturday)", () => {
    expect(isPublicHoliday("2025-01-11")).toBe(false);
  });
});
