import { describe, expect, it } from "vitest";
import { isEventOver } from "./event-over";

const noon = new Date(2026, 11, 12, 12, 0, 0);
const today = "2026-12-12";

describe("events leave the Workspace once they are over", () => {
  it("hides a 10 AM event at noon", () => {
    expect(isEventOver({ start_time: "10:00", end_time: "11:00" }, today, noon)).toBe(true);
    expect(isEventOver({ start_time: "10:00:00", end_time: null }, today, noon)).toBe(true);
  });
  it("keeps an event that is still running or still ahead", () => {
    expect(isEventOver({ start_time: "10:00", end_time: "13:00" }, today, noon)).toBe(false);
    expect(isEventOver({ start_time: "11:30", end_time: null }, today, noon)).toBe(false);
    expect(isEventOver({ start_time: "15:00", end_time: "16:00" }, today, noon)).toBe(false);
  });
  it("keeps events with no time, and events on other days", () => {
    expect(isEventOver({ start_time: null }, today, noon)).toBe(false);
    expect(isEventOver({ start_time: "10:00", end_time: "11:00" }, "2026-12-11", noon)).toBe(false);
  });
});
