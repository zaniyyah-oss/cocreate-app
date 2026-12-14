import { collectGalleryPaths } from "./gallery";
export type CalendarEntry = {
  entry_date: string;
  id: string;
  template_id: string;
  title: string;
  preview: string;
  search_text: string;
  has_where: boolean;
  has_prayer: boolean;
  photo_paths: string[];
  is_starred: boolean;
};
export function calendarDate(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
export function dateAt(s: string) {
  return new Date(s + "T12:00:00");
}
export function calendarWeek(s: string) {
  const d = dateAt(s);
  d.setDate(d.getDate() - d.getDay());
  return Array.from({ length: 7 }, (_, i) => {
    const n = new Date(d);
    n.setDate(d.getDate() + i);
    return calendarDate(n);
  });
}
export function calendarMonth(s: string) {
  const d = dateAt(s),
    first = new Date(d.getFullYear(), d.getMonth(), 1, 12);
  first.setDate(1 - first.getDay());
  const days = Array.from({ length: 42 }, (_, i) => {
    const n = new Date(first);
    n.setDate(first.getDate() + i);
    return calendarDate(n);
  });
  while (days.length > 28 && days.slice(-7).every((x) => dateAt(x).getMonth() !== d.getMonth()))
    days.splice(-7);
  return days;
}
export function lastYearDate(s: string) {
  const d = dateAt(s);
  const m = d.getMonth();
  d.setFullYear(d.getFullYear() - 1);
  return d.getMonth() === m ? calendarDate(d) : null;
}
export function entryContainsWriting(e: Record<string, unknown>) {
  return (
    [
      "entry_title",
      "entry_subtitle",
      "where_text",
      "reflect_text",
      "scripture_text",
      "further_reading_text",
      "pray_text",
      "apply_text",
      "todo_text",
    ].some(
      (k) =>
        typeof e[k] === "string" &&
        (e[k] as string).replace(/<[^>]*>|&nbsp;/g, " ").trim().length > 0,
    ) ||
    collectGalleryPaths(e).length > 0 ||
    ["todo_items", "pray_items"].some((k) => Array.isArray(e[k]) && (e[k] as unknown[]).length > 0)
  );
}
export const eventKinds = [
  "Bible study",
  "Family",
  "Workouts",
  "School & work",
  "Appointments",
  "Events",
] as const;
export function calendarEventKind(ev: {
  event_type: string;
  title?: string | null;
  color?: string;
}) {
  const text = (ev.title ?? "").toLowerCase();
  if (ev.event_type === "bible_study" || /bible|devotional/.test(text)) return 0;
  if (/family|hair|girls|zara|eden/.test(text)) return 1;
  if (/workout|run|gym|fitness/.test(text)) return 2;
  if (/school|work|office|spirit week/.test(text)) return 3;
  if (/appointment|doctor|massage/.test(text)) return 4;
  if (/recital|party|concert|celebration|conference/.test(text)) return 5;
  const c = (ev.color ?? "").toUpperCase();
  if (["#8A96E0", "#E990A2"].includes(c)) return 1;
  if (["#4FA92B", "#0F4A42", "#DCE07A"].includes(c)) return 2;
  if (["#2E9BE6", "#8EC0EE"].includes(c)) return 3;
  if (["#9B9B93", "#B9B4A4"].includes(c)) return 4;
  return 5;
}
export function calendarTaskDay(item: { due_date?: string | null }, entryDate: string) {
  return item.due_date || entryDate;
}
