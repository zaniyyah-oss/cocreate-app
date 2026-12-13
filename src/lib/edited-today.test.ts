import { describe, expect, it } from "vitest";
import { buildCarousel, editedAgo, pickEditedToday, type EditedItem, type TodayStart } from "./edited-today";

const now = new Date(2026, 11, 12, 18, 0, 0);
const at = (h: number, day = 12) => new Date(2026, 11, day, h, 0, 0).toISOString();
const item = (id: string, kind: EditedItem["kind"], updatedAt: string): EditedItem => ({ key: `${kind}-${id}`, id, kind, title: id, updatedAt });

describe("edited today", () => {
  it("orders by most recently edited and keeps at most 3", () => {
    const picked = pickEditedToday([
      item("a", "note", at(8)), item("b", "study", at(17)), item("c", "devotional", at(12)),
      item("d", "note", at(16)), item("e", "study", at(9)),
    ], now);
    expect(picked.map((i) => i.id)).toEqual(["b", "d", "c"]);
  });
  it("leaves out anything not edited today", () => {
    expect(pickEditedToday([item("old", "study", at(23, 11)), item("new", "note", at(7))], now).map((i) => i.id)).toEqual(["new"]);
    expect(pickEditedToday([item("old", "study", at(23, 11))], now)).toEqual([]);
  });
  it("makes the most recently edited card soft navy and the rest plain", () => {
    const cards = buildCarousel(null, [item("a", "note", at(8)), item("b", "study", at(17)), item("c", "note", at(12))], now);
    expect(cards.map((c) => c.style)).toEqual(["soft", "plain", "plain"]);
    expect(cards[0]).toMatchObject({ item: { id: "b" } });
  });
  it("keeps all three document slots even when a scheduled day is unstarted", () => {
    const today: TodayStart = { key: "t", kind: "devotional", id: "t", title: "Abide", day: 2, total: 7 };
    const cards = buildCarousel(today, [item("a", "note", at(8)), item("b", "study", at(17)), item("c", "note", at(12))], now);
    expect(cards.map((c) => c.style)).toEqual(["soft", "plain", "plain"]);
    expect(cards.map((c) => (c.style === "today" ? "" : c.item.id))).toEqual(["b", "c", "a"]);
    expect(buildCarousel(today, [], now).map((c) => c.style)).toEqual(["today"]);
  });
  it("cycles the latest three documents when an older document is edited again", () => {
    const items = [item("a", "note", at(8)), item("b", "study", at(9)), item("c", "note", at(10)), item("d", "note", at(11))];
    expect(pickEditedToday(items, now).map((i) => i.id)).toEqual(["d", "c", "b"]);
    items[0] = item("a", "note", at(12));
    expect(pickEditedToday(items, now).map((i) => i.id)).toEqual(["a", "d", "c"]);
    items[1] = item("b", "study", at(13));
    expect(pickEditedToday(items, now).map((i) => i.id)).toEqual(["b", "a", "d"]);
  });
  it("labels how long ago it was edited", () => {
    expect(editedAgo(at(15), now)).toBe("edited 3h ago");
    expect(editedAgo(new Date(2026, 11, 12, 17, 40).toISOString(), now)).toBe("edited 20m ago");
    expect(editedAgo(now.toISOString(), now)).toBe("edited just now");
  });
});
