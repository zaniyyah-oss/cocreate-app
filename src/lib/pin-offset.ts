/**
 * Top offset for a bar pinned under the phone's status bar.
 *
 * `inset` is the reported safe-area top. When the page already starts below the
 * status bar (the window is shorter than the screen by about that inset), the
 * inset is not applied again; only a page drawn underneath the status bar needs it.
 */
export function pinOffset(inset: number, screenHeight: number, windowHeight: number): number {
  if (!(inset > 0)) return 0;
  const alreadyInset = screenHeight - windowHeight >= inset - 4;
  return alreadyInset ? 0 : inset;
}
