import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { RichTextField } from "@/components/RichTextField";
import { DeleteConfirmModal } from "@/components/DeleteConfirmModal";
import { GhostRow } from "@/components/workspace/GhostRow";
import { ghostText } from "@/lib/prayer-list";

export type ChecklistItem = {
  id: string;
  text: string;
  done: boolean;
  due_date?: string | null;
  status?: "not_started" | "in_progress" | "done";
  details?: string | null;
  written_on?: string | null;
  recurring_id?: string | null;
};

const CSS = `
.tdc-list{display:flex;flex-direction:column;gap:2px;margin-top:4px;}
.tdc-row{display:flex;align-items:flex-start;gap:10px;padding:6px 2px;border-radius:8px;}
.tdc-row:hover{background:color-mix(in srgb, var(--foreground) 3%, transparent);}
.tdc-check{appearance:none;flex-shrink:0;width:18px;height:18px;margin:2px 0 0;padding:0;box-sizing:border-box;border:1.5px solid var(--muted-foreground);border-radius:5px;background:transparent center / 12px 12px no-repeat;cursor:pointer;transition:background-color .15s ease,border-color .15s ease;}
.tdc-check:checked{background-color:var(--sec-todo);border-color:var(--sec-todo);background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23181A4D' stroke-width='3' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M5 12.5l4.5 4.5L19 7.5'/%3E%3C/svg%3E");}
.tdc-check:focus-visible{outline:2px solid var(--ring);outline-offset:2px;}
@media (prefers-reduced-motion:reduce){.tdc-check{transition:none;}}
.tdc-text{flex:1;min-width:0;border:none;background:transparent;font-family:var(--font-body);font-size:14px;color:var(--foreground);line-height:1.45;outline:none;padding:0;resize:none;overflow:hidden;}
.tdc-row.selected{background:color-mix(in srgb, #F3F6DC var(--pastel-mix), var(--card));}
.tdc-textbtn{text-align:left;cursor:pointer;}
.tds-inline{position:relative;display:flex;flex-direction:column;min-height:420px;font-family:var(--font-body);}
.tdc-row.done .tdc-text{text-decoration:line-through;color:var(--muted-foreground);}
.tdc-rep{flex-shrink:0;color:var(--muted-foreground);margin-top:3px;display:inline-flex;}
.tdc-more{flex-shrink:0;background:none;border:none;color:var(--foreground);opacity:0.55;cursor:pointer;font-size:16px;line-height:1;padding:2px 6px;border-radius:6px;}
.tdc-more:hover{opacity:1;background:color-mix(in srgb, var(--foreground) 6%, transparent);}
.tdc-add{display:flex;align-items:center;gap:10px;padding:6px 2px;}
.tdc-add input{flex:1;border:none;background:transparent;font-family:var(--font-body);font-size:14px;outline:none;color:var(--foreground);}
.tdc-add input::placeholder{color:var(--muted-foreground);}

.tds-ov{position:fixed;inset:0;background:rgba(24,26,77,0.4);z-index:700;}
.tds-panel{position:fixed;left:0;right:0;bottom:0;height:90vh;background:var(--card);border-radius:20px 20px 0 0;box-shadow:0 -10px 40px rgba(0,0,0,0.2);display:flex;flex-direction:column;font-family:var(--font-body);z-index:701;}
.tds-grab{width:40px;height:5px;border-radius:99px;background:color-mix(in srgb, var(--foreground) 18%, transparent);margin:10px auto 0;flex-shrink:0;}
@media (min-width:1024px){
  .tds-panel{left:auto;top:0;bottom:0;right:0;width:520px;height:auto;border-radius:0;box-shadow:-10px 0 40px rgba(0,0,0,0.18);}
  .tds-grab{display:none;}
}
.tds-x{position:absolute;top:14px;right:14px;width:34px;height:34px;border-radius:50%;border:none;background:var(--muted);color:var(--foreground);font-size:15px;cursor:pointer;}
.tds-body{flex:1;overflow-y:auto;padding:22px 22px 28px;display:flex;flex-direction:column;gap:20px;}
.tds-titlerow{display:flex;gap:12px;align-items:flex-start;padding-right:40px;}
.tds-titlerow input[type=checkbox]{width:24px;height:24px;flex-shrink:0;accent-color:var(--foreground);margin-top:3px;cursor:pointer;}
.tds-title{flex:1;border:none;outline:none;font-family:inherit;font-size:19px;font-weight:600;color:var(--foreground);resize:none;background:transparent;line-height:1.35;}
.tds-title.done{text-decoration:line-through;color:var(--muted-foreground);}
.tds-lbl{font-size:11px;font-weight:700;letter-spacing:0.12em;text-transform:uppercase;color:var(--muted-foreground);margin-bottom:8px;}
.tds-chips{display:flex;gap:8px;flex-wrap:wrap;align-items:center;}
.tds-chip{border:1px solid var(--border);background:var(--card);color:var(--foreground);border-radius:999px;padding:7px 13px;font-family:inherit;font-size:13px;font-weight:600;cursor:pointer;}
.tds-chip.on{background:var(--primary);color:var(--primary-foreground);border-color:var(--foreground);}
.tds-chip input{border:none;font-family:inherit;font-size:13px;color:var(--foreground);background:transparent;outline:none;}
.tds-row{display:flex;justify-content:space-between;align-items:center;font-size:14px;color:var(--foreground);padding:10px 0;border-top:1px solid var(--border);}
.tds-row a,.tds-link{color:var(--foreground);font-weight:600;font-size:13px;background:none;border:none;cursor:pointer;font-family:inherit;text-decoration:underline;padding:0;}
.tds-del{margin-top:auto;background:none;border:none;color:#D93025;font-family:inherit;font-weight:600;font-size:14px;cursor:pointer;text-align:left;padding:8px 0;}
`;

const RepeatIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-label="Repeats">
    <path d="M17 2l4 4-4 4" /><path d="M3 11V9a3 3 0 0 1 3-3h15" /><path d="M7 22l-4-4 4-4" /><path d="M21 13v2a3 3 0 0 1-3 3H3" />
  </svg>
);

export function addDaysISO(iso: string, n: number) {
  const d = new Date(`${iso}T12:00:00`);
  d.setDate(d.getDate() + n);
  const p = (x: number) => String(x).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

function AutoText({ value, onChange, className, done, onEnter }: { value: string; onChange: (v: string) => void; className: string; done?: boolean; onEnter?: () => void }) {
  const ref = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, [value]);
  return (
    <textarea
      ref={ref}
      rows={1}
      className={`${className}${done ? " done" : ""}`}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && onEnter) { e.preventDefault(); onEnter(); } }}
    />
  );
}

export function TodoChecklist({
  items,
  selectedDate,
  todayISO,
  onUpdate,
  onAdd,
  onRemove,
  onMove,
  onGoToDate,
}: {
  items: ChecklistItem[];
  selectedDate: string;
  todayISO: string;
  onUpdate: (idx: number, patch: Partial<ChecklistItem>) => void;
  onAdd: (text: string) => void;
  onRemove: (idx: number) => void;
  onMove: (idx: number, date: string) => void;
  onGoToDate: (date: string) => void;
}) {
  const [openId, setOpenId] = useState<string | null>(null);
  const openIdx = items.findIndex((i) => i.id === openId);
  const open = openIdx >= 0 ? items[openIdx] : null;

  return (
    <div className="tdc">
      <style dangerouslySetInnerHTML={{ __html: CSS }} />
      <div className="tdc-list">
        {items.map((it, idx) => (
          <ChecklistRow key={it.id} item={it} readOnlyText={!!it.recurring_id} onUpdate={(p) => onUpdate(idx, p)} onMore={() => setOpenId(it.id)} />
        ))}
        <GhostRow label={ghostText("todo", selectedDate, items.length)} ariaLabel="Add a to-do" onAdd={onAdd} />
      </div>

      {open && (
        <TaskDetailsSheet
          item={open}
          day={selectedDate}
          todayISO={todayISO}
          onClose={() => setOpenId(null)}
          onUpdate={(p) => onUpdate(openIdx, p)}
          onMove={(d) => onMove(openIdx, d)}
          onRemove={() => onRemove(openIdx)}
          onGoToDate={onGoToDate}
        />
      )}
    </div>
  );
}

export const isChecklistDone = (it: ChecklistItem) => (it.status ? it.status === "done" : it.done);

/** One checklist row: checkbox, editable text, repeat icon, ⋯ button. */
export function ChecklistRow({ item, onUpdate, onMore, selected, readOnlyText }: {
  item: ChecklistItem;
  onUpdate: (patch: Partial<ChecklistItem>) => void;
  onMore: () => void;
  selected?: boolean;
  readOnlyText?: boolean;
}) {
  const done = isChecklistDone(item);
  return (
    <div className={`tdc-row${done ? " done" : ""}${selected ? " selected" : ""}`}>
      <style dangerouslySetInnerHTML={{ __html: CSS }} />
      <input type="checkbox" className="tdc-check" checked={done} onChange={(e) => onUpdate({ done: e.target.checked, status: e.target.checked ? "done" : "not_started" })} aria-label={done ? "Mark not done" : "Mark done"} />
      {readOnlyText
        ? <button type="button" className="tdc-text tdc-textbtn" onClick={onMore}>{item.text || "Untitled to-do"}</button>
        : <AutoText className="tdc-text" value={item.text} onChange={(v) => onUpdate({ text: v })} />}
      {item.recurring_id && <span className="tdc-rep"><RepeatIcon /></span>}
      <button type="button" className="tdc-more" onClick={onMore} aria-label="Task details">⋯</button>
    </div>
  );
}

type DetailsProps = {
  item: ChecklistItem;
  /** The day the to-do currently sits on. */
  day: string;
  todayISO: string;
  onClose: () => void;
  onUpdate: (patch: Partial<ChecklistItem>) => void;
  onMove: (date: string) => void;
  onRemove: () => void;
  onGoToDate: (date: string) => void;
};

/** The details content (title, Details, Day, Repeats, Written on, Delete). */
export function TaskDetailsBody({ item, day, todayISO, onClose, onUpdate, onMove, onRemove, onGoToDate }: DetailsProps) {
  const [confirmDel, setConfirmDel] = useState(false);
  const [pickDate, setPickDate] = useState(false);
  const done = isChecklistDone(item);
  const tomorrow = addDaysISO(todayISO, 1);
  const nextWeek = addDaysISO(todayISO, 7);
  const moveTo = (date: string) => {
    setPickDate(false);
    if (date === day) return;
    onMove(date);
    onClose();
  };
  const written = item.written_on ?? day;
  const writtenLabel = new Date(`${written}T12:00:00`).toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });
  const isRecur = !!item.recurring_id;
  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: CSS }} />
      <button type="button" className="tds-x" onClick={onClose} aria-label="Close">✕</button>
      <div className="tds-body">
        <div className="tds-titlerow">
          <input type="checkbox" checked={done} onChange={(e) => onUpdate({ done: e.target.checked, status: e.target.checked ? "done" : "not_started" })} aria-label="Done" />
          {isRecur
            ? <div className={`tds-title${done ? " done" : ""}`}>{item.text}</div>
            : <AutoText className="tds-title" done={done} value={item.text} onChange={(v) => onUpdate({ text: v })} />}
        </div>
        {!isRecur && (
          <div>
            <div className="tds-lbl">Details</div>
            <RichTextField
              key={item.id}
              className="de-textarea short"
              placeholder="Notes, next steps, who's involved…"
              value={item.details ?? ""}
              onChange={(html) => onUpdate({ details: html })}
            />
          </div>
        )}
        <div>
          <div className="tds-lbl">Day</div>
          <div className="tds-chips">
            <button type="button" className={`tds-chip${day === todayISO ? " on" : ""}`} onClick={() => moveTo(todayISO)}>Today</button>
            <button type="button" className={`tds-chip${day === tomorrow ? " on" : ""}`} onClick={() => moveTo(tomorrow)}>Tomorrow</button>
            <button type="button" className={`tds-chip${day === nextWeek ? " on" : ""}`} onClick={() => moveTo(nextWeek)}>Next week</button>
            {pickDate ? (
              <span className="tds-chip"><input type="date" autoFocus defaultValue={day} onChange={(e) => e.target.value && moveTo(e.target.value)} /></span>
            ) : (
              <button type="button" className={`tds-chip${![todayISO, tomorrow, nextWeek].includes(day) ? " on" : ""}`} onClick={() => setPickDate(true)}>Pick a date</button>
            )}
          </div>
        </div>
        <div>
          <div className="tds-row">
            <span>Repeats</span>
            <a href="/calendar">{item.recurring_id ? "Edit in Calendar" : "Doesn't repeat · set up in Calendar"}</a>
          </div>
          {!isRecur && (
            <div className="tds-row">
              <span>Written on</span>
              <button type="button" className="tds-link" onClick={() => { onClose(); onGoToDate(written); }}>{writtenLabel}</button>
            </div>
          )}
        </div>
        <button type="button" className="tds-del" onClick={() => setConfirmDel(true)}>{isRecur ? "Remove this occurrence" : "Delete to-do"}</button>
      </div>
      <DeleteConfirmModal
        open={confirmDel}
        title={isRecur ? "Remove just this one?" : "Delete this to-do?"}
        message={isRecur
          ? "Only this occurrence is removed. The recurring task stays and future ones still show up."
          : "This to-do and its details will be removed. This can't be undone."}
        onCancel={() => setConfirmDel(false)}
        onConfirm={() => { onRemove(); setConfirmDel(false); onClose(); }}
      />
    </>
  );
}

/** Mobile bottom sheet / desktop right-side panel over a dimmed page. */
export function TaskDetailsSheet(props: DetailsProps) {
  const { onClose } = props;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !document.querySelector("[data-delete-confirm-open]")) onClose();
    };
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => { window.removeEventListener("keydown", onKey); document.body.style.overflow = prev; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  if (typeof document === "undefined") return null;
  return createPortal(
    <>
      <style dangerouslySetInnerHTML={{ __html: CSS }} />
      <div className="tds-ov" onClick={onClose} />
      <div className="tds-panel" role="dialog" aria-label="To-do details">
        <div className="tds-grab" />
        <TaskDetailsBody {...props} />
      </div>
    </>,
    document.body,
  );
}

/** Same content rendered in-place (e.g. the Notes page's right-hand panel). */
export function TaskDetailsInline(props: DetailsProps) {
  return (
    <div className="tds-inline" role="region" aria-label="To-do details">
      <TaskDetailsBody {...props} />
    </div>
  );
}
