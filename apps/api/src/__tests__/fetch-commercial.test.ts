import { describe, it, expect } from "vitest";
import { parseCommercialHtml } from "../fetchers/fetch-commercial.js";
import { validateRateCard } from "../fetchers/normalize.js";

const MOCK_MALL_HTML = `
<html>
<body>
<table>
<thead><tr><th>Carpark</th><th>Address</th><th>Weekday Rates</th><th>Weekend Rates</th><th>Type</th></tr></thead>
<tbody>
<tr><td>Marina Square</td><td>6 Raffles Boulevard</td><td>$4.00 per hr</td><td>$3.00 per hr</td><td>Mall</td></tr>
<tr><td>Suntec City</td><td>3 Temasek Boulevard</td><td>$6.00 per hr (7am-5pm), $3.00 per hr (5pm-7am)</td><td>$4.00 per hr</td><td>Mall</td></tr>
</tbody>
</table>
<table>
<thead><tr><th>Carpark</th><th>Address</th><th>Weekday Rates</th><th>Type</th></tr></thead>
<tbody>
<tr><td>One Raffles Place</td><td>1 Raffles Place</td><td>$4.00 per 30 min</td><td>Office</td></tr>
</tbody>
</table>
</body>
</html>
`;

describe("parseCommercialHtml", () => {
  it("parses HTML tables into SeedCarparkEntry array", () => {
    const result = parseCommercialHtml(MOCK_MALL_HTML);
    expect(result.length).toBeGreaterThan(0);
  });

  it("identifies mall type entries", () => {
    const result = parseCommercialHtml(MOCK_MALL_HTML);
    const malls = result.filter(e => e.operatorType === "mall");
    expect(malls.length).toBeGreaterThan(0);
  });

  it("identifies office type entries", () => {
    const result = parseCommercialHtml(MOCK_MALL_HTML);
    const offices = result.filter(e => e.operatorType === "office");
    expect(offices.length).toBeGreaterThan(0);
  });

  it("sets externalId with commercial prefix", () => {
    const result = parseCommercialHtml(MOCK_MALL_HTML);
    for (const entry of result) {
      expect(entry.externalId).toMatch(/^COMM-/);
    }
  });

  it("assigns rate template based on type and rate pattern", () => {
    const result = parseCommercialHtml(MOCK_MALL_HTML);
    for (const entry of result) {
      const validation = validateRateCard(entry.rates);
      expect(validation.valid).toBe(true);
    }
  });

  it("sets confidence to 0.7 for scraped data", () => {
    const result = parseCommercialHtml(MOCK_MALL_HTML);
    for (const entry of result) {
      expect(entry.confidence).toBe(0.7);
    }
  });
});
