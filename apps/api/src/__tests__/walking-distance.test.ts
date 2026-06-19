import { describe, it, expect } from "vitest";
import { calculateWalkingDistance, estimateWalkingTime } from "../services/walking-distance.js";

describe("walking-distance", () => {
  it("calculates walking distance between two points", () => {
    const dist = calculateWalkingDistance(
      { lat: 1.2838, lng: 103.8591 },
      { lat: 1.2850, lng: 103.8600 }
    );
    expect(dist).toBeGreaterThan(0);
    expect(dist).toBeLessThan(300);
  });

  it("returns 0 for same location", () => {
    const dist = calculateWalkingDistance(
      { lat: 1.2838, lng: 103.8591 },
      { lat: 1.2838, lng: 103.8591 }
    );
    expect(dist).toBe(0);
  });

  it("applies 1.4 multiplier for walking path approximation", () => {
    const dist = calculateWalkingDistance(
      { lat: 1.2838, lng: 103.8591 },
      { lat: 1.2838, lng: 103.8592 }
    );
    expect(dist).toBeGreaterThan(10);
    expect(dist).toBeLessThan(20);
  });

  it("estimates walking time at 80m/min pace", () => {
    const time = estimateWalkingTime(400);
    expect(time).toBe(5);
  });

  it("estimates walking time rounding up", () => {
    const time = estimateWalkingTime(100);
    expect(time).toBe(2);
  });

  it("returns 0 walking time for 0 distance", () => {
    const time = estimateWalkingTime(0);
    expect(time).toBe(0);
  });
});
