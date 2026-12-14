/** Choose the section at the reading edge immediately below the sticky menu. */
export function sectionAtReadingEdge(
  sections: readonly { id: string; bottom: number }[],
  edge: number,
): string | undefined {
  return sections.find((section) => section.bottom > edge)?.id ?? sections.at(-1)?.id;
}