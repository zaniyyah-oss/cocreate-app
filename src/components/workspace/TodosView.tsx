import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { Link } from "@tanstack/react-router";
import { DeleteConfirmModal } from "@/components/DeleteConfirmModal";
import { weekDays, taskPeriod } from "@/lib/library-layout";
import { toast } from "sonner";
import { resolveDayEntry, updateEntryTodos } from "@/lib/day-entry";
import {
  ChecklistRow,
  TaskDetailsInline,
  TaskDetailsSheet,
  isChecklistDone,
  addDaysISO,
  type ChecklistItem,
} from "@/components/workspace/TodoChecklist";

type Row = { entryId: string; templateId: string; day: string; item: ChecklistItem };
type EntryRow = {
  id: string;
  template_id: string;
  entry_date: string;
  todo_items: ChecklistItem[] | null;
};

const localISO = (d = new Date()) => {
  const p = (x: number) => String(x).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};
const dayLabel = (iso: string, today: string) =>
  iso === today
    ? "Today"
    : new Date(`${iso}T12:00:00`).toLocaleDateString(undefined, {
        weekday: "long",
        month: "short",
        day: "numeric",
      });

const CSS = `
.td-filters{display:flex;gap:8px;margin:2px 0 18px;}
.td-group{margin-bottom:20px;}
.td-ghead{font-family:var(--font-heading);display:flex;align-items:center;justify-content:space-between;gap:10px;font-size:11.5px;font-weight:700;letter-spacing:0.12em;text-transform:uppercase;color:var(--muted-foreground);padding:0 2px 6px;border-bottom:1px solid var(--border);margin-bottom:4px;}
.td-ghead.overdue{color:var(--danger);}
.td-ghead.today{color:var(--foreground);}
.td-go{background:none;border:none;font-family:inherit;font-size:12px;font-weight:600;color:var(--foreground);cursor:pointer;letter-spacing:0;text-transform:none;padding:0;white-space:nowrap;}
.td-go:hover{text-decoration:underline;}
.td-donebox{border:1.5px dashed var(--border);border-radius:14px;margin-top:8px;}
.td-donebtn{width:100%;display:flex;justify-content:space-between;align-items:center;background:none;border:none;font-family:inherit;font-size:13px;font-weight:700;color:var(--foreground);cursor:pointer;padding:12px 14px;}
.td-donebody{padding:0 12px 10px;}
.td-empty{padding:26px 4px;color:var(--muted-foreground);font-size:13px;line-height:1.55;}
.td-add{display:flex;align-items:center;gap:10px;background:var(--card);border:1px solid var(--border);border-radius:12px;padding:10px 14px;margin-bottom:18px;}
.td-add .plus{color:var(--muted-foreground);font-size:16px;}
.td-add input{flex:1;border:none;outline:none;background:transparent;font-family:var(--font-body);font-size:14px;color:var(--foreground);}
`;

export type TodosViewHandle = {
  focusAdd: (date?: string) => void;
  openTask: (id: string) => void;
  closeTask: () => void;
};

export const TodosView = forwardRef<
  TodosViewHandle,
  {
    userId: string;
    search: string;
    /** The page's right-hand column on desktop; details are portaled into it. */
    detailTarget: HTMLElement | null;
    layout?: "week" | "planner";
    embedded?: boolean;
    onTaskOpen?: (item: { id: string; text: string }) => void;
    onTaskClose?: () => void;
  }
>(function TodosView(
  { userId, search, detailTarget, layout, embedded = false, onTaskOpen, onTaskClose },
  ref,
) {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const today = localISO();
  const key = ["notes-todos", userId];
  const [filter, setFilter] = useState<"open" | "done">("open");
  const [doneOpen, setDoneOpen] = useState(false);
  const [selId, setSelId] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [addDate, setAddDate] = useState(today);
  const [weekOffset, setWeekOffset] = useState(0);
  const [selected, setSelected] = useState<string[]>([]);
  const [deleteRows, setDeleteRows] = useState<Row[]>([]);
  const [bulkDate, setBulkDate] = useState("");
  const [working, setWorking] = useState(false);
  const week = weekDays(today, weekOffset);

  const addRef = useRef<HTMLInputElement>(null);
  useImperativeHandle(ref, () => ({
    focusAdd: (date) => {
      setAddDate(date ?? today);
      addRef.current?.scrollIntoView({ block: "center" });
      addRef.current?.focus();
    },
    openTask: (id) => setSelId(id),
    closeTask: () => setSelId(null),
  }));

  const [wide, setWide] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 901px)");
    const on = () => setWide(mq.matches);
    on();
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);

  const defaultTplQ = useQuery({
    queryKey: ["platform-default-template-id"],
    queryFn: async () => {
      const { data } = await supabase
        .from("devotional_templates")
        .select("id")
        .eq("is_default" as any, true)
        .eq("status", "published")
        .maybeSingle();
      return (data?.id as string | undefined) ?? null;
    },
  });

  const q = useQuery({
    queryKey: key,
    refetchOnMount: "always",
    queryFn: async () => {
      const { data, error } = await supabase
        .from("devotional_entries")
        .select("id, template_id, entry_date, todo_items")
        .eq("user_id", userId)
        .not("todo_items", "is", null);
      if (error) throw error;
      return (data ?? []) as unknown as EntryRow[];
    },
  });

  const rows: Row[] = useMemo(() => {
    const out: Row[] = [];
    for (const e of q.data ?? []) {
      for (const it of Array.isArray(e.todo_items) ? e.todo_items : []) {
        if (!it || !(it.text ?? "").trim()) continue;
        out.push({ entryId: e.id, templateId: e.template_id, day: e.entry_date, item: it });
      }
    }
    return out;
  }, [q.data]);

  const needle = search.trim().toLowerCase();
  const matches = (r: Row) => !needle || r.item.text.toLowerCase().includes(needle);
  const open = rows.filter((r) => !isChecklistDone(r.item) && matches(r));
  const done = rows.filter((r) => isChecklistDone(r.item) && matches(r));
  const weekStart = addDaysISO(today, -6);
  const doneThisWeek = done.filter((r) => r.day >= weekStart && r.day <= today);

  const group = (list: Row[], asc: boolean) => {
    const m = new Map<string, Row[]>();
    for (const r of list) m.set(r.day, [...(m.get(r.day) ?? []), r]);
    return [...m.entries()].sort((a, b) =>
      asc ? a[0].localeCompare(b[0]) : b[0].localeCompare(a[0]),
    );
  };

  // ── writes: optimistic cache update + serialized write to the entry ──
  const patchCache = (fn: (rows: EntryRow[]) => EntryRow[]) =>
    qc.setQueryData<EntryRow[]>(key, (cur) => fn(cur ?? []));
  const invalidateDays = () => qc.invalidateQueries({ queryKey: ["dev-entries"] });

  const update = (r: Row, patch: Partial<ChecklistItem>) => {
    const apply = (items: ChecklistItem[]) =>
      items.map((i) => (i.id === r.item.id ? { ...i, ...patch } : i));
    patchCache((es) =>
      es.map((e) => (e.id === r.entryId ? { ...e, todo_items: apply(e.todo_items ?? []) } : e)),
    );
    updateEntryTodos<ChecklistItem>(r.entryId, apply).then(invalidateDays, (err) =>
      console.error("to-do save failed", err),
    );
  };
  const remove = async (r: Row) => {
    const apply = (items: ChecklistItem[]) => items.filter((i) => i.id !== r.item.id);
    try {
      await updateEntryTodos<ChecklistItem>(r.entryId, apply);
      patchCache((es) =>
        es.map((e) => (e.id === r.entryId ? { ...e, todo_items: apply(e.todo_items ?? []) } : e)),
      );
      if (selId === r.item.id) setSelId(null);
      invalidateDays();
    } catch (error) {
      toast.error("Could not delete this to-do. Please try again.");
    }
  };
  const move = async (r: Row, date: string) => {
    if (date === r.day) return;
    const targetId = await resolveDayEntry(userId, r.templateId, date);
    if (!targetId) return;
    const moved: ChecklistItem = {
      ...r.item,
      due_date: date,
      written_on: r.item.written_on ?? r.day,
    };
    await updateEntryTodos<ChecklistItem>(targetId, (items) => [
      ...items.filter((i) => i.id !== moved.id),
      moved,
    ]);
    await updateEntryTodos<ChecklistItem>(r.entryId, (items) =>
      items.filter((i) => i.id !== r.item.id),
    );
    await q.refetch();
    invalidateDays();
  };
  const addToday = async (text: string) => {
    const tpl = defaultTplQ.data;
    if (!tpl) return;
    const entryId = await resolveDayEntry(userId, tpl, addDate);
    if (!entryId) return;
    const item: ChecklistItem = {
      id: crypto.randomUUID(),
      text,
      done: false,
      status: "not_started",
      due_date: addDate,
      written_on: today,
    };
    await qc.cancelQueries({queryKey:key});
    patchCache((es) =>
      es.some((e) => e.id === entryId)
        ? es.map((e) =>
            e.id === entryId ? { ...e, todo_items: [...(e.todo_items ?? []), item] } : e,
          )
        : [...es, { id: entryId, template_id: tpl, entry_date: addDate, todo_items: [item] }],
    );
    try {await updateEntryTodos<ChecklistItem>(entryId, (items) => [...items.filter(i=>i.id!==item.id), item]);await q.refetch();invalidateDays();}
    catch(error){toast.error("Could not add this to-do. Please try again.");await q.refetch();}
  };
  const commitDraft = () => {
    const t = draft.trim();
    if (!t) return;
    setDraft("");
    void addToday(t);
  };

  const goToDay = (templateId: string, date: string) =>
    navigate({ to: "/devotionals/$id", params: { id: templateId }, search: { date } as any });

  const sel = rows.find((r) => r.item.id === selId) ?? null;
  const detailProps = sel
    ? {
        item: sel.item,
        day: sel.day,
        todayISO: today,
        onClose: () => {
          setSelId(null);
          onTaskClose?.();
        },
        onUpdate: (p: Partial<ChecklistItem>) => update(sel, p),
        onMove: (d: string) => {
          void move(sel, d);
        },
        onRemove: () => remove(sel),
        onGoToDate: (d: string) => goToDay(sel.templateId, d),
      }
    : null;

  const renderGroups = (groups: [string, Row[]][]) =>
    groups.map(([day, list]) => (
      <div className="td-group" key={day}>
        <div className={`td-ghead${day < today ? " overdue" : ""}${day === today ? " today" : ""}`}>
          <span>{dayLabel(day, today)}</span>
          <button type="button" className="td-go" onClick={() => goToDay(list[0].templateId, day)}>
            Go to day →
          </button>
        </div>
        {list.map((r) => (
          <ChecklistRow
            key={`${r.entryId}-${r.item.id}`}
            item={r.item}
            readOnlyText
            selected={wide && selId === r.item.id}
            onUpdate={(p) => update(r, p)}
            onMore={() => {
              setSelId(r.item.id);
              onTaskOpen?.(r.item);
            }}
          />
        ))}
      </div>
    ));

  const openTask = (r: Row) => {
    setSelId(r.item.id);
    onTaskOpen?.(r.item);
  };
  const older = open.filter((r) => taskPeriod(r.day, week) === "earlier");
  const bulk = async (date?: string) => {
    setWorking(true);
    try {
      for (const r of older.filter((r) => selected.includes(r.item.id))) {
        if (date) await move(r, date);
        else remove(r);
      }
      setSelected([]);
    } catch (e) {
      toast.error("Could not update these to-dos. Please try again.");
    } finally {
      setWorking(false);
    }
  };
  const details =
    detailProps && (embedded || wide) && detailTarget ? (
      createPortal(<TaskDetailsInline key={sel!.item.id} {...detailProps} />, detailTarget)
    ) : !embedded && !wide && detailProps ? (
      <TaskDetailsSheet key={sel!.item.id} {...detailProps} />
    ) : null;
  const confirmation = (
    <DeleteConfirmModal
      open={deleteRows.length > 0}
      title={deleteRows.length > 1 ? "Delete selected to-dos?" : "Delete this to-do?"}
      message="This permanently removes the selected to-do items. This cannot be undone."
      busy={working}
      onCancel={() => setDeleteRows([])}
      onConfirm={async () => {
        setWorking(true);
        try {
          for (const r of deleteRows) {
            const apply = (items: ChecklistItem[]) => items.filter((i) => i.id !== r.item.id);
            await updateEntryTodos<ChecklistItem>(r.entryId, apply);
          }
          setDeleteRows([]);
          setSelected([]);
          await q.refetch();
          invalidateDays();
          if (sel && deleteRows.some((r) => r.item.id === sel.item.id)) {
            setSelId(null);
            onTaskClose?.();
          }
        } catch (e) {
          toast.error("Could not delete the to-dos. Please try again.");
        } finally {
          setWorking(false);
        }
      }}
    />
  );
  const addInput = (
    <div className="td-add">
      <span className="plus">+</span>
      <input
        ref={addRef}
        disabled={!defaultTplQ.data}
        aria-label="Add a to-do"
        placeholder={
          addDate === today
            ? "Add a to-do for today"
            : `Add a to-do for ${dayLabel(addDate, today)}`
        }
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            commitDraft();
          }
        }}
        onBlur={commitDraft}
      />
    </div>
  );
  const decisionRow = (r: Row, selection = false) => (
    <div className="lib-todo-row" key={`${r.entryId}-${r.item.id}`}>
      <input
        type="checkbox"
        aria-label={selection ? `Select ${r.item.text}` : `Mark ${r.item.text} as done`}
        checked={selection ? selected.includes(r.item.id) : isChecklistDone(r.item)}
        onChange={(e) =>
          selection
            ? setSelected((cur) =>
                e.target.checked ? [...cur, r.item.id] : cur.filter((id) => id !== r.item.id),
              )
            : update(r, {
                done: e.target.checked,
                status: e.target.checked ? "done" : "not_started",
              })
        }
      />
      <span className="text">
        <button
          className="lib-link"
          style={{ fontWeight: 400, textAlign: "left", fontSize: 12 }}
          onClick={() => openTask(r)}
        >
          {r.item.text}
        </button>
        <div className="lib-date" style={{ color: "var(--lib-rust)" }}>
          from {dayLabel(r.item.written_on ?? r.day, today)}
        </div>
      </span>
      <button
        className="lib-btn"
        disabled={working}
        onClick={() =>
          void move(r, selection ? (week.includes(today) ? today : week[0]) : today).catch(() =>
            toast.error("Could not move this to-do."),
          )
        }
      >
        {selection ? "This week" : "Move to today"}
      </button>
      <button
        className="lib-btn"
        aria-label={`Delete ${r.item.text}`}
        onClick={() => setDeleteRows([r])}
      >
        ×
      </button>
    </div>
  );
  if (layout === "week")
    return (
      <div className="lib-card lib-week-panel">
        <style>{CSS}</style>
        <div className="lib-sectionhead">
          <div className="lib-label">This week</div>
          <Link to="/notes/todos" className="lib-link">
            All to-dos →
          </Link>
        </div>
        {open.some((r) => r.day < today) && (
          <div className="lib-rust" style={{ marginBottom: 12 }}>
            {open.length} open to-dos, some from earlier days{" "}
            <Link
              to="/notes/todos"
              className="lib-btn"
              style={{ fontSize: 10, minHeight: 24, marginLeft: 5 }}
            >
              Tidy up
            </Link>
          </div>
        )}
        <div className="lib-label" style={{ marginBottom: 8 }}>
          Today · {dayLabel(today, "")}
        </div>
        {addInput}
        <div className="lib-week-scroll">
          {q.isLoading ? (
            <p className="lib-date">Loading to-dos…</p>
          ) : (
            <>
              {open
                .filter((r) => r.day === today)
                .map((r) => (
                  <ChecklistRow
                    key={r.item.id}
                    item={r.item}
                    readOnlyText
                    onUpdate={(p) => update(r, p)}
                    onMore={() => openTask(r)}
                  />
                ))}
              <div className="lib-label" style={{ margin: "14px 0 6px" }}>
                Carried over · scroll for more
              </div>
              {open.filter((r) => r.day < today).map((r) => decisionRow(r))}
              {!open.length && <p className="lib-date">Nothing open. Add a to-do for today.</p>}
            </>
          )}
        </div>
        {details}
        {confirmation}
      </div>
    );
  if (layout === "planner")
    return (
      <div className="td-wrap">
        <style>
          {CSS +
            `
  .td-weekgrid{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:7px;margin:14px 0 28px}.td-day{border:1px solid var(--border);border-radius:12px;padding:10px;min-height:170px;background:var(--card)}.td-day.today{border:2px solid var(--foreground)}.td-day h3{font-size:12px;margin:0 0 12px}.td-day button.task{display:block;width:100%;border:0;background:var(--lib-lav);color:var(--foreground);font:11px var(--font-body);text-align:left;padding:7px;border-radius:6px;margin:5px 0;cursor:pointer;overflow-wrap:anywhere}.td-day .add{background:none;border:1px dashed var(--border);color:var(--muted-foreground);font:11px var(--font-body);padding:6px;width:100%;border-radius:7px;cursor:pointer}.td-plancols{display:grid;grid-template-columns:minmax(0,1fr) minmax(260px,.65fr);gap:24px}@media(max-width:1000px){.td-plancols{grid-template-columns:1fr}.td-weekgrid{grid-template-columns:repeat(4,minmax(0,1fr))}}@media(max-width:600px){.td-weekgrid{grid-template-columns:repeat(2,minmax(0,1fr))}}
  `}
        </style>
        <div className="lib-sectionhead">
          <div className="lib-toggle">
            <button className={filter === "open" ? "active" : ""} onClick={() => setFilter("open")}>
              Open · {open.length}
            </button>
            <button className={filter === "done" ? "active" : ""} onClick={() => setFilter("done")}>
              Done
            </button>
          </div>
          <button className="lib-btn primary" onClick={() => addRef.current?.focus()}>
            + To-do
          </button>
        </div>
        {addInput}
        <div className="lib-sectionhead">
          <div className="lib-label">
            The week ahead · {dayLabel(week[0], "")} – {dayLabel(week[6], "")}
          </div>
          <div className="lib-actions">
            <button className="lib-btn" onClick={() => setWeekOffset((o) => o - 1)}>
              ‹ Prev
            </button>
            <button className="lib-btn" onClick={() => setWeekOffset((o) => o + 1)}>
              Next ›
            </button>
          </div>
        </div>
        <div className="td-weekgrid">
          {week.map((day) => (
            <section className={`td-day${day === today ? " today" : ""}`} key={day}>
              <h3>
                {new Date(`${day}T12:00:00`).toLocaleDateString(undefined, {
                  weekday: "short",
                  day: "numeric",
                })}
              </h3>
              {(filter === "open" ? open : done)
                .filter((r) => r.day === day)
                .map((r) => (
                  <button className="task" key={r.item.id} onClick={() => openTask(r)}>
                    {r.item.text}
                  </button>
                ))}
              <button
                className="add"
                onClick={() => {
                  setAddDate(day);
                  addRef.current?.focus();
                }}
              >
                + Add
              </button>
            </section>
          ))}
        </div>
        <div className="lib-group" style={{ color: "var(--lib-rust)" }}>
          Needs a decision · from earlier weeks
        </div>
        <p className="lib-date">Move each one into this week, give it a date, or let it go.</p>
        <div className="lib-actions" style={{ marginBottom: 14 }}>
          <button
            className="lib-btn primary"
            disabled={!selected.length || working}
            onClick={() => bulk(week.includes(today) ? today : week[0])}
          >
            Move selected to this week
          </button>
          <label className="lib-btn">
            Pick a date
            <input
              type="date"
              aria-label="Move selected to date"
              value={bulkDate}
              onChange={(e) => setBulkDate(e.target.value)}
              style={{ width: 120, background: "transparent", color: "inherit", border: 0 }}
            />
          </label>
          <button
            className="lib-btn"
            disabled={!selected.length || !bulkDate || working}
            onClick={() => bulk(bulkDate)}
          >
            Move to date
          </button>
          <button
            className="lib-btn"
            style={{ color: "var(--lib-rust)" }}
            disabled={!selected.length || working}
            onClick={() => setDeleteRows(older.filter((r) => selected.includes(r.item.id)))}
          >
            Delete selected
          </button>
        </div>
        <label className="lib-date">
          <input
            type="checkbox"
            checked={!!older.length && selected.length === older.length}
            onChange={(e) => setSelected(e.target.checked ? older.map((r) => r.item.id) : [])}
          />{" "}
          Select all {older.length}
        </label>
        {filter === "open"
          ? older.map((r) => decisionRow(r, true))
          : renderGroups(
              group(
                done.filter((r) => !week.includes(r.day)),
                false,
              ),
            )}
        {open.filter((r) => r.day > week[6]).length > 0 && (
          <>
            <div className="lib-group">Later</div>
            {renderGroups(
              group(
                open.filter((r) => r.day > week[6]),
                true,
              ),
            )}
          </>
        )}
        {details}
        {confirmation}
      </div>
    );
  return (
    <div className="td-wrap">
      <style dangerouslySetInnerHTML={{ __html: CSS }} />
      <div className="td-filters">
        <button
          type="button"
          className={`nt-chip${filter === "open" ? " active" : ""}`}
          onClick={() => setFilter("open")}
        >
          Open ({open.length})
        </button>
        <button
          type="button"
          className={`nt-chip${filter === "done" ? " active" : ""}`}
          onClick={() => setFilter("done")}
        >
          Done
        </button>
      </div>
      {filter === "open" && addInput}
      {q.isLoading ? (
        <div className="td-empty">Loading…</div>
      ) : (
        renderGroups(group(filter === "open" ? open : done, filter === "open"))
      )}
      {details}
      {confirmation}
    </div>
  );
});
