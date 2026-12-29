export type FocusTodo = {
  id: string;
  text: string;
  done: boolean;
  status?: string;
  due_date?: string | null;
  focus_event_id?: string | null;
  [key: string]: unknown;
};
export type FocusEvent = { id: string; title: string | null; event_date: string; item_type?: string };

/** Only the scheduled day gains a linked task; existing details and completion survive. */
export function linkDayFocusTodos(items: FocusTodo[], events: FocusEvent[], date: string): FocusTodo[] {
  const next = [...items];
  for (const event of events) {
    if (event.item_type !== "focus" || event.event_date !== date) continue;
    const index = next.findIndex((item) => item.focus_event_id === event.id);
    const fields = { text: event.title?.trim() || "Focus item", due_date: date };
    if (index >= 0) next[index] = { ...next[index]!, ...fields };
    else next.push({ id: crypto.randomUUID(), ...fields, done: false, status: "not_started", focus_event_id: event.id });
  }
  return next;
}

/** Merge linked tasks into local writing without replacing unsaved ordinary tasks. */
export function mergeDayFocusTodos<T extends { text: string; due_date?: string | null; focus_event_id?: string | null }>(items: T[], saved: T[]): T[] {
  const next = [...items];
  for (const item of saved) {
    if (!item.focus_event_id) continue;
    const index = next.findIndex((current) => current.focus_event_id === item.focus_event_id);
    if (index < 0) next.push(item);
    else next[index] = { ...next[index]!, text: item.text, due_date: item.due_date ?? null };
  }
  return next;
}