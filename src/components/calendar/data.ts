import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { calendarTaskDay, type CalendarEntry } from "@/lib/calendar-layout";
import { resolveDayEntry, updateEntryTodos } from "@/lib/day-entry";
import { setFocusDone } from "@/lib/focus-tasks";
import { isChecklistDone, type ChecklistItem } from "@/components/workspace/TodoChecklist";
type LinkedItem = ChecklistItem & { focus_event_id?: string | null };
export type TaskEntry = {
  id: string;
  template_id: string;
  entry_date: string;
  todo_items: ChecklistItem[] | null;
};
export type CalendarTask = {
  entryId: string;
  templateId: string;
  day: string;
  item: ChecklistItem;
};
export function useCalendarEntries(start: string, end: string, userId: string | null) {
  return useQuery({
    queryKey: ["calendar-entries", userId, start, end],
    enabled: !!userId,
    refetchOnMount: "always",
    queryFn: async () => {
      const all: CalendarEntry[] = [];
      let offset = 0;
      for (;;) {
        const { data, error } = await supabase
          .rpc("calendar_entry_days")
          .gte("entry_date", start)
          .lte("entry_date", end)
          .order("entry_date", { ascending: false })
          .range(offset, offset + 199);
        if (error) throw error;
        const rows = (data ?? []) as CalendarEntry[];
        all.push(...rows);
        if (!rows.length) break;
        offset += rows.length;
      }
      return all;
    },
  });
}
export function useCalendarTasks(userId: string | null) {
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ["notes-todos", userId],
    enabled: !!userId,
    refetchOnMount: "always",
    queryFn: async () => {
      const rows: TaskEntry[] = [];
      let offset = 0;
      for (;;) {
        const { data, error } = await supabase
          .from("devotional_entries")
          .select("id,template_id,entry_date,todo_items")
          .eq("user_id", userId!)
          .not("todo_items", "is", null)
          .order("id")
          .range(offset, offset + 199);
        if (error) throw error;
        const next = (data ?? []) as unknown as TaskEntry[];
        rows.push(...next);
        if (!next.length) break;
        offset += next.length;
      }
      return rows;
    },
  });
  const tasks: CalendarTask[] = (q.data ?? []).flatMap((e) =>
    (Array.isArray(e.todo_items) ? e.todo_items : [])
      .filter((i) => i?.text?.trim())
      .map((item) => ({
        entryId: e.id,
        templateId: e.template_id,
        day: calendarTaskDay(item, e.entry_date),
        item,
      })),
  );
  const refresh = async () => {
    await Promise.all([
      qc.invalidateQueries({ queryKey: ["notes-todos"] }),
      qc.invalidateQueries({ queryKey: ["dev-entries"] }),
      qc.invalidateQueries({ queryKey: ["calendar-entries"] }),
      qc.invalidateQueries({ queryKey: ["calendar-months"] }),
      qc.invalidateQueries({ queryKey: ["focus-done"] }),
    ]);
  };
  const patch = async (t: CalendarTask, p: Partial<ChecklistItem>) => {
    qc.setQueryData<TaskEntry[]>(["notes-todos", userId], (cur) =>
      (cur ?? []).map((e) =>
        e.id === t.entryId
          ? {
              ...e,
              todo_items: (e.todo_items ?? []).map((i) =>
                i.id === t.item.id ? { ...i, ...p } : i,
              ),
            }
          : e,
      ),
    );
    try {
      if (userId && (t.item as LinkedItem).focus_event_id && typeof p.done === "boolean")
        await setFocusDone(
          userId,
          (t.item as LinkedItem).focus_event_id!,
          t.day,
          t.item.text,
          p.done,
        );
      else
        await updateEntryTodos<ChecklistItem>(t.entryId, (items) =>
          items.map((i) => (i.id === t.item.id ? { ...i, ...p } : i)),
        );
      await refresh();
    } catch (error) {
      await q.refetch();
      throw error;
    }
  };
  const move = async (t: CalendarTask, day: string) => {
    if (!userId || day === t.day) return;
    const id = await resolveDayEntry(userId, t.templateId, day);
    if (!id) throw new Error("Could not resolve the day");
    await updateEntryTodos<ChecklistItem>(id, (items) => [
      ...items.filter((i) => i.id !== t.item.id),
      { ...t.item, due_date: day, written_on: t.item.written_on ?? t.day },
    ]);
    await updateEntryTodos<ChecklistItem>(t.entryId, (items) =>
      items.filter((i) => i.id !== t.item.id),
    );
    await refresh();
  };
  const remove = async (t: CalendarTask) => {
    await updateEntryTodos<ChecklistItem>(t.entryId, (items) =>
      items.filter((i) => i.id !== t.item.id),
    );
    await refresh();
  };
  const add = async (templateId: string, day: string, text: string) => {
    if (!userId) return;
    const id = await resolveDayEntry(userId, templateId, day);
    if (!id) throw new Error("Could not resolve the day");
    const item: ChecklistItem = {
      id: crypto.randomUUID(),
      text: text.trim(),
      done: false,
      status: "not_started",
      due_date: day,
      written_on: day,
    };
    await updateEntryTodos<ChecklistItem>(id, (items) => [...items, item]);
    await refresh();
  };
  return { q, tasks, patch, move, remove, add, refresh, done: isChecklistDone };
}
