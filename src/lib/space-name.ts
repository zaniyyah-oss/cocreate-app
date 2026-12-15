/** Rules for the desktop sidebar's personal card: first name only, and a space name/tagline the person can change. */
export const DEFAULT_SPACE_NAME = "planner";
export const DEFAULT_SPACE_TAGLINE = "Your space to reflect and create";
export const SPACE_NAME_MAX = 24;
export const SPACE_TAGLINE_MAX = 80;

export function firstName(name?: string | null): string {
  return (name ?? "").trim().split(/\s+/)[0] ?? "";
}

/** Trimmed value to store, or null when empty so the default shows again. */
export function cleanSpaceText(value: string, max: number): string | null {
  const v = value.replace(/\s+/g, " ").trim().slice(0, max).trim();
  return v || null;
}

export function spaceTitle(name?: string | null, spaceName?: string | null): string {
  const space = spaceName?.trim() || DEFAULT_SPACE_NAME;
  const first = firstName(name);
  return first ? `${first}’s ${space}` : `Your ${space}`;
}

export function spaceTagline(tagline?: string | null): string {
  return tagline?.trim() || DEFAULT_SPACE_TAGLINE;
}
