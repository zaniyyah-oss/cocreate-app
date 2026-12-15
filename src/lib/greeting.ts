/** Workspace greeting by the user's local hour: morning 5–11, afternoon 12–16, evening otherwise. */
export function greetingFor(hour: number, name?: string | null): string {
  const base = hour >= 5 && hour < 12 ? "Good morning" : hour >= 12 && hour < 17 ? "Good afternoon" : "Good evening";
  const first = (name ?? "").trim().split(/\s+/)[0] ?? "";
  return first ? `${base}, ${first}` : base;
}
