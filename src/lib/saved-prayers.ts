import type { PrayerItem } from "@/lib/prayer-list";

/** A prayer the user hearted, kept so it can be prayed again on any day. */
export type SavedPrayer = {
  id: string;
  title: string;
  notes: string | null;
  created_at: string;
};

export const SAVED_TITLE_MAX = 500;
export const SAVED_NOTES_MAX = 20000;

/** What gets stored for a hearted prayer: its wording and its description. Null when there is nothing to save. */
export function savedFieldsFrom(item: Pick<PrayerItem, "text" | "notes">): { title: string; notes: string | null } | null {
  const title = item.text.trim().slice(0, SAVED_TITLE_MAX);
  if (!title) return null;
  const notes = (item.notes ?? "").trim().slice(0, SAVED_NOTES_MAX);
  return { title, notes: notes || null };
}

/** A fresh, open prayer point for `date`, carrying the saved wording and description. */
export function prayerFromSaved(saved: SavedPrayer, date: string, id: string): PrayerItem {
  return { id, text: saved.title, done: false, notes: saved.notes, added_on: date, saved_id: saved.id };
}

/**
 * Whether a prayer point shows a filled heart. A link to a saved prayer that
 * was since removed no longer counts; while the saved list is still loading
 * (`savedIds` undefined) the link is trusted.
 */
export function isHearted(item: Pick<PrayerItem, "saved_id">, savedIds: ReadonlySet<string> | undefined): boolean {
  if (!item.saved_id) return false;
  return savedIds ? savedIds.has(item.saved_id) : true;
}

/** Whether a saved prayer is already on this day's list. */
export function isOnDay(savedId: string, items: ReadonlyArray<Pick<PrayerItem, "saved_id">>): boolean {
  return items.some((i) => i.saved_id === savedId);
}
