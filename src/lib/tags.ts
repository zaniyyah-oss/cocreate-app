export function normalizeTag(value: string): string {
  return value.trim().replace(/^#+/, "").toLowerCase();
}

// Saved colors are presentation data, not a registry of active tags.
export function activeTags(stored: string[], selected: string[], removed: string[] = []): string[] {
  const hidden = new Set(removed.map(normalizeTag));
  return [...new Set([...stored, ...selected].map(normalizeTag))]
    .filter((tag) => tag.length > 0 && !hidden.has(tag)).sort();
}