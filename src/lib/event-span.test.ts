import { describe, expect, it } from "vitest";
import { eventDateError, eventsByDay, sortDayEvents } from "./event-span";

describe("multi-day events", () => {
  const event = { event_date: "2026-12-30", end_date: "2027-01-02", start_time: null, end_time: null };
  it("includes the start, middle and final dates across a year boundary", () => {
    expect([...eventsByDay([event], "2026-12-29", "2027-01-03").keys()]).toEqual(["2026-12-30", "2026-12-31", "2027-01-01", "2027-01-02"]);
  });
  it("includes events beginning before the visible range and clips to it", () => {
    expect([...eventsByDay([event], "2026-12-31", "2027-01-01").keys()]).toEqual(["2026-12-31", "2027-01-01"]);
  });
  it("keeps old single-day events unchanged", () => {
    const single = { event_date: "2026-12-13", start_time: "10:00", end_time: "11:00" };
    expect(eventsByDay([single], "2026-12-12", "2026-12-14").get("2026-12-13")).toEqual([single]);
  });
  it("uses first/last-day times and keeps the original row for editing", () => {
    const timed = { ...event, start_time: "18:00", end_time: "09:00" };
    const map = eventsByDay([timed], "2026-12-30", "2027-01-02");
    expect(map.get("2026-12-30")?.[0]).toMatchObject({ start_time: "18:00", end_time: "24:00", source_event: timed });
    expect(map.get("2026-12-31")?.[0]).toMatchObject({ start_time: null, end_time: null });
    expect(map.get("2027-01-02")?.[0]).toMatchObject({ start_time: "00:00", end_time: "09:00", source_event: timed });
  });
  it("rejects end dates before start dates", () => {
    expect(eventDateError("2026-12-13", "2026-12-12", "", "")).toBe("End date must be on or after start date.");
  });
  it("allows earlier end times on later dates, not on the same day", () => {
    expect(eventDateError("2026-12-13", "2026-12-14", "18:00", "09:00")).toBeNull();
    expect(eventDateError("2026-12-13", "2026-12-13", "18:00", "09:00")).toBe("End time must be after start time.");
  });
  it("lists all-day events first, then earliest to latest, whatever order they were created in", () => {
    const created = [
      { title: "Dinner", start_time: "18:30:00" },
      { title: "Spirit Week", start_time: null },
      { title: "Workout", start_time: "04:30:00" },
      { title: "Hair", start_time: "15:30:00" },
      { title: "Holiday" },
    ];
    expect(sortDayEvents(created).map((e) => e.title)).toEqual(["Spirit Week", "Holiday", "Workout", "Hair", "Dinner"]);
  });
});
