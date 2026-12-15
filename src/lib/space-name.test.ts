import { describe, expect, it } from "vitest";
import { cleanSpaceText, spaceTagline, spaceTitle } from "./space-name";

describe("sidebar space card", () => {
  it("uses only the first name", () => {
    expect(spaceTitle("Zaniyyah Blue", null)).toBe("Zaniyyah’s planner");
  });
  it("uses the name the person chose for their space", () => {
    expect(spaceTitle("Zaniyyah Blue", "den")).toBe("Zaniyyah’s den");
    expect(spaceTitle(null, "workspace")).toBe("Your workspace");
  });
  it("falls back to the defaults when left empty", () => {
    expect(spaceTitle("Zaniyyah", "  ")).toBe("Zaniyyah’s planner");
    expect(spaceTagline("")).toBe("Your space to reflect and create");
    expect(spaceTagline("Write it down")).toBe("Write it down");
    expect(cleanSpaceText("   ", 24)).toBeNull();
  });
  it("keeps saved text within its limit", () => {
    expect(cleanSpaceText("a".repeat(40), 24)).toHaveLength(24);
  });
});
