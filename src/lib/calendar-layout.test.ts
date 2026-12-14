import { describe, it, expect } from "vitest";
import {
  calendarWeek,
  calendarMonth,
  lastYearDate,
  entryContainsWriting,
  calendarTaskDay,
  calendarEventKind,
} from "./calendar-layout";
describe("Calendar rules", () => {
  it("weeks run Sunday to Saturday around the same focused date", () =>
    expect(calendarWeek("2026-12-14")).toEqual([
      "2026-12-13",
      "2026-12-14",
      "2026-12-15",
      "2026-12-16",
      "2026-12-17",
      "2026-12-18",
      "2026-12-19",
    ]));
  it("month includes surrounding days and trims unused weeks", () => {
    const d = calendarMonth("2026-12-14");
    expect(d[0]).toBe("2026-11-29");
    expect(d.at(-1)).toBe("2027-01-02");
    expect(d).toHaveLength(35);
  });
  it("empty rich text does not create an entry", () =>
    expect(entryContainsWriting({ where_text: "<p></p>", pray_items: [] })).toBe(false));
  it("prayer-only entries count", () =>
    expect(entryContainsWriting({ pray_items: [{ text: "Prayer" }] })).toBe(true));
  it("gallery-only writing counts", () =>
    expect(
      entryContainsWriting({
        where_text:
          '<div data-photos="12345678-1234-1234-1234-123456789abc/g-12345678-1234-1234-1234-123456789abc.jpg"></div>',
      }),
    ).toBe(true));
  it("tasks stay on their due day, never roll forward", () => {
    expect(calendarTaskDay({ due_date: "2026-11-02" }, "2026-12-14")).toBe("2026-11-02");
    expect(calendarTaskDay({}, "2026-11-02")).toBe("2026-11-02");
  });
  it("On this day requires the same calendar date last year", () => {
    expect(lastYearDate("2026-12-14")).toBe("2025-12-14");
    expect(lastYearDate("2024-02-29")).toBe(null);
  });
  it("soft category mapping preserves event data", () => {
    expect(calendarEventKind({ event_type: "bible_study" })).toBe(0);
    expect(
      calendarEventKind({ event_type: "other", title: "Spirit Week: Christmas Sweater Day" }),
    ).toBe(3);
  });
});
