import { describe, expect, it } from "vitest";
import { linkDayFocusTodos, mergeDayFocusTodos, type FocusTodo } from "./focus-todo-list";

const date = "2026-12-28";
const events = [
  { id: "writing", title: "Writing Session", event_date: date, item_type: "focus" },
  { id: "bible", title: "Bible Study", event_date: date, item_type: "focus" },
];
describe("Calendar focus items in Workspace To-do", () => {
  it("repairs existing missing links on the scheduled day without duplicating tasks", () => {
    const ordinary = { id: "task", text: "My task", done: false, details: "Keep my writing" };
    const linked = linkDayFocusTodos([ordinary], events, date);
    expect(linked.map((item) => item.text)).toEqual(["My task", "Writing Session", "Bible Study"]);
    expect(linked[0]).toEqual(ordinary);
    expect(linked.slice(1).map((item) => [item.focus_event_id, item.due_date, item.done])).toEqual([["writing", date, false], ["bible", date, false]]);
    expect(linkDayFocusTodos(linked, events, date)).toEqual(linked);
  });
  it("does not roll focus items forward or turn ordinary Calendar events into tasks", () => {
    expect(linkDayFocusTodos([], [...events, { id: "event", title: "Appointment", event_date: date, item_type: "event" }], "2026-12-29")).toEqual([]);
    expect(linkDayFocusTodos([], [{ id: "event", title: "Appointment", event_date: date, item_type: "event" }], date)).toEqual([]);
  });
  it("keeps linked task identity, completion and description when Calendar renames it", () => {
    const item = { id: "done", text: "Old title", done: true, status: "done", details: "Keep this description", focus_event_id: "writing" };
    expect(linkDayFocusTodos([item], [events[0]!], date)).toEqual([{ ...item, text: "Writing Session", due_date: date }]);
  });
  it("adds linked items without replacing unsaved local tasks or completion", () => {
    const local: FocusTodo[] = [{ id: "local", text: "Unsaved task", done: false }, { id: "done", text: "Old title", done: true, focus_event_id: "writing", details: "Unsaved details" }];
    const saved = linkDayFocusTodos([], events, date);
    const merged = mergeDayFocusTodos(local, saved);
    expect(merged[0]).toEqual(local[0]);
    expect(merged[1]).toEqual({ ...local[1], text: "Writing Session", due_date: date });
    expect(merged[2]).toEqual(saved[1]);
    expect(mergeDayFocusTodos(merged, saved)).toEqual(merged);
  });
});