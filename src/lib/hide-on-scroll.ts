/**
 * Hide-on-scroll rule for the focus top bar.
 *
 * - at the very top of the content the bar always shows
 * - any upward scroll brings it back
 * - scrolling down more than HIDE_AFTER px from where it last (re)appeared hides it
 */
export const HIDE_AFTER = 12;

export type BarState = { hidden: boolean; anchor: number; last: number };

export const BAR_START: BarState = { hidden: false, anchor: 0, last: 0 };

export function nextBarState(s: BarState, y: number): BarState {
  if (y <= 0) return { hidden: false, anchor: 0, last: 0 };
  if (y < s.last) return { hidden: false, anchor: y, last: y };
  if (!s.hidden && y - s.anchor > HIDE_AFTER) return { hidden: true, anchor: y, last: y };
  return { hidden: s.hidden, anchor: s.anchor, last: y };
}
