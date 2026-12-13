import { describe, expect, it } from "vitest";
import { BAR_START, nextBarState, type BarState } from "./hide-on-scroll";

const run = (ys: number[], from: BarState = BAR_START) => ys.reduce(nextBarState, from);

describe("focus bar hide on scroll", () => {
  it("stays visible for a scroll down of 12px or less", () => {
    expect(run([4, 8, 12]).hidden).toBe(false);
  });
  it("hides after scrolling down more than 12px", () => {
    expect(run([6, 13]).hidden).toBe(true);
  });
  it("any upward scroll brings it back", () => {
    expect(run([200, 400, 399]).hidden).toBe(false);
  });
  it("needs another 12px down after reappearing", () => {
    const shown = run([200, 400, 390]);
    expect(nextBarState(shown, 400).hidden).toBe(false);
    expect(nextBarState(shown, 403).hidden).toBe(true);
  });
  it("is always visible at the very top", () => {
    expect(run([300, 0]).hidden).toBe(false);
    expect(run([300, -20]).hidden).toBe(false);
  });
});
