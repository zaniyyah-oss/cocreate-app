import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { DeleteConfirmModal } from "@/components/DeleteConfirmModal";
import { GhostRow } from "@/components/workspace/GhostRow";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ghostText, prayerNotesHtml, setPrayerCovered, splitPrayers, type PrayerItem } from "@/lib/prayer-list";
import { isHearted, prayerCategoryChoices, savedFieldsFrom, type SavedPrayer } from "@/lib/saved-prayers";
import { createSavedPrayer, deleteSavedPrayer, savedPrayersKey, updateSavedPrayer, useSavedPrayers } from "@/lib/saved-prayers-data";
import { HeartIcon } from "@/components/workspace/SavedPrayers";
import { PrayerCategories } from "@/components/workspace/PrayerCategories";
import { addDaysISO } from "@/components/workspace/TodoChecklist";
import { RichTextField } from "@/components/RichTextField";

/* Ink used on the olive Pray color, same as the PRAY badge. */
const NAVY = "var(--accent-foreground)";

const CSS = `
.pr-list{display:flex;flex-direction:column;gap:2px;margin-top:4px;font-family:var(--font-body);}
.pr-row{display:flex;align-items:flex-start;gap:10px;padding:6px 2px;border-radius:8px;}
.pr-row:hover{background:color-mix(in srgb, var(--foreground) 3%, transparent);}
.pr-check{flex-shrink:0;width:18px;height:18px;margin-top:2px;padding:0;box-sizing:border-box;border:1.5px solid var(--muted-foreground);border-radius:5px;background:transparent;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;color:${NAVY};transition:background-color .15s ease,border-color .15s ease;}
.pr-check svg{width:12px;height:12px;opacity:0;}
.pr-check[aria-checked="true"]{background:var(--sec-pray);border-color:var(--sec-pray);}
.pr-check[aria-checked="true"] svg{opacity:1;}
.pr-check.lg{width:24px;height:24px;border-radius:7px;margin-top:3px;}
.pr-check.lg svg{width:15px;height:15px;}
.pr-text{flex:1;min-width:0;border:none;background:transparent;font-family:var(--font-body);font-size:14px;color:var(--foreground);line-height:1.45;outline:none;padding:0;resize:none;overflow:hidden;}
.pr-row.covered .pr-text{color:var(--muted-foreground);}
.pr-chev{flex-shrink:0;width:40px;height:40px;margin:-7px -8px -7px 0;padding:0;border:none;background:transparent;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;color:var(--muted-foreground);border-radius:8px;}
.pr-chev svg{width:10px;height:10px;opacity:0.55;}
.pr-chev:hover svg,.pr-chev:focus-visible svg{opacity:1;}
.pr-covered{align-self:flex-start;display:inline-block;margin:10px 0 4px;padding:3px 10px;border-radius:999px;background:color-mix(in srgb, var(--sec-pray) 40%, transparent);color:var(--soft-hero-foreground);font-family:var(--font-heading);font-size:10px;font-weight:700;letter-spacing:0.12em;text-transform:uppercase;line-height:1.5;}
@keyframes pr-in{from{opacity:0;transform:translateY(-5px);}to{opacity:1;transform:none;}}
.pr-row.moved{animation:pr-in .22s ease-out;}
@media (prefers-reduced-motion:reduce){.pr-row.moved{animation:none;}.pr-check{transition:none;}}

.prs-ov{position:fixed;inset:0;background:rgba(24,26,77,0.4);z-index:700;}
.prs-panel{position:fixed;left:0;right:0;bottom:0;max-height:90vh;height:78vh;background:var(--card);color:var(--foreground);border-radius:20px 20px 0 0;box-shadow:0 -10px 40px rgba(0,0,0,0.2);display:flex;flex-direction:column;font-family:var(--font-body);z-index:701;}
.prs-grab{width:40px;height:5px;border-radius:99px;background:color-mix(in srgb, var(--foreground) 18%, transparent);margin:10px auto 0;flex-shrink:0;}
@media (min-width:1024px){
  .prs-panel{left:auto;top:0;bottom:0;right:0;width:480px;height:auto;max-height:none;border-radius:0;box-shadow:-10px 0 40px rgba(0,0,0,0.18);}
  .prs-grab{display:none;}
}
.prs-head{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:14px 20px 6px;flex-shrink:0;}
.prs-badge{display:inline-block;background:var(--sec-pray);color:${NAVY};font-family:var(--font-heading);font-size:10px;font-weight:700;letter-spacing:0.12em;text-transform:uppercase;padding:4px 10px;border-radius:6px;}
.prs-acts{display:inline-flex;align-items:center;gap:6px;}
.prs-heart{width:40px;height:40px;padding:0;border:none;background:transparent;border-radius:10px;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;color:var(--muted-foreground);}
.prs-heart svg{width:20px;height:20px;}
.prs-heart[aria-pressed="true"]{color:var(--foreground);}
.prs-heart:hover{background:var(--muted);}
.prs-heart[disabled]{opacity:0.5;cursor:default;}
.prs-done{border:none;background:transparent;color:var(--foreground);font-family:var(--font-body);font-size:15px;font-weight:600;cursor:pointer;min-height:40px;padding:0 4px;}
.prs-body{flex:1;min-height:0;overflow-y:auto;padding:10px 20px 14px;display:flex;flex-direction:column;}
.prs-titlerow{display:flex;gap:12px;align-items:flex-start;}
.prs-title{flex:1;min-width:0;border:none;outline:none;resize:none;overflow:hidden;background:transparent;font-family:var(--font-heading);font-size:19px;font-weight:600;line-height:1.35;color:var(--foreground);padding:0;}
.prs-title.covered{color:var(--muted-foreground);}
.prs-meta{font-size:12px;color:var(--muted-foreground);margin:6px 0 14px 36px;}
.prs-notes{flex:1;min-height:160px;}
.prs-notes .rtf-editor{flex:1;min-height:120px;box-sizing:border-box;border:1px solid var(--border);border-radius:12px;padding:12px 14px;font-family:var(--font-body);font-size:15px;line-height:1.55;color:var(--foreground);resize:none;}
.prs-notes .rtf-editor:focus{border-color:var(--foreground);}
.prs-notes .rtf-editor:empty::before{color:var(--muted-foreground);opacity:1;}
.prs-sec{margin-top:16px;flex-shrink:0;}
.prs-lbl{font-family:var(--font-heading);font-size:10px;font-weight:700;letter-spacing:0.12em;text-transform:uppercase;color:var(--muted-foreground);margin-bottom:8px;}
.prs-chips{display:flex;gap:8px;flex-wrap:wrap;align-items:center;}
.prs-chip{border:1px solid var(--border);background:var(--card);color:var(--foreground);border-radius:999px;padding:7px 13px;font-family:inherit;font-size:13px;font-weight:600;cursor:pointer;}
.prs-chip.on{background:var(--primary);color:var(--primary-foreground);border-color:var(--primary);}
.prs-chip[disabled]{opacity:0.55;cursor:default;}
.prs-chip input{border:none;font-family:inherit;font-size:13px;color:var(--foreground);background:transparent;outline:none;}
.prs-moveerr{margin-top:8px;font-size:12.5px;color:var(--destructive);}
.pr-movednote{display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin:6px 2px 2px;font-size:12.5px;color:var(--muted-foreground);}
.pr-movednote button{border:none;background:transparent;padding:4px 2px;font-family:inherit;font-size:12.5px;font-weight:600;color:var(--foreground);text-decoration:underline;cursor:pointer;}
.prs-foot{flex-shrink:0;padding:10px 20px calc(16px + env(safe-area-inset-bottom));display:flex;flex-direction:column;align-items:center;gap:6px;}
.prs-cover{width:100%;border:none;border-radius:12px;background:var(--sec-pray);color:${NAVY};font-family:var(--font-body);font-size:15px;font-weight:600;padding:13px 16px;cursor:pointer;}
.prs-del{border:none;background:transparent;color:var(--muted-foreground);font-family:var(--font-body);font-size:13px;font-weight:500;cursor:pointer;padding:8px 10px;min-height:36px;}
.prs-del:hover{color:var(--foreground);text-decoration:underline;}
`;

const Check = () => (
  <svg viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M2.5 6.2 5 8.7 9.5 3.6" />
  </svg>
);

function CheckBox({ checked, onToggle, label, large }: { checked: boolean; onToggle: () => void; label: string; large?: boolean }) {
  return (
    <button type="button" role="checkbox" aria-checked={checked} aria-label={label} className={`pr-check${large ? " lg" : ""}`} onClick={onToggle}>
      <Check />
    </button>
  );
}

function AutoText({ value, onChange, className, ariaLabel }: { value: string; onChange: (v: string) => void; className: string; ariaLabel: string }) {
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
      className={className}
      aria-label={ariaLabel}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); (e.target as HTMLTextAreaElement).blur(); } }}
    />
  );
}

/**
 * The Pray section's list: open prayers, the ghost "add" row, then a
 * "Covered · N" group for checked prayers. Each row opens a notes sheet.
 */
export function PrayerList({ items, date, onChange, userId = "", onGuestGate, todayISO, onMove, onGoToDate }: {
  /** Today (YYYY-MM-DD), for the Today / Tomorrow / Next week choices. */
  todayISO?: string;
  /** Put `item` on `date` and save `rest` as this day's list; resolves false when nothing was moved. */
  onMove?: (item: PrayerItem, rest: PrayerItem[], date: string) => Promise<boolean>;
  onGoToDate?: (date: string) => void;
  /** Signed-in user; empty for guests, whose hearts ask them to sign up instead. */
  userId?: string;
  onGuestGate?: () => void;
  items: PrayerItem[];
  /** The day being viewed (YYYY-MM-DD). */
  date: string;
  onChange: (next: PrayerItem[]) => void;
}) {
  const itemsRef = useRef(items);
  itemsRef.current = items;
  const [openId, setOpenId] = useState<string | null>(null);
  const [movedId, setMovedId] = useState<string | null>(null);

  const emit = (next: PrayerItem[]) => { itemsRef.current = next; onChange(next); };
  // Only ever touch a prayer that is still on this day's list.
  const patch = (id: string, p: Partial<PrayerItem>) => {
    const cur = itemsRef.current;
    if (!cur.some((i) => i.id === id)) return;
    emit(cur.map((i) => (i.id === id ? { ...i, ...p } : i)));
    if ("text" in p || "notes" in p) scheduleSyncRef.current(id);
  };
  const setCovered = (id: string, done: boolean) => {
    if (!itemsRef.current.some((i) => i.id === id)) return;
    setMovedId(id);
    emit(setPrayerCovered(itemsRef.current, id, done));
  };
  const toggle = (id: string) => {
    const it = itemsRef.current.find((i) => i.id === id);
    if (!it) return;
    setCovered(id, !it.done);
  };
  useEffect(() => {
    if (!movedId) return;
    const t = window.setTimeout(() => setMovedId(null), 400);
    return () => window.clearTimeout(t);
  }, [movedId]);

  const add = (text: string) =>
    emit([...itemsRef.current, { id: crypto.randomUUID(), text, done: false, notes: null, added_on: date }]);
  const remove = (id: string) => emit(itemsRef.current.filter((i) => i.id !== id));
  // Move a point and everything on it to another day. The page writes the other day first,
  // so a failed move leaves the point where it was.
  const move = async (id: string, to: string): Promise<"moved" | "failed" | "skipped"> => {
    if (!onMove || to === date) return "skipped";
    if (!userId) { onGuestGate?.(); return "skipped"; }
    const it = itemsRef.current.find((i) => i.id === id);
    if (!it) return "skipped";
    const pendingSync = syncTimers.current.get(id);
    if (pendingSync) { window.clearTimeout(pendingSync); syncSaved(id); }
    const rest = itemsRef.current.filter((i) => i.id !== id);
    const ok = await onMove(it, rest, to);
    if (!ok) return "failed";
    itemsRef.current = rest;
    setMovedNote({ to, label: new Date(`${to}T12:00:00`).toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" }) });
    return "moved";
  };
  // A quiet line under the list confirms where the point went, then clears itself.
  const [movedNote, setMovedNote] = useState<{ to: string; label: string } | null>(null);
  useEffect(() => {
    if (!movedNote) return;
    const t = window.setTimeout(() => setMovedNote(null), 8000);
    return () => window.clearTimeout(t);
  }, [movedNote]);
  useEffect(() => { setMovedNote(null); }, [date]);

  /* Saved prayers: a hearted point is linked by saved_id and keeps its saved copy in step with edits. */
  const qc = useQueryClient();
  const savedQ = useSavedPrayers(userId);
  const savedIds = savedQ.data ? new Set(savedQ.data.map((s) => s.id)) : undefined;
  const savedIdsRef = useRef(savedIds);
  savedIdsRef.current = savedIds;
  const [heartBusy, setHeartBusy] = useState(false);
  const [unsaveId, setUnsaveId] = useState<string | null>(null);
  const syncTimers = useRef(new Map<string, number>());
  const syncSaved = (id: string) => {
    syncTimers.current.delete(id);
    const it = itemsRef.current.find((i) => i.id === id);
    if (!it?.saved_id || !isHearted(it, savedIdsRef.current)) return;
    const fields = savedFieldsFrom(it);
    if (!fields) return;
    const savedId = it.saved_id;
    updateSavedPrayer(savedId, fields)
      .then(() => qc.setQueryData<SavedPrayer[]>(savedPrayersKey(userId), (cur) => cur?.map((s) => (s.id === savedId ? { ...s, ...fields } : s))))
      .catch(() => { /* the day's own copy is already saved; the next edit retries */ });
  };
  const scheduleSync = (id: string) => {
    const t = syncTimers.current.get(id);
    if (t) window.clearTimeout(t);
    syncTimers.current.set(id, window.setTimeout(() => syncSaved(id), 900));
  };
  const scheduleSyncRef = useRef(scheduleSync);
  scheduleSyncRef.current = scheduleSync;
  const syncSavedRef = useRef(syncSaved);
  syncSavedRef.current = syncSaved;
  useEffect(() => {
    const timers = syncTimers.current;
    return () => { for (const [id, t] of timers) { window.clearTimeout(t); syncSavedRef.current(id); } timers.clear(); };
  }, []);

  const heart = async (id: string) => {
    if (!userId) { onGuestGate?.(); return; }
    const it = itemsRef.current.find((i) => i.id === id);
    if (!it || heartBusy) return;
    if (isHearted(it, savedIdsRef.current)) { setUnsaveId(id); return; }
    const fields = savedFieldsFrom(it);
    if (!fields) { toast("Write the prayer first, then save it."); return; }
    setHeartBusy(true);
    try {
      const row = await createSavedPrayer(userId, fields);
      qc.setQueryData<SavedPrayer[]>(savedPrayersKey(userId), (cur) => [row, ...(cur ?? []).filter((s) => s.id !== row.id)]);
      patch(id, { saved_id: row.id });
    } catch {
      toast.error("Couldn't save that prayer. Please try again.");
    } finally {
      setHeartBusy(false);
    }
  };
  const confirmUnsave = async () => {
    const it = itemsRef.current.find((i) => i.id === unsaveId);
    const savedId = it?.saved_id;
    if (!it || !savedId) { setUnsaveId(null); return; }
    setHeartBusy(true);
    try {
      await deleteSavedPrayer(savedId);
      qc.setQueryData<SavedPrayer[]>(savedPrayersKey(userId), (cur) => (cur ?? []).filter((s) => s.id !== savedId));
      patch(it.id, { saved_id: null });
      setUnsaveId(null);
    } catch {
      toast.error("Couldn't remove that saved prayer. Please try again.");
    } finally {
      setHeartBusy(false);
    }
  };

  const { open, covered } = splitPrayers(items);
  const openItem = items.find((i) => i.id === openId) ?? null;

  const row = (it: PrayerItem) => (
    <div key={`${it.id}:${it.done ? "c" : "o"}`} className={`pr-row${it.done ? " covered" : ""}${movedId === it.id ? " moved" : ""}`} data-prayer-id={it.id}>
      <CheckBox checked={it.done} onToggle={() => toggle(it.id)} label={it.done ? "Move back to open" : "Mark as covered"} />
      <AutoText className="pr-text" ariaLabel="Prayer point" value={it.text} onChange={(v) => patch(it.id, { text: v })} />
      <button type="button" className="pr-chev" aria-label="Prayer point notes" onClick={() => setOpenId(it.id)}>
        <svg viewBox="0 0 10 10" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M3.2 1.5 6.8 5 3.2 8.5" />
        </svg>
      </button>
    </div>
  );

  return (
    <div className="pr-list">
      <style dangerouslySetInnerHTML={{ __html: CSS }} />
      {open.map(row)}
      <GhostRow label={ghostText("pray", date, items.length)} ariaLabel="Add a prayer point" onAdd={add} />
      {movedNote && (
        <div className="pr-movednote" role="status">
          <span>Moved to {movedNote.label}</span>
          {onGoToDate && <button type="button" onClick={() => onGoToDate(movedNote.to)}>View</button>}
        </div>
      )}
      {covered.length > 0 && (
        <>
          <div className="pr-covered" data-testid="covered-label">Covered · {covered.length}</div>
          {covered.map(row)}
        </>
      )}
      {openItem && (
        <PrayerSheet
          key={openItem.id}
          item={openItem}
          onClose={() => setOpenId(null)}
          onPatch={(p) => patch(openItem.id, p)}
          onToggle={() => toggle(openItem.id)}
          onCover={() => setCovered(openItem.id, true)}
          onRemove={() => remove(openItem.id)}
          hearted={isHearted(openItem, savedIds)}
          heartBusy={heartBusy}
          savedPrayer={savedQ.data?.find((prayer) => prayer.id === openItem.saved_id)}
          userId={userId}
          categoryChoices={prayerCategoryChoices(savedQ.data ?? [])}
          onHeart={() => { void heart(openItem.id); }}
          day={date}
          todayISO={todayISO ?? date}
          onMove={onMove ? (to) => move(openItem.id, to) : undefined}
        />
      )}
      <DeleteConfirmModal
        open={!!unsaveId}
        title="Remove from saved prayers?"
        message="This prayer point stays on this day. It just won't be in your saved prayers anymore."
        confirmLabel="Remove"
        busy={heartBusy}
        onCancel={() => setUnsaveId(null)}
        onConfirm={() => { void confirmUnsave(); }}
      />
    </div>
  );
}

function PrayerSheet({ item, onClose, onPatch, onToggle, onCover, onRemove, hearted, heartBusy, onHeart, day, todayISO, onMove, savedPrayer, userId, categoryChoices }: {
  savedPrayer: SavedPrayer | undefined;
  userId: string;
  categoryChoices: string[];
  hearted: boolean;
  heartBusy: boolean;
  onHeart: () => void;
  /** The day this point is on, today, and the move action (absent where moving isn't offered). */
  day: string;
  todayISO: string;
  onMove?: (date: string) => Promise<"moved" | "failed" | "skipped">;
  item: PrayerItem;
  onClose: () => void;
  onPatch: (p: Partial<PrayerItem>) => void;
  onToggle: () => void;
  onCover: () => void;
  onRemove: () => void;
}) {
  const [notes, setNotes] = useState(item.notes ?? "");
  const [confirmDel, setConfirmDel] = useState(false);
  const [pickDate, setPickDate] = useState(false);
  const [moving, setMoving] = useState(false);
  const [moveErr, setMoveErr] = useState(false);
  // Notes save a moment after typing stops, and always when the sheet closes.
  const pending = useRef<string | null>(null);
  const timer = useRef<number | null>(null);
  const patchRef = useRef(onPatch);
  patchRef.current = onPatch;
  const removed = useRef(false);
  const flush = () => {
    if (timer.current) { window.clearTimeout(timer.current); timer.current = null; }
    if (pending.current === null || removed.current) return;
    const v = pending.current;
    pending.current = null;
    patchRef.current({ notes: v });
  };
  const onNotes = (v: string) => {
    setNotes(v);
    pending.current = v;
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(flush, 400);
  };
  const close = () => { flush(); onClose(); };
  const tomorrow = addDaysISO(todayISO, 1);
  const nextWeek = addDaysISO(todayISO, 7);
  const moveTo = async (to: string) => {
    setPickDate(false);
    if (!onMove || moving || to === day) return;
    flush();
    setMoving(true);
    setMoveErr(false);
    const res = await onMove(to);
    if (res === "moved") { removed.current = true; onClose(); return; }
    setMoving(false);
    setMoveErr(res === "failed");
  };
  const closeRef = useRef(close);
  closeRef.current = close;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !document.querySelector("[data-delete-confirm-open]")) closeRef.current();
    };
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
      flush();
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  if (typeof document === "undefined") return null;
  const added = item.added_on
    ? new Date(`${item.added_on}T12:00:00`).toLocaleDateString(undefined, { month: "short", day: "numeric" })
    : null;

  return createPortal(
    <>
      <style dangerouslySetInnerHTML={{ __html: CSS }} />
      <div className="prs-ov" onClick={close} />
      <div className="prs-panel" role="dialog" aria-label="Prayer point">
        <div className="prs-grab" />
        <div className="prs-head">
          <span className="prs-badge">Prayer point</span>
          <span className="prs-acts">
            <button
              type="button"
              className="prs-heart"
              aria-pressed={hearted}
              aria-label={hearted ? "Remove from saved prayers" : "Save this prayer"}
              disabled={heartBusy}
              onClick={() => { flush(); onHeart(); }}
            >
              <HeartIcon filled={hearted} />
            </button>
            <button type="button" className="prs-done" onClick={close}>Done</button>
          </span>
        </div>
        <div className="prs-body">
          <div className="prs-titlerow">
            <CheckBox large checked={item.done} onToggle={onToggle} label={item.done ? "Move back to open" : "Mark as covered"} />
            <AutoText className={`prs-title${item.done ? " covered" : ""}`} ariaLabel="Prayer point title" value={item.text} onChange={(v) => onPatch({ text: v })} />
          </div>
          <div className="prs-meta">{added ? `Added ${added} · saves as you type` : "Saves as you type"}{hearted ? " · in your saved prayers" : ""}</div>
          <RichTextField
            key={item.id}
            className="prs-notes"
            placeholder="Write anything else here…"
            value={prayerNotesHtml(notes)}
            ariaLabel="Prayer point notes"
            onChange={onNotes}
            onBlur={flush}
          />
          {onMove && (
            <div className="prs-sec">
              <div className="prs-lbl">Day</div>
              <div className="prs-chips">
                <button type="button" disabled={moving} className={`prs-chip${day === todayISO ? " on" : ""}`} onClick={() => { void moveTo(todayISO); }}>Today</button>
                <button type="button" disabled={moving} className={`prs-chip${day === tomorrow ? " on" : ""}`} onClick={() => { void moveTo(tomorrow); }}>Tomorrow</button>
                <button type="button" disabled={moving} className={`prs-chip${day === nextWeek ? " on" : ""}`} onClick={() => { void moveTo(nextWeek); }}>Next week</button>
                {pickDate ? (
                  <span className="prs-chip"><input type="date" aria-label="Move to date" autoFocus defaultValue={day} onChange={(e) => { if (e.target.value) void moveTo(e.target.value); }} /></span>
                ) : (
                  <button type="button" disabled={moving} className={`prs-chip${![todayISO, tomorrow, nextWeek].includes(day) ? " on" : ""}`} onClick={() => setPickDate(true)}>Pick a date</button>
                )}
              </div>
              {moveErr && <div className="prs-moveerr" role="alert">Couldn't move it. It's still on this day — please try again.</div>}
            </div>
          )}
          {savedPrayer && <PrayerCategories prayer={savedPrayer} userId={userId} choices={categoryChoices} />}
        </div>
        <div className="prs-foot">
          <button type="button" className="prs-cover" onClick={() => { flush(); onCover(); onClose(); }}>
            {item.done ? "Back to prayer points" : "✓ Mark as covered"}
          </button>
          <button type="button" className="prs-del" onClick={() => setConfirmDel(true)}>Delete prayer point</button>
        </div>
      </div>
      <DeleteConfirmModal
        open={confirmDel}
        title="Delete this prayer point?"
        message="This prayer point and its notes will be removed. This can't be undone."
        onCancel={() => setConfirmDel(false)}
        onConfirm={() => { removed.current = true; pending.current = null; setConfirmDel(false); onRemove(); onClose(); }}
      />
    </>,
    document.body,
  );
}
