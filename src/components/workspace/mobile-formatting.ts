/** Layout-viewport coordinates for a bar at the visual viewport's lower edge. */
export function formattingBarPosition(viewport: { offsetTop: number; offsetLeft: number; height: number; width: number }, barHeight: number) {
  return {
    top: Math.max(viewport.offsetTop, viewport.offsetTop + viewport.height - barHeight),
    left: viewport.offsetLeft,
    width: viewport.width,
  };
}

export function showSelectionFormatting(phone: boolean, barVisible: boolean, selected: boolean) {
  return selected && !(phone && barVisible);
}
