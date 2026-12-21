/** Prayer points for a day, stored on devotional_entries.pray_items (like todo_items). */
export type PrayerItem = {
  id: string;
  text: string;
  /** Checked = covered. */
  done: boolean;
  /** Rich-text HTML from the description editor; older plain text remains supported. */
  notes?: string | null;
  /** Day (YYYY-MM-DD) the prayer was added. */
  added_on?: string | null;
  /** The saved prayer this point is hearted as / was added from (see saved-prayers.ts). */
  saved_id?: string | null;
};

export const PRAY_EXAMPLES = [
  "e.g. Pray for Mom's appointment",
  "e.g. Thank God for this week's open doors",
  "e.g. Lift up your small group by name",
  "e.g. Ask for wisdom on a decision",
];
export const TODO_EXAMPLES = [
  "e.g. Prep for Thursday's Bible study",
  "e.g. Reread 2 Kings 4",
  "e.g. Text someone you're praying for",
  "e.g. Journal what you heard today",
];
export const ADD_ANOTHER = "Add another…";

/** Escape legacy text before handing it to the HTML editor, preserving newlines and literal symbols. */
export function prayerNotesHtml(notes: string): string {
  if (/<\/?(?:p|div|br|b|strong|i|em|u|span|ul|ol|li)\b[^>]*>/i.test(notes)) return notes;
  return notes.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

const dayNumber = (dateISO: string) => {
  const [y, m, d] = dateISO.split("-").map(Number);
  const n = Math.floor(Date.UTC(y ?? 1970, (m ?? 1) - 1, d ?? 1) / 86400000);
  return Number.isFinite(n) ? n : 0;
};

/** Ghost-row text: an example that changes each day while the list is empty, then "Add another…". */
export function ghostText(kind: "pray" | "todo", dateISO: string, itemCount: number): string {
  if (itemCount > 0) return ADD_ANOTHER;
  const set = kind === "pray" ? PRAY_EXAMPLES : TODO_EXAMPLES;
  const n = dayNumber(dateISO);
  return set[((n % set.length) + set.length) % set.length]!;
}

/** Open prayers first (existing order), covered ones in their own group. */
export function splitPrayers<T extends { done: boolean }>(items: T[]): { open: T[]; covered: T[] } {
  return { open: items.filter((i) => !i.done), covered: items.filter((i) => i.done) };
}

/** Explicit completion is idempotent: returning from details must never toggle a covered point open. */
export function setPrayerCovered(items: PrayerItem[], id: string, done: boolean): PrayerItem[] {
  return items.map((item) => item.id === id ? { ...item, done } : item);
}

/**
 * A prayer point arriving on another day: it lands open (ready to be prayed there)
 * with its description, original "added" day and saved-prayer link intact, and
 * arriving twice never duplicates it.
 */
export function receiveMovedPrayer(target: PrayerItem[], item: PrayerItem): PrayerItem[] {
  return [...target.filter((i) => i.id !== item.id), { ...item, done: false }];
}

/** Read whatever is stored into a clean list, dropping anything that isn't a prayer. */
export function normalizePrayers(raw: unknown): PrayerItem[] {
  if (!Array.isArray(raw)) return [];
  const out: PrayerItem[] = [];
  for (const r of raw) {
    if (!r || typeof r !== "object") continue;
    const o = r as Record<string, unknown>;
    if (typeof o["id"] !== "string") continue;
    out.push({
      id: o["id"],
      text: typeof o["text"] === "string" ? o["text"] : "",
      done: o["done"] === true,
      notes: typeof o["notes"] === "string" ? o["notes"] : null,
      added_on: typeof o["added_on"] === "string" ? o["added_on"] : null,
      ...(typeof o["saved_id"] === "string" ? { saved_id: o["saved_id"] } : {}),
    });
  }
  return out;
}
