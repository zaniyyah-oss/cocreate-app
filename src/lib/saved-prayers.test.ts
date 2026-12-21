import { describe, expect, it } from "vitest";
import { normalizePrayers } from "@/lib/prayer-list";
import { isHearted, isOnDay, normalizePrayerCategories, prayerCategoryChoices, prayerFromSaved, savedFieldsFrom, type SavedPrayer } from "@/lib/saved-prayers";

const saved: SavedPrayer = { id: "s1", title: "Pray for Mom", notes: "Her appointment", created_at: "2026-12-01T00:00:00Z", categories: ["Family"] };

describe("saved prayers", () => {
  it("keeps formatted descriptions when saved and added to another day", () => {
    const notes = "<p><b>Family</b> <u>today</u></p><ul><li>Mom</li></ul>";
    const fields = savedFieldsFrom({ text: "Family", notes })!;
    expect(prayerFromSaved({ ...saved, ...fields }, "2026-12-21", "rich").notes).toBe(notes);
  });
  it("keeps multiple topics without duplicate labels", () => {
    expect(normalizePrayerCategories([" Family ", "family", "Mind", "", "My   children"])).toEqual(["Family", "Mind", "My children"]);
  });
  it("offers Family, Mind and the user's own saved categories", () => {
    expect(prayerCategoryChoices([saved, { ...saved, categories: ["Work", "Family"] }])).toEqual(["Family", "Mind", "Work"]);
  });
  it("removing categories does not remove the saved prayer wording or details", () => {
    const changed = { ...saved, categories: normalizePrayerCategories([]) };
    expect(changed).toEqual({ ...saved, categories: [] });
    expect(savedFieldsFrom(prayerFromSaved(changed, "2026-12-16", "p1"))).toEqual({ title: "Pray for Mom", notes: "Her appointment" });
  });
  it("hearting keeps the prayer and its description", () => {
    expect(savedFieldsFrom({ text: "  Pray for Mom ", notes: " Her appointment " })).toEqual({ title: "Pray for Mom", notes: "Her appointment" });
    expect(savedFieldsFrom({ text: "Pray for Mom", notes: null })).toEqual({ title: "Pray for Mom", notes: null });
  });
  it("an empty prayer cannot be saved", () => {
    expect(savedFieldsFrom({ text: "   ", notes: "something" })).toBeNull();
  });
  it("adding a saved prayer to a day makes a new open point with its description", () => {
    expect(prayerFromSaved(saved, "2026-12-16", "p9")).toEqual({
      id: "p9", text: "Pray for Mom", done: false, notes: "Her appointment", added_on: "2026-12-16", saved_id: "s1",
    });
  });
  it("the heart is filled only while the saved prayer still exists", () => {
    expect(isHearted({ saved_id: "s1" }, new Set(["s1"]))).toBe(true);
    expect(isHearted({ saved_id: "s1" }, new Set())).toBe(false);
    expect(isHearted({ saved_id: "s1" }, undefined)).toBe(true);
    expect(isHearted({ saved_id: null }, new Set(["s1"]))).toBe(false);
  });
  it("knows when a saved prayer is already on the day", () => {
    expect(isOnDay("s1", [{ saved_id: null }, { saved_id: "s1" }])).toBe(true);
    expect(isOnDay("s1", [{ saved_id: "s2" }])).toBe(false);
  });
  it("the link to a saved prayer survives reloading the day", () => {
    const [p] = normalizePrayers([{ id: "a", text: "x", done: false, saved_id: "s1" }]);
    expect(p?.saved_id).toBe("s1");
  });
});
