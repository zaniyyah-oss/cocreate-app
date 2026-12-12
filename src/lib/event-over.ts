/** Whether a timed event has already finished, so it leaves the top of the Workspace. */
const DEFAULT_MINUTES = 60;

function minutesOf(time: string | null | undefined): number | null {
  if (!time) return null;
  const m = /^(\d{1,2}):(\d{2})/.exec(time);
  if (!m) return null;
  return Number(m[1]) * 60 + Number(m[2]);
}

/**
 * True once today's timed event is over: past its end time, or an hour after its start when it has
 * no end time. Events with no time, and events on other days, are never treated as over here.
 */
export function isEventOver(
  ev: { start_time?: string | null; end_time?: string | null },
  dateISO: string,
  now: Date,
): boolean {
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  if (dateISO !== today) return false;
  const start = minutesOf(ev.start_time);
  if (start === null) return false;
  const end = minutesOf(ev.end_time);
  const finish = end !== null && end > start ? end : start + DEFAULT_MINUTES;
  return now.getHours() * 60 + now.getMinutes() >= finish;
}
