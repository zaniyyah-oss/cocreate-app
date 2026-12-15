export function timeMinutes(t: string): number {
  const [h = 0, m = 0] = t.split(":").map(Number);
  return h * 60 + m;
}

export type PositionedEvent<T> = T & { _top: number; _height: number; _col: number; _cols: number };

export function layoutTimedEvents<T extends { start_time?: string | null; end_time?: string | null }>(events: T[], hourHeight = 56): PositionedEvent<T>[] {
  const startMin = 0;
  const endMin = 24 * 60;
  const items = events
    .filter(e => !!e.start_time)
    .map(e => {
      const s = timeMinutes(e.start_time!.slice(0, 5));
      const rawEnd = e.end_time ? timeMinutes(e.end_time.slice(0, 5)) : s + 60;
      const end = Math.max(rawEnd, s + 20);
      return { ev: e, s, end };
    })
    .filter(x => x.end > startMin && x.s < endMin)
    .sort((a, b) => a.s - b.s || a.end - b.end);

  const positioned: PositionedEvent<T>[] = [];
  let cluster: typeof items = [];
  let clusterEnd = -Infinity;

  const flush = () => {
    if (!cluster.length) return;
    const cols: number[] = [];
    const assigned: { item: typeof cluster[number]; col: number }[] = [];
    for (const it of cluster) {
      let col = cols.findIndex(endM => endM <= it.s);
      if (col === -1) { col = cols.length; cols.push(it.end); }
      else cols[col] = it.end;
      assigned.push({ item: it, col });
    }
    const totalCols = cols.length;
    for (const { item, col } of assigned) {
      const clampedS = Math.max(item.s, startMin);
      const clampedE = Math.min(item.end, endMin);
      positioned.push({
        ...item.ev,
        _top: ((clampedS - startMin) / 60) * hourHeight,
        _height: Math.max(28, ((clampedE - clampedS) / 60) * hourHeight),
        _col: col,
        _cols: totalCols,
      });
    }
    cluster = [];
    clusterEnd = -Infinity;
  };

  for (const it of items) {
    if (it.s >= clusterEnd) flush();
    cluster.push(it);
    clusterEnd = Math.max(clusterEnd, it.end);
  }
  flush();
  return positioned;
}

