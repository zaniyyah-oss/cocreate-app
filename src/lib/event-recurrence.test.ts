import { describe, expect, it } from "vitest";
import { eventRepeatsOn, repeatRuleError, type EventRepeatRule } from "./event-recurrence";
import { eventsByDay } from "./event-span";
const daily: EventRepeatRule = { unit: "daily", interval: 1, weekdays: [], month_days: [], until: null };
describe("existing event repeats", () => {
  it("repeats daily at a chosen interval without shifting over daylight saving", () => {
    const rule = { ...daily, interval: 2 };
    expect(eventRepeatsOn(rule, "2027-03-12", "2027-03-14")).toBe(true);
    expect(eventRepeatsOn(rule, "2027-03-12", "2027-03-15")).toBe(false);
  });
  it("repeats on selected weekdays every two weeks from the starting week", () => {
    const rule: EventRepeatRule = { ...daily, unit: "weekly", interval: 2, weekdays: [1,3] };
    expect(eventRepeatsOn(rule, "2026-12-28", "2026-12-30")).toBe(true);
    expect(eventRepeatsOn(rule, "2026-12-28", "2027-01-04")).toBe(false);
    expect(eventRepeatsOn(rule, "2026-12-28", "2027-01-11")).toBe(true);
    expect(eventRepeatsOn(rule, "2026-12-28", "2027-01-12")).toBe(false);
  });
  it("repeats every two months and uses the final day in shorter months", () => {
    const rule: EventRepeatRule = { ...daily, unit: "monthly", interval: 2, month_days: [31] };
    expect(eventRepeatsOn(rule, "2026-12-31", "2027-02-28")).toBe(true);
    expect(eventRepeatsOn(rule, "2026-12-31", "2027-01-31")).toBe(false);
  });
  it("never repeats before the start and stops after the inclusive ending date", () => {
    const rule = { ...daily, until: "2027-01-02" };
    expect(eventRepeatsOn(rule, "2026-12-30", "2026-12-29")).toBe(false);
    expect(eventRepeatsOn(rule, "2026-12-30", "2027-01-02")).toBe(true);
    expect(eventRepeatsOn(rule, "2026-12-30", "2027-01-03")).toBe(false);
  });
  it("keeps title, details, colors, times and the source event when shown on a later day", () => {
    const event = { id: "e1", event_date: "2026-12-28", title: "Family time", notes: "Bring the book", color: "teal", start_time: "18:00", end_time: "19:00", repeat_rule: daily };
    const later = eventsByDay([event], "2027-01-02", "2027-01-02").get("2027-01-02");
    expect(later).toHaveLength(1);
    expect(later?.[0]).toMatchObject({ title: event.title, notes: event.notes, color: event.color, start_time: event.start_time, end_time: event.end_time, source_event: event });
  });
  it("preserves multi-day duration even when an occurrence starts before the visible range", () => {
    const event = { id: "trip", event_date: "2026-12-28", end_date: "2026-12-30", repeat_rule: { ...daily, unit: "weekly" as const, weekdays: [1] } };
    expect([...eventsByDay([event], "2027-01-05", "2027-01-07").keys()]).toEqual(["2027-01-05", "2027-01-06"]);
  });
  it("rejects invalid intervals, missing day choices and ending dates", () => {
    expect(repeatRuleError({ ...daily, interval: 0 }, "2026-12-28")).not.toBeNull();
    expect(repeatRuleError({ ...daily, unit: "weekly" }, "2026-12-28")).not.toBeNull();
    expect(repeatRuleError({ ...daily, unit: "monthly" }, "2026-12-28")).not.toBeNull();
    expect(repeatRuleError({ ...daily, until: "2026-12-27" }, "2026-12-28")).not.toBeNull();
  });
});