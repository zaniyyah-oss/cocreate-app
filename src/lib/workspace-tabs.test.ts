import { describe, expect, it } from 'vitest';
import { canCloseWorkspaceTab, nextWorkspaceTab } from './workspace-tabs';
describe('daily Workspace tab closing', () => {
  const pinned = { id: 'pinned', pinned: true };
  const a = { id: 'a' }, b = { id: 'b' }, c = { id: 'c' };
  it('selects the next open note', () => expect(nextWorkspaceTab([pinned,a,b,c], 'b')).toBe('c'));
  it('selects the previous open note when there is no next', () => expect(nextWorkspaceTab([pinned,a,b], 'b')).toBe('a'));
  it('falls back to the first pinned note', () => expect(nextWorkspaceTab([pinned,a], 'a')).toBe('pinned'));
  it('requires unpinning before closing', () => expect(canCloseWorkspaceTab(pinned,[pinned,a])).toBe(false));
  it('does not close the only remaining note', () => expect(canCloseWorkspaceTab(a,[a])).toBe(false));
  it('allows closing an unpinned note with another tab', () => expect(canCloseWorkspaceTab(a,[pinned,a])).toBe(true));
});
