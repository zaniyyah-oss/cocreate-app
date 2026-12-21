type Completable = { done: boolean; status?: string };

export const isChecklistDone = (item: Completable) =>
  item.status ? item.status === "done" : item.done;

/** Presentation only: retain source indexes so editing a sorted row targets the same task. */
export function orderedChecklist<T extends Completable>(items: readonly T[]) {
  return items.map((item, index) => ({ item, index }))
    .sort((a, b) => Number(isChecklistDone(a.item)) - Number(isChecklistDone(b.item)) || a.index - b.index);
}