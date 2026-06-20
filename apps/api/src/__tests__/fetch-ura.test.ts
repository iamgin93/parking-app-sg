import { describe, it, expect } from "vitest";
import { parseUraApiResponse } from "../fetchers/fetch-ura.js";

const MOCK_URA_RESPONSE = {
  Result: [
    {
      carparkNo: "UC1",
      carparkName: "URA Carpark CBD Area 1",
      address: "1 SHENTON WAY",
      lat: "1.2845",
      lng: "103.8570",
      weekdayRates: "$2.00 per 30 min (7:00am - 5:00pm)\n$1.00 per 30 min (5:00pm - 7:00am)",
      weekendRates: "$1.00 per 30 min",
      freeParking: "Sunday",
      vehicleType: "Car",
    },
    {
      carparkNo: "UC2",
      carparkName: "URA Carpark Anson Road",
      address: "70 ANSON ROAD",
      lat: "1.2820",
      lng: "103.8540",
      weekdayRates: "$1.50 per 30 min (7:00am - 5:00pm)",
      weekendRates: "$0.75 per 30 min",
      freeParking: "Sunday",
      vehicleType: "Car",
    },
  ],
};

describe("parseUraApiResponse", () => {
  it("parses URA API response into SeedCarparkEntry array", () => {
    const result = parseUraApiResponse(MOCK_URA_RESPONSE);
    expect(result.length).toBeGreaterThan(0);
  });

  it("sets operator type to ura", () => {
    const result = parseUraApiResponse(MOCK_URA_RESPONSE);
    for (const entry of result) {
      expect(entry.operatorType).toBe("ura");
    }
  });

  it("sets externalId from carparkNo", () => {
    const result = parseUraApiResponse(MOCK_URA_RESPONSE);
    expect(result.some(e => e.externalId === "URA-UC1")).toBe(true);
  });

  it("filters to CBD area only", () => {
    const result = parseUraApiResponse(MOCK_URA_RESPONSE);
    for (const entry of result) {
      expect(entry.lat).toBeGreaterThanOrEqual(1.27);
      expect(entry.lat).toBeLessThanOrEqual(1.29);
    }
  });

  it("assigns URA rate template", () => {
    const result = parseUraApiResponse(MOCK_URA_RESPONSE);
    for (const entry of result) {
      expect(entry.rates.operatorType).toBe("ura");
    }
  });

  it("sets confidence to 0.9 for URA API data", () => {
    const result = parseUraApiResponse(MOCK_URA_RESPONSE);
    for (const entry of result) {
      expect(entry.confidence).toBe(0.9);
    }
  });
});
