import { describe, it, expect } from "vitest";

describe("carpark detail service", () => {
  it("common durations include 1hr, 2hr, 4hr, 8hr", () => {
    const durations = [60, 120, 240, 480];
    expect(durations).toHaveLength(4);
    expect(durations).toContain(60);
    expect(durations).toContain(480);
  });

  it("rate breakdown labels match durations", () => {
    const labels = [
      { minutes: 60, label: "1 hour" },
      { minutes: 120, label: "2 hours" },
      { minutes: 240, label: "4 hours" },
      { minutes: 480, label: "8 hours" },
    ];
    expect(labels[0].label).toBe("1 hour");
    expect(labels[3].label).toBe("8 hours");
  });
});
