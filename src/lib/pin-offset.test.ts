import { describe, expect, it } from "vitest";
import { pinOffset } from "./pin-offset";

describe("pinOffset", () => {
  it("uses the safe-area inset when the page is drawn under the status bar", () => {
    expect(pinOffset(59, 852, 852)).toBe(59);
  });
  it("adds nothing when the page already starts below the status bar", () => {
    expect(pinOffset(59, 852, 793)).toBe(0);
    expect(pinOffset(47, 844, 664)).toBe(0);
  });
  it("adds nothing when there is no inset", () => {
    expect(pinOffset(0, 844, 844)).toBe(0);
  });
});
