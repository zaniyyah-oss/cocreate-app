export const localDay = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export function recentPicks<T extends { id: string; updated_at: string }>(
  items: T[],
  limit: number,
  closed: string[] = [],
) {
  const rank = new Map(closed.map((id, i) => [id, i]));
  return [...items]
    .sort(
      (a, b) =>
        (rank.get(a.id) ?? Infinity) - (rank.get(b.id) ?? Infinity) ||
        b.updated_at.localeCompare(a.updated_at) ||
        a.id.localeCompare(b.id),
    )
    .slice(0, limit);
}
export function weekDays(day: string, offset = 0) {
  const d = new Date(`${day}T12:00:00`);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7) + offset * 7);
  return Array.from({ length: 7 }, (_, i) => {
    const x = new Date(d);
    x.setDate(d.getDate() + i);
    return localDay(x);
  });
}
export function taskPeriod(day: string, week: string[]) {
  return day < week[0] ? "earlier" : day <= week[6] ? "week" : "later";
}
export const notePreview = (text: string, last = false) => {
  const lines = text
    .split(/\n/)
    .map((s) => s.trim())
    .filter(Boolean);
  return (last ? lines[lines.length - 1] : lines[0]) ?? "";
};
// Canonical Protestant Bible order, matching the app's 66-book catalog.
export const chapterCounts = [
  50, 40, 27, 36, 34, 24, 21, 4, 31, 24, 22, 25, 29, 36, 10, 13, 10, 42, 150, 31, 12, 8, 66, 52, 5,
  48, 12, 14, 3, 9, 1, 4, 7, 3, 3, 3, 2, 14, 4, 28, 16, 24, 21, 28, 16, 16, 13, 6, 6, 4, 4, 5, 3, 6,
  4, 3, 1, 13, 5, 5, 3, 5, 1, 1, 1, 22,
];
export function bibleSection(index: number) {
  return index < 5
    ? "Law"
    : index < 17
      ? "History"
      : index < 22
        ? "Wisdom & poetry"
        : index < 27
          ? "Major prophets"
          : index < 39
            ? "Minor prophets"
            : index < 43
              ? "Gospels"
              : index === 43
                ? "History"
                : index < 57
                  ? "Paul’s letters"
                  : index < 65
                    ? "General letters"
                    : "Prophecy";
}
