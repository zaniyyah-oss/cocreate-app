import { describe, expect, it } from "vitest";
import { layoutTimedEvents } from "./event-layout";
describe("shared day event layout", () => {
  const recital = { id: "recital", start_time: "18:45:00", end_time: "20:00:00", notes: "Lafayette Bible Church", color: "#66AA33" };
  it("shows the recital's 75-minute duration at 6:45 PM in Calendar", () => {
    expect(layoutTimedEvents([recital], 40)[0]).toMatchObject({ _top: 750, _height: 50, notes: recital.notes, color: recital.color });
  });
  it("uses identical time geometry at Workspace's hour scale", () => {
    expect(layoutTimedEvents([recital], 56)[0]).toMatchObject({ _top: 1050, _height: 70 });
  });
  it("keeps overlapping events side by side even with different start times", () => {
    const rows = layoutTimedEvents([recital, { id: "second", start_time: "19:00", end_time: "20:30" }], 40);
    expect(rows.map(e => [e._col, e._cols])).toEqual([[0, 2], [1, 2]]);
  });
  it("does not split back-to-back events into columns", () => {
    const rows = layoutTimedEvents([recital, { id: "second", start_time: "20:00", end_time: "21:00" }], 40);
    expect(rows.map(e => e._cols)).toEqual([1, 1]);
  });
  it("leaves untimed events out and preserves the existing one-hour default", () => {
    expect(layoutTimedEvents([{ start_time: null }, { start_time: "09:00" }], 40)).toMatchObject([{ _top: 360, _height: 40 }]);
  });
});
