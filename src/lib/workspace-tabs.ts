/** Choose a remaining document without ever deleting its content. */
export function nextWorkspaceTab<T extends { id: string; pinned?: boolean }>(tabs: T[], closingId: string): string | null {
  const index = tabs.findIndex((tab) => tab.id === closingId);
  return tabs.slice(index + 1).find((tab) => !tab.pinned)?.id
    ?? tabs.slice(0, index).reverse().find((tab) => !tab.pinned)?.id
    ?? tabs.find((tab) => tab.id !== closingId && tab.pinned)?.id
    ?? null;
}
export function canCloseWorkspaceTab<T extends { id: string; pinned?: boolean }>(tab: T, tabs: T[]): boolean {
  return !tab.pinned && tabs.length > 1;
}
