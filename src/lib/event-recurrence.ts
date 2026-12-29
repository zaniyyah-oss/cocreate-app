export type EventRepeatRule = {
  unit: "daily" | "weekly" | "monthly";
  interval: number;
  weekdays: number[];
  month_days: number[];
  until: string | null;
};

const date = (iso: string) => new Date(`${iso}T00:00:00Z`);
export const shiftEventDate = (iso: string, days: number) => {
  const d = date(iso);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
};
export const eventDurationDays = (start: string, end?: string | null) =>
  Math.max(0, Math.round((date(end ?? start).getTime() - date(start).getTime()) / 86400000));

export function repeatRuleError(rule: EventRepeatRule | null, start: string): string | null {
  if (!rule) return null;
  if (!Number.isInteger(rule.interval) || rule.interval < 1 || rule.interval > 365) return "Choose a repeat interval from 1 to 365.";
  if (rule.unit === "weekly" && (!rule.weekdays.length || rule.weekdays.some(d => !Number.isInteger(d) || d < 0 || d > 6))) return "Choose at least one weekday.";
  if (rule.unit === "monthly" && (!rule.month_days.length || rule.month_days.some(d => !Number.isInteger(d) || d < 1 || d > 31))) return "Choose at least one date of the month.";
  if (rule.until && rule.until < start) return "The repeat end date must be on or after the event starts.";
  return null;
}

/** UTC calendar arithmetic keeps cadence stable across daylight-saving changes. */
export function eventRepeatsOn(rule: EventRepeatRule, start: string, iso: string): boolean {
  if (iso < start || (rule.until && iso > rule.until) || repeatRuleError(rule, start)) return false;
  const a = date(start), b = date(iso);
  const days = Math.round((b.getTime() - a.getTime()) / 86400000);
  if (rule.unit === "daily") return days % rule.interval === 0;
  if (rule.unit === "weekly") {
    const weeks = Math.floor((days + a.getUTCDay()) / 7);
    return weeks % rule.interval === 0 && rule.weekdays.includes(b.getUTCDay());
  }
  const months = (b.getUTCFullYear() - a.getUTCFullYear()) * 12 + b.getUTCMonth() - a.getUTCMonth();
  const last = new Date(Date.UTC(b.getUTCFullYear(), b.getUTCMonth() + 1, 0)).getUTCDate();
  return months % rule.interval === 0 && rule.month_days.some(d => Math.min(d, last) === b.getUTCDate());
}

export function describeEventRepeat(rule: EventRepeatRule): string {
  const unit = rule.unit === "daily" ? "day" : rule.unit === "weekly" ? "week" : "month";
  return `Every ${rule.interval === 1 ? "" : `${rule.interval} `}${unit}${rule.interval === 1 ? "" : "s"}${rule.until ? ` · through ${rule.until}` : ""}`;
}