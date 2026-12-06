import { describe, expect, it } from "vitest";
import { activeTags, normalizeTag } from "./tags";

describe("tag management", () => {
  it("creates a normalized tag from a typed name", () => {
    expect(normalizeTag(" #Sermon Notes ")).toBe("sermon notes");
  });
  it("does not bring a deleted or retired tag back from stale selections", () => {
    expect(activeTags(["sermon", "retired"], ["retired"], ["retired"])).toEqual(["sermon"]);
  });
  it("keeps tags from both notes and studies without duplicates", () => {
    expect(activeTags(["sermon", "1 kings"], ["#Sermon"])).toEqual(["1 kings", "sermon"]);
  });
});