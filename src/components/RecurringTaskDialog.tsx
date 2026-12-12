import { isPickableColor } from "@/lib/brand-palette";
import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { useEventCategories, type EventCategory } from "@/lib/event-categories";
import {
  RECURRENCE_LABEL,
  RECURRING_COLORS,
  WEEKDAY_LABELS,
  isoDate,
  moveOccurrence,
  skipOccurrence,
  type RecurrenceFrequency,
  type RecurringKind,
  type RecurringTask,
} from "@/lib/recurring-tasks";

const LABEL: React.CSSProperties = { fontSize: 12, fontWeight: 600, color: "#181A4D" };
const FIELD: React.CSSProperties = {
  padding: "10px 12px", border: "1px solid #E4DFCF", borderRadius: 10,
  fontFamily: "inherit", fontSize: 14, width: "100%", boxSizing: "border-box", background: "#fff",
};

export function RecurringTaskDialog({
  open, onOpenChange, userId, task, defaultDate, onSaved,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  userId: string | null;
  task?: RecurringTask | null;
  defaultDate?: string;
  onSaved: () => void;
}) {
  const isEdit = !!task;
  const today = defaultDate ?? isoDate(new Date());

  const [kind, setKind] = useState<RecurringKind>("task");
  const [title, setTitle] = useState("");
  const [notes, setNotes] = useState("");
  const [color, setColor] = useState("#8A96E0");
  const [frequency, setFrequency] = useState<RecurrenceFrequency>("weekly");
  const [weekdays, setWeekdays] = useState<number[]>([]);
  const [monthDays, setMonthDays] = useState<number[]>([]);
  const [startDate, setStartDate] = useState(today);
  const [endDate, setEndDate] = useState("");
  const [startTime, setStartTime] = useState("");
  const [endTime, setEndTime] = useState("");
  const [isActive, setIsActive] = useState(true);
  const [hideWs, setHideWs] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  // Set when opened from a specific day: lets the user change just this one.
  const occDate = isEdit ? task?.occurrence_date ?? null : null;
  const [occNewDate, setOccNewDate] = useState("");
  const [ask, setAsk] = useState<null | "save" | "delete">(null);
  const categories: EventCategory[] = useEventCategories(userId).data ?? [];

  useEffect(() => {
    if (!open) return;
    setErr(null);
    setAsk(null);
    setOccNewDate(task?.occurrence_date ?? "");
    if (task) {
      setKind(task.item_kind === "event" ? "event" : "task");
      setTitle(task.title);
      setNotes(task.notes ?? "");
      setColor(task.color || "#8A96E0");
      setFrequency(task.frequency);
      setWeekdays(task.weekdays ?? []);
      setMonthDays(task.month_days ?? []);
      setStartDate(task.start_date);
      setEndDate(task.end_date ?? "");
      setStartTime((task.start_time ?? "").slice(0, 5));
      setEndTime((task.end_time ?? "").slice(0, 5));
      setIsActive(task.is_active);
      setHideWs(!!task.hide_from_workspace);
    } else {
      const d = new Date(today + "T00:00:00");
      setKind("task");
      setTitle("");
      setNotes("");
      setColor("#8A96E0");
      setFrequency("weekly");
      setWeekdays([d.getDay()]);
      setMonthDays([d.getDate()]);
      setStartDate(today);
      setEndDate("");
      setStartTime("");
      setEndTime("");
      setIsActive(true);
      setHideWs(false);
    }
  }, [open, task, today]);

  const byWeekday = frequency === "weekly" || frequency === "biweekly";

  const toggle = (arr: number[], v: number) =>
    arr.includes(v) ? arr.filter(x => x !== v) : [...arr, v].sort((a, b) => a - b);

  const saveThisOne = async () => {
    if (!userId || !task || !occDate) return;
    if (!occNewDate) { setErr("Pick a date for this occurrence."); return; }
    setSaving(true); setErr(null);
    try {
      await moveOccurrence(userId, task.id, occDate, occNewDate, startTime || null, endTime || null);
      onSaved(); onOpenChange(false);
    } catch (e: any) { setErr(e?.message ?? "Couldn't save."); }
    finally { setSaving(false); setAsk(null); }
  };

  const deleteThisOne = async () => {
    if (!userId || !task || !occDate) return;
    setDeleting(true); setErr(null);
    try {
      await skipOccurrence(userId, task.id, occDate);
      onSaved(); onOpenChange(false);
    } catch (e: any) { setErr(e?.message ?? "Couldn't delete."); }
    finally { setDeleting(false); setAsk(null); }
  };

  const save = async () => {
    if (!userId) { setErr("Please sign in to save."); return; }
    if (!title.trim()) { setErr(kind === "event" ? "Give this event a name." : "Give this task a name."); return; }
    if (byWeekday && weekdays.length === 0) { setErr("Pick at least one day of the week."); return; }
    if (!byWeekday && monthDays.length === 0) { setErr("Pick at least one day of the month."); return; }
    if (startTime && endTime && endTime <= startTime) { setErr("End time must be after start time."); return; }
    if (endDate && endDate < startDate) { setErr("End date must be after the start date."); return; }

    setSaving(true); setErr(null);
    const payload = {
      item_kind: kind,
      title: title.trim(),
      notes: notes.trim() || null,
      color,
      frequency,
      weekdays: byWeekday ? weekdays : [],
      month_days: byWeekday ? [] : monthDays,
      start_date: startDate,
      end_date: endDate || null,
      start_time: startTime || null,
      end_time: endTime || null,
      is_active: isActive,
      hide_from_workspace: kind === "event" && hideWs,
    };
    setAsk(null);
    const { error } = isEdit && task
      ? await supabase.from("recurring_tasks" as any).update(payload).eq("id", task.id)
      : await supabase.from("recurring_tasks" as any).insert({ user_id: userId, ...payload });
    setSaving(false);
    if (error) { setErr(error.message); return; }
    onSaved();
    onOpenChange(false);
  };

  const remove = async () => {
    if (!task) return;
    setAsk(null);
    setDeleting(true); setErr(null);
    const { error } = await supabase.from("recurring_tasks" as any).delete().eq("id", task.id);
    setDeleting(false);
    if (error) { setErr(error.message); return; }
    onSaved();
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[480px] max-h-[88vh] overflow-y-auto" style={{ fontFamily: "'Plus Jakarta Sans',sans-serif" }}>
        <DialogHeader>
          <DialogTitle style={{ color: "var(--foreground)", fontWeight: 700 }}>
            {isEdit
              ? kind === "event" ? "Edit recurring event" : "Edit recurring task"
              : "New recurring item"}
          </DialogTitle>
        </DialogHeader>

        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          {occDate && (
            <div style={{ display: "flex", flexDirection: "column", gap: 6, padding: 12, borderRadius: 12, background: "var(--background)", border: "1px solid var(--border)" }}>
              <label style={{ display: "flex", flexDirection: "column", gap: 6, ...LABEL }}>
                This occurrence's date
                <input type="date" value={occNewDate} onChange={e => setOccNewDate(e.target.value)} style={FIELD} />
              </label>
              <div style={{ fontSize: 11.5, color: "var(--muted-foreground)" }}>
                Change the date or time below, then choose “Just this one” to move only this occurrence.
              </div>
            </div>
          )}
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            <div style={LABEL}>This is a</div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
              {([["task", "Task"], ["event", "Event"]] as const).map(([k, lbl]) => {
                const active = kind === k;
                return (
                  <button key={k} type="button" onClick={() => setKind(k)}
                    style={{
                      padding: "10px 12px", borderRadius: 10,
                      border: active ? "2px solid var(--foreground)" : "1px solid var(--border)",
                      background: active ? "var(--primary)" : "var(--card)",
                      color: active ? "var(--accent)" : "var(--foreground)",
                      cursor: "pointer", fontFamily: "inherit", fontSize: 13, fontWeight: 700,
                    }}>
                    {lbl}
                  </button>
                );
              })}
            </div>
            <div style={{ fontSize: 11.5, color: "var(--muted-foreground)" }}>
              {kind === "event"
                ? "Events show on the calendar timeline at their scheduled time."
                : "Tasks show in your repeating list with a checkbox to tick off."}
            </div>
          </div>

          <label style={{ display: "flex", flexDirection: "column", gap: 6, ...LABEL }}>
            {kind === "event" ? "Event name" : "Task name"}
            <input type="text" value={title} onChange={e => setTitle(e.target.value)}
              placeholder={kind === "event" ? "e.g. Small group" : "e.g. Call my discipler"} style={FIELD} />
          </label>

          {categories.length > 0 && (
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <div style={LABEL}>Use one of your categories</div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                {categories.map(c => (
                  <button key={c.id} type="button"
                    onClick={() => { setTitle(c.label); setColor(c.color); }}
                    style={{
                      display: "flex", alignItems: "center", gap: 6,
                      padding: "6px 10px", borderRadius: 999,
                      border: "1px solid var(--border)", background: "var(--card)", cursor: "pointer",
                      fontFamily: "inherit", fontSize: 12, fontWeight: 600, color: "var(--foreground)",
                    }}>
                    <span style={{ width: 10, height: 10, borderRadius: 999, background: c.color }} />
                    {c.label}
                  </button>
                ))}
              </div>
            </div>
          )}


          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            <div style={LABEL}>Repeats</div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
              {(["weekly", "biweekly", "monthly", "quarterly"] as const).map(f => {
                const active = frequency === f;
                return (
                  <button key={f} type="button" onClick={() => setFrequency(f)}
                    style={{
                      padding: "10px 12px", borderRadius: 10,
                      border: active ? "2px solid var(--foreground)" : "1px solid var(--border)",
                      background: active ? "var(--primary)" : "var(--card)",
                      color: active ? "var(--accent)" : "var(--foreground)",
                      cursor: "pointer", fontFamily: "inherit", fontSize: 13, fontWeight: 700,
                    }}>
                    {RECURRENCE_LABEL[f]}
                  </button>
                );
              })}
            </div>
          </div>

          {byWeekday ? (
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <div style={LABEL}>On these days</div>
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                {WEEKDAY_LABELS.map((lbl, i) => {
                  const active = weekdays.includes(i);
                  return (
                    <button key={i} type="button" onClick={() => setWeekdays(w => toggle(w, i))}
                      style={{
                        minWidth: 46, padding: "8px 6px", borderRadius: 999,
                        border: active ? "2px solid var(--foreground)" : "1px solid var(--border)",
                        background: active ? "var(--primary)" : "var(--card)",
                        color: active ? "var(--accent)" : "var(--foreground)",
                        cursor: "pointer", fontFamily: "inherit", fontSize: 12, fontWeight: 700,
                      }}>
                      {lbl}
                    </button>
                  );
                })}
              </div>
              {frequency === "biweekly" && (
                <div style={{ fontSize: 11.5, color: "var(--muted-foreground)" }}>
                  Repeats every other week, counting from the start date's week.
                </div>
              )}
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <div style={LABEL}>On these days of the month</div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: 5 }}>
                {Array.from({ length: 31 }, (_, i) => i + 1).map(d => {
                  const active = monthDays.includes(d);
                  return (
                    <button key={d} type="button" onClick={() => setMonthDays(m => toggle(m, d))}
                      style={{
                        padding: "7px 0", borderRadius: 8,
                        border: active ? "2px solid var(--foreground)" : "1px solid var(--border)",
                        background: active ? "var(--primary)" : "var(--card)",
                        color: active ? "var(--accent)" : "var(--foreground)",
                        cursor: "pointer", fontFamily: "inherit", fontSize: 12, fontWeight: 700,
                      }}>
                      {d}
                    </button>
                  );
                })}
              </div>
              <div style={{ fontSize: 11.5, color: "var(--muted-foreground)" }}>
                {frequency === "quarterly"
                  ? "Repeats every 3 months from the start month. Days past the end of a short month land on its last day."
                  : "Days past the end of a short month land on its last day."}
              </div>
            </div>
          )}

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
            <label style={{ display: "flex", flexDirection: "column", gap: 6, ...LABEL }}>
              Starts
              <input type="date" value={startDate} onChange={e => setStartDate(e.target.value)} style={FIELD} />
            </label>
            <label style={{ display: "flex", flexDirection: "column", gap: 6, ...LABEL }}>
              Ends <span style={{ fontWeight: 400, opacity: 0.6 }}>(optional)</span>
              <input type="date" value={endDate} onChange={e => setEndDate(e.target.value)} style={FIELD} />
            </label>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
            <label style={{ display: "flex", flexDirection: "column", gap: 6, ...LABEL }}>
              Start time <span style={{ fontWeight: 400, opacity: 0.6 }}>(optional)</span>
              <input type="time" value={startTime} onChange={e => setStartTime(e.target.value)} style={FIELD} />
            </label>
            <label style={{ display: "flex", flexDirection: "column", gap: 6, ...LABEL }}>
              End time <span style={{ fontWeight: 400, opacity: 0.6 }}>(optional)</span>
              <input type="time" value={endTime} onChange={e => setEndTime(e.target.value)} style={FIELD} />
            </label>
          </div>

          <div>
            <div style={{ ...LABEL, marginBottom: 6 }}>Color</div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              {RECURRING_COLORS.filter(isPickableColor).map(sw => {
                const active = color === sw.value;
                return (
                  <button key={sw.value} type="button" aria-label={sw.name} onClick={() => setColor(sw.value)}
                    style={{
                      width: 28, height: 28, borderRadius: 999, background: sw.value, cursor: "pointer",
                      border: active ? "2px solid var(--foreground)" : "1px solid var(--border)",
                      boxShadow: active ? "0 0 0 2px #fff inset" : "none",
                    }} />
                );
              })}
            </div>
          </div>

          <label style={{ display: "flex", flexDirection: "column", gap: 6, ...LABEL }}>
            Details <span style={{ fontWeight: 400, opacity: 0.6 }}>(optional)</span>
            <textarea value={notes} onChange={e => setNotes(e.target.value)} rows={2}
              style={{ ...FIELD, resize: "vertical" }} />
          </label>

          {kind === "event" && (
            <label style={{ display: "flex", alignItems: "flex-start", gap: 8, ...LABEL }}>
              <input type="checkbox" checked={hideWs} onChange={e => setHideWs(e.target.checked)} style={{ marginTop: 3 }} />
              <span>Hide from workspace<span style={{ display: "block", fontSize: 11.5, fontWeight: 400, opacity: 0.7 }}>Shows on the calendar only — not in the “things today” row.</span></span>
            </label>
          )}

          {isEdit && (
            <label style={{ display: "flex", alignItems: "center", gap: 8, ...LABEL }}>
              <input type="checkbox" checked={isActive} onChange={e => setIsActive(e.target.checked)} />
              Active (uncheck to pause without deleting)
            </label>
          )}

          {ask && (
            <div role="alertdialog" aria-label={ask === "delete" ? "Delete which occurrences?" : "Apply changes to?"}
              style={{ display: "flex", flexDirection: "column", gap: 10, padding: 14, borderRadius: 14, background: ask === "delete" ? "color-mix(in srgb, #FFF1EF var(--pastel-mix), var(--card))" : "var(--background)", border: `1.5px solid ${ask === "delete" ? "#F3B4AC" : "var(--border)"}` }}>
              <div style={{ fontWeight: 700, color: "var(--foreground)", fontSize: 14 }}>
                {ask === "delete"
                  ? occDate ? `Delete this recurring ${kind}?` : `Delete this recurring ${kind} and all of its occurrences?`
                  : "Save changes to…"}
              </div>
              {ask === "save" && (
                <div style={{ fontSize: 11.5, color: "var(--muted-foreground)" }}>“Just this one” moves this occurrence to the date and time above. “All” updates the whole series.</div>
              )}
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                {occDate && (
                  <button type="button" disabled={saving || deleting}
                    onClick={() => { void (ask === "delete" ? deleteThisOne() : saveThisOne()); }}
                    style={{ padding: "9px 14px", borderRadius: 999, border: "none", background: ask === "delete" ? "var(--danger-bg)" : "var(--primary)", color: "#fff", cursor: "pointer", fontFamily: "inherit", fontWeight: 700, fontSize: 13 }}>
                    Just this one
                  </button>
                )}
                <button type="button" disabled={saving || deleting}
                  onClick={() => { void (ask === "delete" ? remove() : save()); }}
                  style={{ padding: "9px 14px", borderRadius: 999, border: `1.5px solid ${ask === "delete" ? "var(--danger)" : "var(--foreground)"}`, background: "var(--card)", color: ask === "delete" ? "var(--danger)" : "var(--foreground)", cursor: "pointer", fontFamily: "inherit", fontWeight: 700, fontSize: 13 }}>
                  {occDate ? "All occurrences" : "Delete"}
                </button>
                <button type="button" onClick={() => setAsk(null)}
                  style={{ padding: "9px 14px", borderRadius: 999, border: "1px solid var(--border)", background: "var(--card)", color: "var(--foreground)", cursor: "pointer", fontFamily: "inherit", fontWeight: 600, fontSize: 13 }}>
                  Cancel
                </button>
              </div>
            </div>
          )}

          {err && <div style={{ color: "var(--danger)", fontSize: 13 }}>{err}</div>}

          <div style={{ display: "flex", gap: 8, justifyContent: "space-between", alignItems: "center", flexWrap: "wrap" }}>
            <div>
              {isEdit && (
                <button type="button" onClick={() => setAsk("delete")} disabled={deleting || saving}
                  style={{ padding: "10px 16px", borderRadius: 999, border: "1.5px solid var(--danger)", background: "var(--card)", color: "var(--danger)", cursor: deleting ? "wait" : "pointer", fontFamily: "inherit", fontWeight: 700 }}>
                  {deleting ? "Deleting…" : "Delete"}
                </button>
              )}
            </div>
            <div style={{ display: "flex", gap: 8 }}>
              <button type="button" onClick={() => onOpenChange(false)}
                style={{ padding: "10px 16px", borderRadius: 999, border: "1px solid var(--border)", background: "var(--card)", cursor: "pointer", fontFamily: "inherit", fontWeight: 600, color: "var(--foreground)" }}>
                Cancel
              </button>
              <button type="button" onClick={() => (occDate ? setAsk("save") : save())} disabled={saving || deleting}
                style={{ padding: "10px 18px", borderRadius: 999, border: "none", background: "var(--primary)", color: "#fff", cursor: saving ? "wait" : "pointer", fontFamily: "inherit", fontWeight: 700 }}>
                {saving ? "Saving…" : isEdit ? "Save changes" : "Create task"}
              </button>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
