import { describe, expect, it } from "vitest";
import {
  recentPicks,
  weekDays,
  taskPeriod,
  notePreview,
  chapterCounts,
  bibleSection,
} from "./library-layout";
const docs = Array.from({ length: 10 }, (_, i) => ({
  id: String(i),
  updated_at: `2026-12-${String(i + 1).padStart(2, "0")}T12:00:00Z`,
}));
describe("Read and Notes picks", () => {
  it("keeps the four newest studies, not pinned or first-created studies", () => {
    expect(recentPicks(docs, 4).map((d) => d.id)).toEqual(["9", "8", "7", "6"]);
  });
  it("keeps seven notes, leaving the eighth slot for All notes", () => {
    expect(recentPicks(docs, 7)).toHaveLength(7);
    expect(recentPicks(docs, 7)[0].id).toBe("9");
  });
  it("returns a just-closed note to the front", () => {
    expect(recentPicks(docs, 7, ["1"]).map((d) => d.id)).toEqual([
      "1",
      "9",
      "8",
      "7",
      "6",
      "5",
      "4",
    ]);
  });
  it("uses real first/last nonempty lines", () => {
    expect(notePreview("\nfirst\n\nlast\n")).toBe("first");
    expect(notePreview("\nfirst\n\nlast\n", true)).toBe("last");
  });
});
describe("explicit week planning", () => {
  it("shows Monday to Sunday including today", () => {
    expect(weekDays("2026-12-16")).toEqual([
      "2026-12-14",
      "2026-12-15",
      "2026-12-16",
      "2026-12-17",
      "2026-12-18",
      "2026-12-19",
      "2026-12-20",
    ]);
  });
  it("leaves older tasks in an earlier decision group, not today", () => {
    const week = weekDays("2026-12-16");
    expect(taskPeriod("2026-11-02", week)).toBe("earlier");
    expect(taskPeriod("2026-12-16", week)).toBe("week");
    expect(taskPeriod("2026-12-22", week)).toBe("later");
  });
  it("advances exactly one week", () => {
    expect(weekDays("2026-12-16", 1)[0]).toBe("2026-12-21");
  });
});
describe("whole Bible", () => {
  it("covers 66 books with the right canonical chapter counts", () => {
    expect(chapterCounts).toHaveLength(66);
    expect(chapterCounts[0]).toBe(50);
    expect(chapterCounts[18]).toBe(150);
    expect(chapterCounts[65]).toBe(22);
    expect(chapterCounts.reduce((a, b) => a + b, 0)).toBe(1189);
  });
  it("groups both Testaments", () => {
    expect(bibleSection(0)).toBe("Law");
    expect(bibleSection(39)).toBe("Gospels");
    expect(bibleSection(65)).toBe("Prophecy");
  });
});
