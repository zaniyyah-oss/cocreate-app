import { describe, expect, it } from "vitest";
import { dayHasContent } from "./study-delete";
import { ADD_ANOTHER, PRAY_EXAMPLES, TODO_EXAMPLES, ghostText, normalizePrayers, prayerNotesHtml, receiveMovedPrayer, setPrayerCovered, splitPrayers } from "./prayer-list";

describe("prayer description formatting", () => {
  it("preserves older plain-text descriptions including literal symbols and line breaks", () => {
    expect(prayerNotesHtml("Mom & Dad\nPrayer <request> today")).toBe("Mom &amp; Dad\nPrayer &lt;request&gt; today");
  });
  it("keeps bold, underline and lists intact when a prayer is loaded or moved", () => {
    const notes = "<p><strong>Family</strong> <u>today</u></p><ul><li>Mom</li></ul>";
    expect(prayerNotesHtml(notes)).toBe(notes);
    const prayer = normalizePrayers([{ id: "rich", text: "Family", done: false, notes }])[0]!;
    expect(receiveMovedPrayer([], prayer)[0]?.notes).toBe(notes);
  });
});

describe("ghost row text", () => {
  it("shows one example per day and rotates through the set", () => {
    const days = ["2026-12-13", "2026-12-14", "2026-12-15", "2026-12-16"];
    const seen = days.map((d) => ghostText("pray", d, 0));
    expect(ghostText("pray", "2026-12-13", 0)).toBe(seen[0]);
    expect(new Set(seen)).toEqual(new Set(PRAY_EXAMPLES));
    expect(ghostText("pray", "2026-12-17", 0)).toBe(seen[0]);
    expect(TODO_EXAMPLES).toContain(ghostText("todo", "2026-12-13", 0));
  });
  it('becomes "Add another…" once the list has an item', () => {
    expect(ghostText("pray", "2026-12-13", 1)).toBe(ADD_ANOTHER);
    expect(ghostText("todo", "2026-12-13", 3)).toBe("Add another…");
  });
});

describe("prayer order", () => {
  const items = [
    { id: "a", text: "A", done: false },
    { id: "b", text: "B", done: true },
    { id: "c", text: "C", done: false },
    { id: "d", text: "D", done: true },
  ];
  it("keeps open prayers on top in their order and covered ones below", () => {
    const { open, covered } = splitPrayers(items);
    expect(open.map((i) => i.id)).toEqual(["a", "c"]);
    expect(covered.map((i) => i.id)).toEqual(["b", "d"]);
  });
  it("unchecking a covered prayer moves it back into the open list", () => {
    const next = items.map((i) => (i.id === "b" ? { ...i, done: false } : i));
    const { open, covered } = splitPrayers(next);
    expect(open.map((i) => i.id)).toEqual(["a", "b", "c"]);
    expect(covered.map((i) => i.id)).toEqual(["d"]);
  });
  it("reads stored prayers with their notes", () => {
    expect(normalizePrayers(null)).toEqual([]);
    expect(normalizePrayers([{ id: "x", text: "Mom", done: true, notes: "Tuesday" }, "junk"])).toEqual([
      { id: "x", text: "Mom", done: true, notes: "Tuesday", added_on: null },
    ]);
  });
});

describe("deleting a study", () => {
  it("keeps the day when it only holds prayer points", () => {
    expect(dayHasContent({ pray_items: [{ id: "x", text: "Mom", done: false }] })).toBe(true);
    expect(dayHasContent({ pray_items: [], todo_items: [], pray_text: "<p></p>" })).toBe(false);
  });
});

describe("prayer details completion", () => {
  const items = [{ id: "a", text: "Pray for family", done: false, notes: "Keep this description", saved_id: "saved-a" }];
  it("keeps a checkbox-covered prayer covered when the details return action is pressed", () => {
    const checked = setPrayerCovered(items, "a", true);
    const returned = setPrayerCovered(checked, "a", true);
    expect(splitPrayers(returned).open).toEqual([]);
    expect(splitPrayers(returned).covered).toEqual([{ ...items[0], done: true }]);
    expect(items[0]?.done).toBe(false);
  });
  it("covers an open prayer with the green button", () => {
    expect(splitPrayers(setPrayerCovered(items, "a", true)).covered.map((item) => item.id)).toEqual(["a"]);
  });
  it("lets the checkbox move a covered prayer back to open", () => {
    const reopened = setPrayerCovered(setPrayerCovered(items, "a", true), "a", false);
    expect(splitPrayers(reopened).open).toEqual(items);
    expect(splitPrayers(reopened).covered).toEqual([]);
  });
});

describe("moving a prayer point to another day", () => {
  const item = { id: "p1", text: "Mom's appointment", done: false, notes: "Thursday 9am", added_on: "2026-12-15", saved_id: "s1" };
  it("lands after that day's prayers with its details, added day and saved link", () => {
    const target = [{ id: "x", text: "Existing", done: true }];
    expect(receiveMovedPrayer(target, item)).toEqual([target[0], item]);
  });
  it("arrives open even if it was covered on the old day", () => {
    expect(receiveMovedPrayer([], { ...item, done: true })[0]?.done).toBe(false);
  });
  it("never duplicates when the same point arrives twice", () => {
    const once = receiveMovedPrayer([], item);
    expect(receiveMovedPrayer(once, item)).toHaveLength(1);
  });
});
