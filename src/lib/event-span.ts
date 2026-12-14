type EventSpan = {
  event_date: string;
  end_date?: string | null;
  start_time?: string | null;
  end_time?: string | null;
};

/** Expand only the visible range; preserve the original row for editing. */
export function eventsByDay<T extends EventSpan>(events: T[], from: string, through: string): Map<string, (T & { source_event?: T })[]> {
  const map = new Map<string, (T & { source_event?: T })[]>();
  for (const event of events) {
    const last = event.end_date ?? event.event_date;
    const firstVisible = event.event_date > from ? event.event_date : from;
    const lastVisible = last < through ? last : through;
    const cursor = new Date(`${firstVisible}T00:00:00Z`);
    if (!Number.isFinite(cursor.getTime())) continue;
    for (let day = firstVisible; day <= lastVisible; cursor.setUTCDate(cursor.getUTCDate() + 1), day = cursor.toISOString().slice(0, 10)) {
      const multi = last > event.event_date;
      const timed = !!event.start_time || !!event.end_time;
      const projected = multi ? {
        ...event,
        source_event: event,
        start_time: timed && day === event.event_date ? event.start_time ?? "00:00" : timed && day === last && event.end_time ? "00:00" : null,
        end_time: timed && day === event.event_date ? "24:00" : timed && day === last ? event.end_time ?? null : null,
      } : event;
      const rows = map.get(day) ?? [];
      rows.push(projected);
      map.set(day, rows);
    }
  }
  return map;
}

export function eventDateError(start: string, end: string, startTime: string, endTime: string): string | null {
  if (!start || !end) return "Choose a start and end date.";
  if (end < start) return "End date must be on or after start date.";
  if (end === start && startTime && endTime && endTime <= startTime) return "End time must be after start time.";
  return null;
}
/** Day list order: all-day items first, then earliest to latest; ties keep their saved order. */
export function sortDayEvents<T extends { start_time?: string | null }>(events: T[]): T[] {
  return events
    .map((event, index) => ({ event, index }))
    .sort((a, b) => {
      const at = a.event.start_time || "";
      const bt = b.event.start_time || "";
      return at === bt ? a.index - b.index : at < bt ? -1 : 1;
    })
    .map((row) => row.event);
}
