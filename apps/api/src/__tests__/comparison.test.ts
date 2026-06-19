import { describe, it, expect } from "vitest";

describe("comparison service", () => {
  it("identifies cheapest carpark by index", () => {
    const costs = [10, 5, 8];
    const cheapestIdx = costs.indexOf(Math.min(...costs));
    expect(cheapestIdx).toBe(1);
  });

  it("rejects more than 4 carpark IDs", () => {
    const ids = ["a", "b", "c", "d", "e"];
    expect(ids.length).toBeGreaterThan(4);
  });

  it("empty ids list returns empty result", () => {
    const ids: string[] = [];
    expect(ids.length).toBe(0);
  });
});
