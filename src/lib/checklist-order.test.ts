import { describe, expect, it } from "vitest";
import { orderedChecklist } from "./checklist-order";

describe("Workspace task order", () => {
  const items = [
    { id: "a", done: true },
    { id: "b", done: false },
    { id: "c", done: false, recurring_id: "weekly" },
    { id: "d", done: true },
  ];
  it("puts completed tasks at the bottom of the same list, preserving order and source indexes", () => {
    expect(orderedChecklist(items).map(({ item, index }) => [item.id, index])).toEqual([["b", 1], ["c", 2], ["a", 0], ["d", 3]]);
    expect(items.map((item) => item.id)).toEqual(["a", "b", "c", "d"]);
  });
  it("moves a newly checked task below unfinished tasks", () => {
    expect(orderedChecklist(items.map((item) => item.id === "b" ? { ...item, done: true } : item)).map(({ item }) => item.id)).toEqual(["c", "a", "b", "d"]);
  });
  it("returns an unchecked task to the unfinished portion and honors status", () => {
    expect(orderedChecklist([{ id: "a", done: true, status: "in_progress" }, { id: "b", done: false, status: "done" }, { id: "c", done: false }]).map(({ item }) => item.id)).toEqual(["a", "c", "b"]);
  });
});