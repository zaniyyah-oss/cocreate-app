/** Rules for the mobile Workspace "Edited today" row. */
export type EditedKind = "study" | "note" | "devotional";
export type EditedItem = { key: string; id: string; kind: EditedKind; title: string; updatedAt: string };

export const EDITED_TODAY_MAX = 3;

function sameLocalDay(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

/** Items edited on `now`'s calendar day, most recently edited first, at most three. */
export function pickEditedToday(items: EditedItem[], now: Date, max: number = EDITED_TODAY_MAX): EditedItem[] {
  return items
    .filter((i) => {
      const d = new Date(i.updatedAt);
      return !Number.isNaN(d.getTime()) && sameLocalDay(d, now);
    })
    .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
    .slice(0, max);
}

export function editedAgo(iso: string, now: Date): string {
  const mins = Math.max(0, Math.floor((now.getTime() - new Date(iso).getTime()) / 60000));
  if (mins < 1) return "edited just now";
  if (mins < 60) return `edited ${mins}m ago`;
  return `edited ${Math.floor(mins / 60)}h ago`;
}

/** A devotional or study plan day scheduled for today that hasn't been started yet. */
export type TodayStart = { key: string; kind: "devotional" | "study"; id: string; title: string; day: number; total: number };

export type CarouselCard =
  | { style: "today"; today: TodayStart }
  | { style: "soft" | "plain"; item: EditedItem };

/**
 * The mobile Workspace carousel: at most three cards. An unstarted day scheduled for today leads in
 * full navy; otherwise the most recently edited item leads as the soft navy card. The rest are plain.
 */
export function buildCarousel(today: TodayStart | null, items: EditedItem[], now: Date, max: number = EDITED_TODAY_MAX): CarouselCard[] {
  const edited = pickEditedToday(items, now, today ? max - 1 : max);
  const rest: CarouselCard[] = edited.map((item, i) => ({ style: !today && i === 0 ? "soft" : "plain", item }));
  return today ? [{ style: "today", today }, ...rest] : rest;
}
