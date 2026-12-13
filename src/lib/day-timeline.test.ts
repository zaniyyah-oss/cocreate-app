import { describe, expect, it } from "vitest";
import { planTimeline } from "./day-timeline";

describe("planTimeline", () => {
  it("folds 12 AM – 6 AM on an empty day and opens at 7 AM on another day", () => {
    expect(planTimeline({ starts: [], nowMin: null, collapse: true })).toEqual({ collapsedHours: 6, scrollHour: 7 });
  });
  it("opens at the current hour when viewing today", () => {
    expect(planTimeline({ starts: [15 * 60], nowMin: 13 * 60 + 25, collapse: true })).toEqual({ collapsedHours: 6, scrollHour: 13 });
  });
  it("opens at the first event when it is earlier, and folds only up to it", () => {
    expect(planTimeline({ starts: [4 * 60 + 30, 9 * 60], nowMin: null, collapse: true })).toEqual({ collapsedHours: 4, scrollHour: 4 });
  });
  it("never folds the current hour away", () => {
    expect(planTimeline({ starts: [], nowMin: 3 * 60, collapse: true }).collapsedHours).toBe(3);
  });
  it("folds nothing when an event starts at midnight or when expanded", () => {
    expect(planTimeline({ starts: [10], nowMin: null, collapse: true }).collapsedHours).toBe(0);
    expect(planTimeline({ starts: [], nowMin: null, collapse: false }).collapsedHours).toBe(0);
  });
});
