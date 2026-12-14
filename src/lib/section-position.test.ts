import { describe, expect, it } from "vitest";
import { sectionAtReadingEdge } from "./section-position";

const sections = [
  { id: "read", bottom: 60 },
  { id: "pray", bottom: 380 },
  { id: "todo", bottom: 620 },
  { id: "workspace", bottom: 1600 },
];

describe("Workspace section reading edge", () => {
  it("switches to Pray while its box is below the menu, not after it disappears", () => {
    expect(sectionAtReadingEdge(sections, 72)).toBe("pray");
  });
  it("switches to To-do when Pray has passed the reading edge", () => {
    expect(sectionAtReadingEdge(sections, 380)).toBe("todo");
  });
  it("switches to Workspace when To-do has passed the reading edge", () => {
    expect(sectionAtReadingEdge(sections, 620)).toBe("workspace");
  });
  it("returns to the earlier section when scrolling upward", () => {
    expect(sectionAtReadingEdge(sections, 40)).toBe("read");
  });
  it("keeps the final section active at the bottom of the page", () => {
    expect(sectionAtReadingEdge(sections, 1800)).toBe("workspace");
  });
  it("uses the first section before reaching the section cards", () => {
    expect(sectionAtReadingEdge(sections, -100)).toBe("read");
  });
});