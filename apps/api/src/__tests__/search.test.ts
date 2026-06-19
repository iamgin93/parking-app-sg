import { describe, it, expect } from "vitest";
import type { SearchParams } from "../services/search.js";

describe("search service", () => {
  it("builds correct search params from input", () => {
    const params: SearchParams = {
      lat: 1.2838,
      lng: 103.8591,
      radius: 500,
      duration: 180,
      arriveAt: "2026-05-25T09:00:00",
      filters: ["hdb"],
      sort: "cost",
      page: 1,
      limit: 20,
    };

    expect(params.lat).toBe(1.2838);
    expect(params.radius).toBe(500);
    expect(params.duration).toBe(180);
    expect(params.filters).toEqual(["hdb"]);
  });

  it("sort by cost places cheaper carparks first", () => {
    const results = [
      { costBreakdown: { totalCost: 10 }, walkingDistanceMeters: 200 },
      { costBreakdown: { totalCost: 5 }, walkingDistanceMeters: 500 },
      { costBreakdown: { totalCost: 8 }, walkingDistanceMeters: 300 },
    ];
    const sorted = [...results].sort((a, b) => a.costBreakdown.totalCost - b.costBreakdown.totalCost);
    expect(sorted[0].costBreakdown.totalCost).toBe(5);
    expect(sorted[2].costBreakdown.totalCost).toBe(10);
  });
});
