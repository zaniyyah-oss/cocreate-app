import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { AddEventDialog, type UserEvent } from "@/routes/devotionals.$id";
import { RecurringTaskDialog } from "@/components/RecurringTaskDialog";
import { setFocusDone, useFocusDone } from "@/lib/focus-tasks";
import { PlanDayBanner } from "@/components/PlanDayBanner";
import {
  occursOn,
  occurrenceOn,
  toggleRecurringCompletion,
  useRecurringCompletions,
  useRecurringTasks,
  type RecurringTask,
} from "@/lib/recurring-tasks";
import { useShowHolidays, holidaysInRange } from "@/lib/us-holidays";
import { planTimeline } from "@/lib/day-timeline";

function isoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${dd}`;
}

const EVENT_LABEL: Record<string, string> = {
  prayer_meeting: "Prayer meeting",
  bible_study: "Bible study",
  mentor_meeting: "Discipleship",
  other: "Event",
};

const LIGHT_BG = new Set(["#DCE07A", "#EEFF00", "#CAC307", "#FBF8ED"]);

function hexToRgba(hex: string, alpha: number) {
  const h = (hex || "").replace("#", "");
  const n = h.length === 3 ? h.split("").map(c => c + c).join("") : h;
  const r = parseInt(n.slice(0, 2), 16) || 0;
  const g = parseInt(n.slice(2, 4), 16) || 0;
  const b = parseInt(n.slice(4, 6), 16) || 0;
  return `rgba(${r},${g},${b},${alpha})`;
}

// Continuous hourly grid: 12 AM through 11 PM (full 24-hour day)
const START_HOUR = 0;
const END_HOUR = 24;
const HOUR_HEIGHT = 56; // px per hour
const COLLAPSED_ROW = 36; // px, the one-line "nothing scheduled" row
const HOUR_SLOTS: { hour: number; label: string }[] = Array.from(
  { length: END_HOUR - START_HOUR },
  (_, i) => {
    const h = START_HOUR + i;
    const ampm = h >= 12 ? "PM" : "AM";
    const hh = ((h + 11) % 12) + 1;
    return { hour: h, label: `${hh} ${ampm}` };
  }
);

function toMin(t: string): number {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + (m || 0);
}

type PositionedEvent = UserEvent & { _top: number; _height: number; _col: number; _cols: number };

function layoutTimedEvents(events: UserEvent[]): PositionedEvent[] {
  const startMin = START_HOUR * 60;
  const endMin = END_HOUR * 60;
  const items = events
    .filter(e => !!e.start_time)
    .map(e => {
      const s = toMin(e.start_time!.slice(0, 5));
      const rawEnd = e.end_time ? toMin(e.end_time.slice(0, 5)) : s + 60;
      const end = Math.max(rawEnd, s + 20);
      return { ev: e, s, end };
    })
    .filter(x => x.end > startMin && x.s < endMin)
    .sort((a, b) => a.s - b.s || a.end - b.end);

  const positioned: PositionedEvent[] = [];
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
        _top: ((clampedS - startMin) / 60) * HOUR_HEIGHT,
        _height: Math.max(28, ((clampedE - clampedS) / 60) * HOUR_HEIGHT),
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

type Props = {
  userId: string | null;
  initialDate?: string;
  defaultTemplateId?: string | null;
  showTopTabs?: boolean;
  onDateChange?: (iso: string) => void;
  /** Inside the Workspace page: on phones the page header already carries the date and all-day card. */
  embedded?: boolean;
  /** Where the phone "+ Add" button goes when embedded (the Entry/Day row). */
  addSlot?: HTMLElement | null;
};

export function CalendarDayView({ userId, initialDate, defaultTemplateId, onDateChange, embedded, addSlot }: Props) {
  const qc = useQueryClient();
  const [selected, setSelected] = useState<Date>(() => {
    if (initialDate) return new Date(initialDate + "T00:00:00");
    const d = new Date(); d.setHours(0,0,0,0); return d;
  });
  useEffect(() => {
    if (initialDate) setSelected(new Date(initialDate + "T00:00:00"));
  }, [initialDate]);
  const selectedISO = isoDate(selected);

  const [now, setNow] = useState<Date | null>(null);
  // Desktop-only timeline behaviour (collapsed overnight hours); null until the browser has measured.
  const [wide, setWide] = useState<boolean | null>(null);
  // The day whose folded overnight hours were opened; another day starts folded again.
  const [overnightFor, setOvernightFor] = useState("");
  const [addMenu, setAddMenu] = useState(false);
  const splitRef = useRef<HTMLSpanElement | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const scrolledFor = useRef("");
  useEffect(() => {
    const mq = window.matchMedia("(min-width:900px)");
    const sync = () => setWide(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);
  useEffect(() => {
    if (!addMenu) return;
    const onDown = (e: MouseEvent) => { if (splitRef.current && !splitRef.current.contains(e.target as Node)) setAddMenu(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setAddMenu(false); };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("mousedown", onDown); document.removeEventListener("keydown", onKey); };
  }, [addMenu]);
  useEffect(() => {
    setNow(new Date());
    const t = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(t);
  }, []);

  const pickDate = (d: Date) => {
    setSelected(d);
    onDateChange?.(isoDate(d));
  };
  const stepDay = (delta: number) => {
    const d = new Date(selected);
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() + delta);
    pickDate(d);
  };
  const goToday = () => {
    const d = new Date(); d.setHours(0, 0, 0, 0);
    pickDate(d);
  };
  const isToday = isoDate(selected) === isoDate(new Date());


  const [addOpen, setAddOpen] = useState(false);
  const [addItemType, setAddItemType] = useState<"event" | "focus">("event");
  const [addTimes, setAddTimes] = useState<{ start: string; end: string } | null>(null);
  const [editEvent, setEditEvent] = useState<UserEvent | null>(null);
  const [recurAddOpen, setRecurAddOpen] = useState(false);
  const [recurEdit, setRecurEdit] = useState<RecurringTask | null>(null);

  const openAdd = (kind: "event" | "focus", times?: { start: string; end: string }) => {
    setAddItemType(kind);
    setAddTimes(times ?? null);
    setAddOpen(true);
  };
  const onSaved = () => qc.invalidateQueries({ queryKey: ["cal-day"] });
  const onRecurSaved = () => {
    qc.invalidateQueries({ queryKey: ["recurring-tasks"] });
    qc.invalidateQueries({ queryKey: ["recurring-task-completions"] });
  };


  const weekDays = useMemo(() => {
    const start = new Date(selected);
    start.setDate(start.getDate() - start.getDay());
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      return d;
    });
  }, [selected]);
  const weekStartISO = isoDate(weekDays[0]);
  const weekEndISO = isoDate(weekDays[6]);

  const itemsQ = useQuery({
    queryKey: ["cal-day", "week", userId, weekStartISO, weekEndISO],
    enabled: !!userId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("user_events" as any)
        .select("id,event_date,event_type,title,color,notes,item_type,start_time,end_time,hide_from_workspace")
        .eq("user_id", userId!)
        .gte("event_date", weekStartISO)
        .lte("event_date", weekEndISO);
      if (error) throw error;
      const map = new Map<string, UserEvent[]>();
      for (const row of (data ?? []) as unknown as UserEvent[]) {
        const arr = map.get(row.event_date) ?? [];
        arr.push(row);
        map.set(row.event_date, arr);
      }
      for (const arr of map.values()) {
        arr.sort((a, b) => (a.start_time ?? "zz").localeCompare(b.start_time ?? "zz"));
      }
      return map;
    },
  });
  const dayItems = itemsQ.data?.get(selectedISO) ?? [];
  const focusDoneQ = useFocusDone(userId, weekStartISO, weekEndISO);
  const focusCheck = (ev: UserEvent, label: string) => {
    if (typeof ev.id === "string" && ev.id.startsWith("recurtask:")) {
      const tid = ev.id.slice(10);
      const done = recurDone.data?.has(`${tid}|${selectedISO}`) ?? false;
      const t = recurAllToday.find(x => x.id === tid);
      const toggle = (e: { stopPropagation(): void; preventDefault(): void }) => {
        e.stopPropagation(); e.preventDefault();
        if (t) void toggleRecur(t, !done);
      };
      return (
        <span role="checkbox" aria-checked={done} tabIndex={0} aria-label={`Mark ${label} done`}
          className={`cald-fcheck${done ? " is-done" : ""}`} onClick={toggle}
          onKeyDown={(e) => { if (e.key === " " || e.key === "Enter") toggle(e); }}>
          {done ? "✓" : ""}
        </span>
      );
    }
    if (ev.item_type !== "focus") return null;
    const done = focusDoneQ.data?.get(ev.id) ?? false;
    const toggle = async (e: { stopPropagation(): void; preventDefault(): void }) => {
      e.stopPropagation(); e.preventDefault();
      if (!userId) return;
      qc.setQueryData<Map<string, boolean>>(["focus-done", userId, weekStartISO, weekEndISO], (m) => new Map(m ?? []).set(ev.id, !done));
      try { await setFocusDone(userId, ev.id, ev.event_date, label, !done); }
      finally { qc.invalidateQueries({ queryKey: ["focus-done"] }); qc.invalidateQueries({ queryKey: ["dev-entries"] }); }
    };
    return (
      <span role="checkbox" aria-checked={done} tabIndex={0} aria-label={`Mark ${label} done`}
        className={`cald-fcheck${done ? " is-done" : ""}`} onClick={toggle}
        onKeyDown={(e) => { if (e.key === " " || e.key === "Enter") void toggle(e); }}>
        {done ? "✓" : ""}
      </span>
    );
  };

  const recurQ = useRecurringTasks(userId);
  const recurDone = useRecurringCompletions(userId, weekStartISO, weekEndISO);
  const recurAllToday = useMemo(
    () => (recurQ.data ?? []).map(t => occurrenceOn(t, selected)).filter((t): t is RecurringTask => !!t),
    [recurQ.data, selectedISO],
  );
  const recurToday = useMemo(
    () => recurAllToday.filter(t => t.item_kind !== "event" && !t.start_time),
    [recurAllToday],
  );
  const recurEventsToday = useMemo(
    () => recurAllToday.filter(t => t.item_kind === "event"),
    [recurAllToday],
  );
  const recurById = useMemo(() => {
    const m = new Map<string, RecurringTask>();
    for (const t of recurEventsToday) m.set(t.id, t);
    return m;
  }, [recurEventsToday]);
  const showHolidays = useShowHolidays();
  const holidayItems: UserEvent[] = useMemo(
    () => showHolidays ? holidaysInRange(selectedISO, selectedISO).map(h => ({
      id: `holiday:${h.iso}:${h.name}`, event_date: h.iso, event_type: "other", title: h.name,
      color: "#8A96E0", notes: "US holiday", item_type: "event", start_time: null, end_time: null,
    } as unknown as UserEvent)) : [],
    [showHolidays, selectedISO],
  );
  const recurTaskItems: UserEvent[] = useMemo(
    () => recurAllToday.filter(t => t.item_kind !== "event" && t.start_time).map(t => ({
      id: `recurtask:${t.id}`, event_date: selectedISO, event_type: "other", title: t.title,
      color: t.color, notes: t.notes, item_type: "event", start_time: t.start_time, end_time: t.end_time,
    } as unknown as UserEvent)),
    [recurAllToday, selectedISO],
  );
  const recurEventItems: UserEvent[] = useMemo(
    () => recurEventsToday.map(t => ({
      id: `recur:${t.id}`,
      event_date: selectedISO,
      event_type: "other",
      title: t.title,
      color: t.color,
      notes: t.notes,
      item_type: "event",
      start_time: t.start_time,
      end_time: t.end_time,
    } as unknown as UserEvent)),
    [recurEventsToday, selectedISO],
  );
  const openEventEditor = (ev: UserEvent) => {
    if (typeof ev.id === "string" && ev.id.startsWith("holiday:")) return;
    if (typeof ev.id === "string" && ev.id.startsWith("recurtask:")) {
      const t = recurAllToday.find(x => x.id === ev.id.slice(10));
      if (t) setRecurEdit(t);
      return;
    }
    if (typeof ev.id === "string" && ev.id.startsWith("recur:")) {
      const t = recurById.get(ev.id.slice(6));
      if (t) setRecurEdit(t);
      return;
    }
    setEditEvent(ev);
  };
  const toggleRecur = async (t: RecurringTask, done: boolean) => {
    if (!userId) return;
    await toggleRecurringCompletion(userId, t.id, selectedISO, done);
    qc.invalidateQueries({ queryKey: ["recurring-task-completions"] });
  };


  const plan = planTimeline({
    starts: [...dayItems, ...recurEventItems, ...recurTaskItems].filter(e => !!e.start_time).map(e => toMin(e.start_time!.slice(0, 5))),
    nowMin: isToday && now ? now.getHours() * 60 + now.getMinutes() : null,
    collapse: !!embedded && wide === true && overnightFor !== selectedISO,
  });
  const shift = plan.collapsedHours > 0 ? plan.collapsedHours * HOUR_HEIGHT - COLLAPSED_ROW : 0;
  // Embedded desktop planner scrolls in its own box: open it at the hour that matters, once per day shown.
  useEffect(() => {
    const sc = scrollRef.current;
    if (!sc || !now || wide === null || itemsQ.isLoading || scrolledFor.current === selectedISO) return;
    if (sc.scrollHeight <= sc.clientHeight + 1) return;
    scrolledFor.current = selectedISO;
    sc.scrollTop = Math.max(0, plan.scrollHour * HOUR_HEIGHT - shift - 4);
  });

  const [cursor, setCursor] = useState(() => ({ y: selected.getFullYear(), m: selected.getMonth() }));
  useEffect(() => { setCursor({ y: selected.getFullYear(), m: selected.getMonth() }); }, [selectedISO]);

  const first = new Date(cursor.y, cursor.m, 1);
  const startDow = first.getDay();
  const monthCells: { date: Date; iso: string; inMonth: boolean }[] = [];
  for (let i = 0; i < 42; i++) {
    const offset = i - startDow;
    const d = new Date(cursor.y, cursor.m, 1 + offset);
    monthCells.push({ date: d, iso: isoDate(d), inMonth: d.getMonth() === cursor.m });
  }
  while (monthCells.length > 35 && monthCells.slice(-7).every(c => !c.inMonth)) monthCells.length -= 7;

  const monthDotsQ = useQuery({
    queryKey: ["cal-day", "month-dots", userId, cursor.y, cursor.m],
    enabled: !!userId,
    queryFn: async () => {
      const s = isoDate(monthCells[0].date);
      const e = isoDate(monthCells[monthCells.length - 1].date);
      const { data, error } = await supabase
        .from("user_events" as any)
        .select("event_date")
        .eq("user_id", userId!)
        .gte("event_date", s)
        .lte("event_date", e);
      if (error) throw error;
      const set = new Set<string>();
      for (const r of (data ?? []) as any[]) set.add(r.event_date);
      return set;
    },
  });
  const monthDots = monthDotsQ.data ?? new Set<string>();

  const dayName = selected.toLocaleDateString(undefined, { weekday: "long" });
  const dateLine = selected.toLocaleDateString(undefined, { month: "long", day: "numeric", year: "numeric" });
  const monthTitle = first.toLocaleDateString(undefined, { month: "long", year: "numeric" });

  const pad2 = (n: number) => String(n).padStart(2, "0");
  const clickHour = (hour: number, e: React.MouseEvent<HTMLDivElement>) => {
    if (!userId) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = rect.height > 0 ? (e.clientY - rect.top) / rect.height : 0;
    const snapped = Math.max(0, Math.min(3, Math.floor(ratio * 4))) * 15;
    const startMin = hour * 60 + snapped;
    const endMin = Math.min(23 * 60 + 59, startMin + 60);
    openAdd("event", {
      start: `${pad2(Math.floor(startMin / 60))}:${pad2(startMin % 60)}`,
      end: `${pad2(Math.floor(endMin / 60))}:${pad2(endMin % 60)}`,
    });
  };

  return (
    <div className={"cald-layout" + (embedded ? " cald-emb" : "")}>
      <style dangerouslySetInnerHTML={{ __html: CSS }} />

      <aside className="cald-side">
        <button
          type="button"
          className="cald-addbtn"
          onClick={() => openAdd("event")}
        >
          + Add event
        </button>
        <button
          type="button"
          className="cald-addbtn cald-addbtn-focus"
          onClick={() => openAdd("focus")}
        >
          + Add focus item
        </button>
        <button
          type="button"
          className="cald-addbtn cald-addbtn-focus"
          onClick={() => setRecurAddOpen(true)}
          disabled={!userId}
        >
          + Recurring item
        </button>


        <div className="cald-mini">
          <div className="cald-mini-head">
            <span>{monthTitle}</span>
            <span className="arrows">
              <button type="button" aria-label="Previous month" onClick={() => setCursor(c => ({ y: c.m === 0 ? c.y - 1 : c.y, m: (c.m + 11) % 12 }))}>‹</button>
              <button type="button" aria-label="Next month" onClick={() => setCursor(c => ({ y: c.m === 11 ? c.y + 1 : c.y, m: (c.m + 1) % 12 }))}>›</button>
            </span>
          </div>
          <div className="cald-mini-grid">
            {["S","M","T","W","T","F","S"].map((d, i) => <div key={i} className="dow">{d}</div>)}
            {monthCells.map(c => {
              const isSel = c.iso === selectedISO;
              const hasDot = monthDots.has(c.iso) || (recurQ.data ?? []).some(t => t.item_kind === "event" && occursOn(t, c.date));
              const cls = ["day", c.inMonth ? "" : "muted", isSel ? "selected" : "", hasDot ? "has-dot" : ""].filter(Boolean).join(" ");
              return (
                <button key={c.iso} type="button" className={cls} onClick={() => pickDate(c.date)}>
                  {c.date.getDate()}
                </button>
              );
            })}
          </div>
        </div>

        <div className="cald-legend">
          <div className="cald-legend-title">Event key</div>
          <div className="cald-legend-item"><span className="sw" style={{ background: "#E990A2" }} />Prayer</div>
          <div className="cald-legend-item"><span className="sw" style={{ background: "var(--accent)" }} />Bible study</div>
          <div className="cald-legend-item"><span className="sw" style={{ background: "#8A96E0" }} />Discipleship</div>
          <div className="cald-legend-item"><span className="sw" style={{ background: "var(--tint)" }} />Daily devotional</div>
          <div className="cald-legend-item"><span className="sw" style={{ background: "#0F4A42" }} />Topical devotional</div>
        </div>
      </aside>

      <section className="cald-main">
        <div className="cald-head">
          <div className="cald-head-date">
            <button type="button" aria-label="Previous day" className="cald-step" onClick={() => stepDay(-1)}>‹</button>
            <div>
              <div className="cald-dayname">{dayName}</div>
              <div className="cald-daydate">{dateLine}</div>
            </div>
            <button type="button" aria-label="Next day" className="cald-step" onClick={() => stepDay(1)}>›</button>
            {!isToday && (
              <button type="button" className="cald-today" onClick={goToday}>Today</button>
            )}
          </div>
          <button
            type="button"
            className="cald-addbtn cald-addbtn-mobile"
            onClick={() => openAdd("event")}
          >
            + Add
          </button>
        </div>
        <div className="cald-sub">Set aside time, then come back to the workspace to be present in it.</div>

        {embedded && addSlot && createPortal(
          <span className="cald-split" ref={splitRef}>
            <button type="button" className="cald-split-main" onClick={() => { setAddMenu(false); openAdd("event"); }}>+ Add</button>
            <button type="button" className="cald-split-caret" aria-label="More things to add" aria-haspopup="menu" aria-expanded={addMenu} onClick={() => setAddMenu(o => !o)}>▾</button>
            {addMenu && (
              <div className="cald-split-menu" role="menu">
                <button type="button" role="menuitem" onClick={() => { setAddMenu(false); openAdd("event"); }}>Event</button>
                <button type="button" role="menuitem" onClick={() => { setAddMenu(false); openAdd("focus"); }}>Focus item</button>
                <button type="button" role="menuitem" disabled={!userId} onClick={() => { setAddMenu(false); setRecurAddOpen(true); }}>Recurring item</button>
              </div>
            )}
          </span>,
          addSlot,
        )}

        <div className="cald-strip">
          {embedded && <button type="button" className="cald-wk" aria-label="Previous week" onClick={() => stepDay(-7)}>‹</button>}
          {weekDays.map(d => {
            const iso = isoDate(d);
            const sel = iso === selectedISO;
            const has = (itemsQ.data?.get(iso) ?? []).length > 0 || (recurQ.data ?? []).some(t => t.item_kind === "event" && occursOn(t, d));
            return (
              <button key={iso} type="button" className={"cald-pill" + (sel ? " selected" : "") + (has ? " has-events" : "")} onClick={() => pickDate(d)}>
                <div className="dow">{d.toLocaleDateString(undefined, { weekday: "short" })}</div>
                <div className="num">{d.getDate()}</div>
                <div className="dot" />
              </button>
            );
          })}
          {embedded && <button type="button" className="cald-wk" aria-label="Next week" onClick={() => stepDay(7)}>›</button>}
        </div>

        <PlanDayBanner userId={userId} dateISO={selectedISO} />

        {defaultTemplateId && (
          <Link
            to="/devotionals/$id"
            params={{ id: defaultTemplateId }}
            search={{ date: selectedISO } as any}
            className="cald-devbanner"
          >
            <div className="icon-box">✦</div>
            <div className="body">
              <div className="eyebrow">Today's Word · Default Devotional</div>
              <div className="title">Open the day's workspace</div>
            </div>
            <div className="chevron">›</div>
          </Link>
        )}

        {userId && (() => {
          const fmtTime = (t: string) => {
            const [h, m] = t.split(":").map(Number);
            const ampm = h >= 12 ? "PM" : "AM";
            const hh = ((h + 11) % 12) + 1;
            return m ? `${hh}:${String(m).padStart(2, "0")} ${ampm}` : `${hh} ${ampm}`;
          };
          const allItems = [...holidayItems, ...dayItems, ...recurEventItems, ...recurTaskItems];
          const positioned = layoutTimedEvents(allItems);
          const untimed = allItems.filter(e => !e.start_time);

          const renderBlock = (ev: PositionedEvent) => {
            const light = LIGHT_BG.has((ev.color || "").toUpperCase());
            const tint = light ? hexToRgba(ev.color, 0.35) : hexToRgba(ev.color, 0.2);
            const label = ev.event_type === "other" ? (ev.title?.trim() || (ev.item_type === "focus" ? "Focus" : "Event")) : EVENT_LABEL[ev.event_type];
            const timeLabel = ev.end_time
              ? `${fmtTime(ev.start_time!.slice(0,5))} – ${fmtTime(ev.end_time.slice(0,5))}`
              : fmtTime(ev.start_time!.slice(0,5));
            const widthPct = 100 / ev._cols;
            const leftPct = ev._col * widthPct;
            return (
              <button
                key={ev.id}
                type="button"
                onClick={(e) => { e.stopPropagation(); openEventEditor(ev); }}
                className="cald-block"
                style={{
                  top: ev._top,
                  height: ev._height,
                  left: `calc(${leftPct}% + 2px)`,
                  width: `calc(${widthPct}% - 4px)`,
                  background: tint,
                  borderColor: ev.color,
                }}
              >
                <div className="swatch-bar" style={{ background: ev.color }} />
                <div className="cald-block-body">
                  <div className="ev-title">
                    {focusCheck(ev, label)}
                    <span style={ev.item_type === "focus" && focusDoneQ.data?.get(ev.id) ? { textDecoration: "line-through", opacity: 0.6 } : undefined}>{label}</span>
                    {ev.item_type === "focus" && <span className="ev-tag">focus</span>}
                  </div>
                  <div className="ev-time">{timeLabel}</div>
                  {ev.notes && ev._height >= 60 && <div className="ev-notes">{ev.notes}</div>}
                </div>
              </button>
            );
          };

          // All-day events the Workspace header card already lists (embedded phone view hides these here).
          const inHeaderCard = (ev: UserEvent) => (ev.item_type ?? "event") === "event" && !ev.hide_from_workspace;
          const renderUntimed = (ev: UserEvent) => {
            const light = LIGHT_BG.has((ev.color || "").toUpperCase());
            const tint = light ? hexToRgba(ev.color, 0.28) : hexToRgba(ev.color, 0.16);
            const label = ev.event_type === "other" ? (ev.title?.trim() || (ev.item_type === "focus" ? "Focus" : "Event")) : EVENT_LABEL[ev.event_type];
            return (
              <button
                key={ev.id}
                type="button"
                onClick={(e) => { e.stopPropagation(); openEventEditor(ev); }}
                className={"cald-event" + (inHeaderCard(ev) ? " dup" : "")}
                style={{ background: tint, borderColor: ev.color }}
              >
                <div className="swatch-bar" style={{ background: ev.color }} />
                <div style={{ minWidth: 0, flex: 1, textAlign: "left" }}>
                  <div className="ev-title">
                    {focusCheck(ev, label)}
                    <span style={ev.item_type === "focus" && focusDoneQ.data?.get(ev.id) ? { textDecoration: "line-through", opacity: 0.6 } : undefined}>{label}</span>
                    {ev.item_type === "focus" && <span className="ev-tag">focus</span>}
                  </div>
                  {ev.notes && <div className="ev-notes">{ev.notes}</div>}
                </div>
              </button>
            );
          };

          const isToday = selectedISO === isoDate(new Date());
          const nowMin = now ? now.getHours() * 60 + now.getMinutes() : 0;
          const startMin = START_HOUR * 60;
          const endMin = END_HOUR * 60;
          const showCurrentLine = isToday && now && nowMin >= startMin && nowMin <= endMin;
          const currentTop = ((nowMin - startMin) / 60) * HOUR_HEIGHT + 6 - shift;
          const slots = HOUR_SLOTS.filter(s => s.hour >= plan.collapsedHours);
          const gridHeight = HOUR_SLOTS.length * HOUR_HEIGHT - shift;
          const currentLabel = now
            ? now.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })
            : "";


          return (
            <>
              {untimed.length > 0 && (
                <div className={"cald-untimed" + (untimed.every(inHeaderCard) ? " all-dup" : "")} style={{ marginTop: 0, marginBottom: 12 }}>
                  <div className="cald-items-label">
                    <span className="l-all">Anytime today</span>
                    <span className="l-rest">{untimed.filter(e => !inHeaderCard(e)).every(e => e.item_type === "focus") ? "Focus items" : "Also today"}</span>
                  </div>
                  {untimed.map(renderUntimed)}
                </div>
              )}

              <div className="cald-tlscroll" ref={scrollRef}>
              <div className="cald-timeline" style={{ height: gridHeight }}>
                {plan.collapsedHours > 0 && (
                  <button type="button" className="cald-overnight" style={{ height: COLLAPSED_ROW }} aria-expanded={false} onClick={() => setOvernightFor(selectedISO)}>
                    12 AM – {HOUR_SLOTS[plan.collapsedHours]?.label} · nothing scheduled ▾
                  </button>
                )}
                {slots.map(slot => (
                  <div
                    key={slot.hour}
                    className="cald-hour"
                    style={{ height: HOUR_HEIGHT }}
                    onClick={(e) => clickHour(slot.hour, e)}
                  >
                    <div className="cald-hour-label">{slot.label}</div>
                    <div className="cald-hour-track" />
                  </div>
                ))}
                <div className="cald-blocks" style={{ height: HOUR_SLOTS.length * HOUR_HEIGHT, top: 6 - shift }}>
                  {positioned.map(renderBlock)}
                </div>
                {showCurrentLine && (
                  <div className="cald-current-line" style={{ top: currentTop }}>
                    <span className="cald-current-label">{currentLabel}</span>
                  </div>
                )}
              </div>
              </div>


              {recurToday.length > 0 && (
                <div className="cald-untimed">
                  <div className="cald-items-label">Recurring tasks</div>
                  {recurToday.map(t => {
                    const done = recurDone.data?.has(`${t.id}|${selectedISO}`) ?? false;
                    return (
                      <div key={t.id} className="cald-recur" style={{ borderColor: t.color }}>
                        <span className="swatch-bar" style={{ background: t.color }} />
                        <input
                          type="checkbox"
                          checked={done}
                          onChange={(e) => { void toggleRecur(t, e.target.checked); }}
                          aria-label={`Mark ${t.title} done`}
                        />
                        <button type="button" className="cald-recur-body" onClick={() => setRecurEdit(t)}>
                          <div className="ev-title" style={{ textDecoration: done ? "line-through" : "none", opacity: done ? 0.55 : 1 }}>
                            {t.title}
                            <span className="ev-tag">repeats</span>
                          </div>
                          {(t.start_time || t.notes) && (
                            <div className="ev-notes">
                              {t.start_time ? fmtTime(t.start_time.slice(0, 5)) : ""}
                              {t.start_time && t.notes ? " · " : ""}
                              {t.notes ?? ""}
                            </div>
                          )}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}

              {!itemsQ.isLoading && allItems.length === 0 && recurToday.length === 0 && (
                <div className="cald-empty">
                  <strong>Nothing scheduled.</strong>
                  <div>Tap a time slot or the Add button to add an event, focus item, or recurring task.</div>
                </div>
              )}

            </>
          );
        })()}
        {!userId && (
          <div className="cald-timeline" style={{ padding: 22 }}>
            <div className="cald-empty">Sign in to see and add events on this day.</div>
          </div>
        )}
      </section>

      <AddEventDialog
        open={addOpen}
        onOpenChange={setAddOpen}
        userId={userId}
        defaultDate={selectedISO}
        defaultItemType={addItemType}
        defaultStartTime={addTimes?.start}
        defaultEndTime={addTimes?.end}
        onSaved={onSaved}
      />
      <AddEventDialog
        open={!!editEvent}
        onOpenChange={(v) => { if (!v) setEditEvent(null); }}
        userId={userId}
        defaultDate={editEvent?.event_date ?? selectedISO}
        event={editEvent}
        onSaved={onSaved}
      />
      <RecurringTaskDialog
        open={recurAddOpen}
        onOpenChange={setRecurAddOpen}
        userId={userId}
        defaultDate={selectedISO}
        onSaved={onRecurSaved}
      />
      <RecurringTaskDialog
        open={!!recurEdit}
        onOpenChange={(v) => { if (!v) setRecurEdit(null); }}
        userId={userId}
        task={recurEdit}
        onSaved={onRecurSaved}
      />
    </div>
  );
}


const CSS = `
.cald-layout{display:grid;grid-template-columns:1fr;gap:0;font-family:var(--font-body);color:var(--foreground);}
.cald-side{display:none;}
.cald-main{min-width:0;}
.cald-head{display:flex;align-items:flex-start;justify-content:space-between;margin-bottom:4px;gap:12px;}
.cald-head-date{display:flex;align-items:center;gap:10px;}
.cald-dayname{font-weight:900;font-size:26px;color:var(--foreground);letter-spacing:-0.3px;}
.cald-daydate{font-size:13px;color:var(--foreground);opacity:0.55;font-weight:500;}
.cald-step{width:32px;height:32px;border-radius:999px;border:1px solid var(--border);background:var(--card);color:var(--foreground);font-size:18px;font-weight:700;line-height:1;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;flex:none;transition:background .15s ease;}
.cald-step:hover{background:var(--background);}
.cald-today{border:none;background:none;cursor:pointer;padding:0 4px;font-family:var(--font-body);font-weight:700;font-size:12px;color:var(--teal-ink);text-decoration:underline;}
.cald-sub{font-size:13px;color:var(--muted-foreground);margin:6px 0 18px;}

.cald-addbtn{display:flex;align-items:center;justify-content:center;gap:6px;width:100%;background:var(--primary);border:none;border-radius:14px;padding:12px 0;font-family:var(--font-body);font-weight:700;font-size:13.5px;color:var(--primary-foreground);cursor:pointer;margin-bottom:10px;}
.cald-addbtn-focus{background:var(--card);color:var(--foreground);border:1.5px solid var(--foreground);}
.cald-addbtn-mobile{display:inline-flex;width:auto;padding:8px 14px;margin:0;border-radius:999px;font-size:12.5px;}
@media (min-width:820px){.cald-addbtn-mobile{display:none;}}

.cald-strip{display:flex;justify-content:space-between;gap:4px;margin:2px 0 14px;}
.cald-pill{flex:1;background:transparent;border:none;text-align:center;padding:8px 0 10px;border-radius:14px;cursor:pointer;font-family:var(--font-body);}
.cald-pill .dow{font-size:10px;font-weight:600;color:var(--foreground);opacity:0.5;text-transform:uppercase;letter-spacing:0.12em;}
.cald-pill .num{font-size:15px;font-weight:700;color:var(--foreground);margin-top:4px;}
.cald-pill .dot{width:4px;height:4px;border-radius:50%;background:#0F4A42;margin:4px auto 0;opacity:0;}
.cald-pill.has-events .dot{opacity:1;}
.cald-pill.selected{background:var(--primary);}
.cald-pill.selected .dow,.cald-pill.selected .num{color:var(--primary-foreground);opacity:1;}
.cald-pill.selected .dot{background:var(--tint);}

.cald-devbanner{display:flex;align-items:center;gap:12px;background:var(--card);border:1.5px solid var(--accent);border-radius:16px;padding:14px 16px;margin:0 0 16px;text-decoration:none;color:inherit;cursor:pointer;}
.cald-devbanner .icon-box{width:38px;height:38px;border-radius:10px;background:var(--tint);flex-shrink:0;display:flex;align-items:center;justify-content:center;font-size:17px;color:var(--foreground);}
.cald-devbanner .body{flex:1;min-width:0;}
.cald-devbanner .eyebrow{font-family:var(--font-heading);font-size:10px;font-weight:700;letter-spacing:0.12em;text-transform:uppercase;color:var(--teal-ink);margin-bottom:2px;}
.cald-devbanner .title{font-family:var(--font-heading);font-weight:500;font-size:17px;color:var(--foreground);}
.cald-devbanner .chevron{color:var(--foreground);opacity:0.35;font-size:16px;}

.cald-timeline{background:var(--card);border-radius:18px;padding:6px 0;position:relative;overflow:hidden;}
.cald-hour{display:flex;border-top:1px solid var(--border);cursor:pointer;box-sizing:border-box;}
.cald-hour:first-child{border-top:none;}
.cald-hour:hover{background:color-mix(in srgb, var(--foreground) 3%, transparent);}
.cald-hour-label{width:70px;flex-shrink:0;font-size:11.5px;font-weight:600;color:var(--foreground);opacity:0.35;padding:4px 0 0 20px;}
.cald-hour-track{flex:1;}
.cald-blocks{position:absolute;top:6px;left:70px;right:8px;pointer-events:none;}
.cald-block{position:absolute;pointer-events:auto;display:flex;gap:8px;border-radius:10px;border:1.5px solid transparent;padding:6px 10px;background:transparent;font-family:inherit;cursor:pointer;text-align:left;overflow:hidden;box-sizing:border-box;}
.cald-block .swatch-bar{width:3px;border-radius:2px;flex-shrink:0;}
.cald-block-body{min-width:0;flex:1;overflow:hidden;}
.cald-block .ev-title{font-size:12.5px;font-weight:700;color:var(--foreground);display:flex;align-items:center;gap:6px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
.cald-fcheck{display:inline-flex;align-items:center;justify-content:center;width:15px;height:15px;flex:none;border:1.5px solid var(--foreground);border-radius:4px;background:var(--card);color:var(--accent);font-size:10px;font-weight:800;cursor:pointer;vertical-align:-2px;margin-right:4px;}
.cald-fcheck.is-done{background:var(--primary);}
.cald-block .ev-tag{font-size:9px;font-weight:700;letter-spacing:0.12em;text-transform:uppercase;background:var(--primary);color:var(--primary-foreground);padding:1px 6px;border-radius:999px;}
.cald-block .ev-time{font-size:10.5px;font-weight:600;color:var(--foreground);opacity:0.75;margin-top:1px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
.cald-block .ev-notes{font-size:11px;color:var(--foreground);opacity:0.65;margin-top:2px;overflow:hidden;}
.cald-current-line{position:absolute;left:70px;right:8px;height:0;border-top:1.5px solid var(--danger);pointer-events:none;z-index:10;}
.cald-current-line::before{content:'';position:absolute;left:-6px;top:-3.5px;width:7px;height:7px;border-radius:50%;background:#E94560;}
.cald-current-label{position:absolute;left:-54px;top:-10px;font-size:9.5px;font-weight:700;color:var(--danger);background:var(--card);padding:1px 5px;border-radius:6px;box-shadow:0 1px 3px rgba(0,0,0,0.08);max-width:48px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;}
.cald-untimed{background:var(--card);border-radius:16px;padding:12px 16px 14px;display:flex;flex-direction:column;gap:8px;margin-top:12px;}
.cald-items-label{font-family:var(--font-heading);font-size:10px;font-weight:700;letter-spacing:0.12em;text-transform:uppercase;color:var(--foreground);opacity:0.5;}
.cald-items-label{font-family:var(--font-heading);font-size:10px;font-weight:700;letter-spacing:0.12em;text-transform:uppercase;color:var(--foreground);opacity:0.5;}
.cald-recur{display:flex;align-items:center;gap:10px;border:1.5px solid var(--border);border-radius:12px;padding:10px 12px;background:var(--background);}
.cald-recur .swatch-bar{width:4px;align-self:stretch;border-radius:3px;flex:none;}
.cald-recur input[type=checkbox]{width:17px;height:17px;flex:none;cursor:pointer;accent-color:var(--foreground);}
.cald-recur-body{flex:1;min-width:0;text-align:left;background:transparent;border:none;padding:0;font-family:inherit;cursor:pointer;}

.cald-event{width:100%;display:flex;align-items:stretch;gap:12px;border-radius:12px;border:1.5px solid transparent;padding:10px 14px;background:transparent;font-family:inherit;cursor:pointer;}
.cald-event .swatch-bar{width:4px;border-radius:3px;flex-shrink:0;}
.cald-event .ev-title{font-size:14px;font-weight:700;color:var(--foreground);display:flex;align-items:center;gap:8px;}
.cald-event .ev-tag{font-size:9.5px;font-weight:700;letter-spacing:0.12em;text-transform:uppercase;background:var(--primary);color:var(--primary-foreground);padding:2px 7px;border-radius:999px;}
.cald-event .ev-time{font-size:11.5px;font-weight:600;color:var(--foreground);opacity:0.75;margin-top:2px;}
.cald-event .ev-notes{font-size:12px;color:var(--foreground);opacity:0.65;margin-top:2px;overflow-wrap:anywhere;}
.cald-empty{padding:22px 8px;text-align:center;color:var(--muted-foreground);font-size:13px;}
.cald-empty strong{display:block;color:var(--foreground);font-size:14px;font-weight:800;margin-bottom:4px;}
.cald-wk,.cald-items-label .l-rest{display:none;}
/* Day view inside the Workspace (every width): the page header owns the date and the all-day card. */
.cald-emb .cald-head,.cald-emb .cald-sub,.cald-emb .cald-devbanner,.cald-emb .cald-event.dup,.cald-emb .cald-untimed.all-dup,.cald-emb .cald-items-label .l-all,.cald-emb .cald-side .cald-addbtn,.cald-emb .cald-legend-title{display:none;}
.cald-emb .cald-items-label .l-rest{display:inline;}
.cald-split{position:relative;display:inline-flex;align-items:stretch;}
.cald-split-main,.cald-split-caret{border:none;background:var(--primary);color:var(--primary-foreground);font-family:var(--font-body);font-weight:700;font-size:12.5px;cursor:pointer;}
.cald-split-main{padding:8px 14px;border-radius:999px;}
.cald-split-caret,.cald-split-menu{display:none;}
.cald-split-main:focus-visible,.cald-split-caret:focus-visible,.cald-overnight:focus-visible{outline:2px solid var(--ring);outline-offset:2px;}
.cald-overnight{display:block;width:100%;border:none;background:transparent;text-align:left;padding:0 20px;font-family:var(--font-body);font-size:11.5px;font-weight:600;color:var(--muted-foreground);cursor:pointer;}
.cald-overnight:hover{color:var(--foreground);background:color-mix(in srgb, var(--foreground) 3%, transparent);}
.cald-overnight + .cald-hour{border-top:1px solid var(--border);}
@media (min-width:900px){
  .cald-split-main{border-radius:999px 0 0 999px;padding:8px 10px 8px 15px;}
  .cald-split-caret{display:inline-flex;align-items:center;border-radius:0 999px 999px 0;padding:0 12px 0 9px;border-left:1px solid color-mix(in srgb, var(--primary-foreground) 30%, transparent);font-size:11px;}
  .cald-split-menu{display:block;position:absolute;top:calc(100% + 6px);left:0;z-index:60;min-width:180px;padding:6px;background:var(--card);border:1px solid var(--border);border-radius:14px;box-shadow:0 14px 36px rgba(0,0,0,.18);}
  .cald-split-menu button{display:flex;align-items:center;width:100%;min-height:38px;padding:0 12px;border:none;border-radius:10px;background:transparent;color:var(--foreground);font-family:var(--font-body);font-size:13px;font-weight:600;text-align:left;cursor:pointer;}
  .cald-split-menu button:hover{background:var(--muted);}
  .cald-split-menu button:disabled{opacity:.5;cursor:default;}
  .cald-emb .cald-legend{background:transparent;border-radius:0;padding:0;display:flex;flex-wrap:wrap;gap:6px;}
  .cald-emb .cald-legend-item{padding:3px 9px;border:1px solid var(--border);border-radius:999px;background:var(--card);font-size:11px;font-weight:500;gap:6px;white-space:nowrap;}
  .cald-emb .cald-legend-item .sw{width:8px;height:8px;border-radius:50%;}
  .cald-emb .cald-tlscroll{max-height:max(420px,calc(100vh - 240px));overflow-y:auto;border-radius:18px;overscroll-behavior:auto;}
  .cald-emb .cald-current-line{border-top:1.5px solid var(--underline);}
  .cald-emb .cald-current-line::before{background:var(--underline);}
  .cald-emb .cald-current-label{color:var(--foreground);}
}
@media (max-width:899px){
  .cald-emb .cald-strip{align-items:center;gap:2px;margin-top:0;}
  .cald-emb .cald-wk{display:inline-flex;align-items:center;justify-content:center;flex:none;width:24px;height:40px;border:none;background:transparent;color:var(--muted-foreground);font-family:var(--font-body);font-size:18px;font-weight:700;line-height:1;cursor:pointer;border-radius:10px;padding:0;}
  .cald-emb .cald-wk:hover{color:var(--foreground);}
}

@media (min-width:820px){
  .cald-layout{grid-template-columns:260px 1fr;gap:36px;}
  .cald-side{display:block;padding-right:32px;border-right:1px solid var(--border);}
  .cald-strip{display:none;}
  .cald-dayname{font-size:28px;}
  .cald-daydate{font-size:14px;}
  .cald-mini{background:var(--card);border-radius:16px;padding:16px;margin-bottom:20px;}
  .cald-mini-head{display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;font-size:13px;font-weight:700;color:var(--foreground);}
  .cald-mini-head .arrows{display:flex;gap:6px;}
  .cald-mini-head .arrows button{width:22px;height:22px;border-radius:50%;border:none;background:transparent;color:var(--foreground);cursor:pointer;font-family:inherit;font-size:14px;opacity:0.55;}
  .cald-mini-head .arrows button:hover{opacity:1;background:color-mix(in srgb, var(--foreground) 6%, transparent);}
  .cald-mini-grid{display:grid;grid-template-columns:repeat(7,1fr);gap:4px;text-align:center;}
  .cald-mini-grid .dow{font-size:9px;font-weight:700;color:var(--foreground);opacity:0.4;padding-bottom:4px;}
  .cald-mini-grid .day{font-size:11.5px;font-weight:600;color:var(--foreground);padding:5px 0;border-radius:8px;cursor:pointer;position:relative;background:transparent;border:none;font-family:inherit;}
  .cald-mini-grid .day.muted{opacity:0.25;}
  .cald-mini-grid .day.selected{background:var(--primary);color:var(--primary-foreground);}
  .cald-mini-grid .day.has-dot::after{content:'';position:absolute;bottom:1px;left:50%;transform:translateX(-50%);width:3px;height:3px;border-radius:50%;background:#0F4A42;}
  .cald-mini-grid .day.selected.has-dot::after{background:var(--tint);}
  .cald-legend{background:var(--card);border-radius:16px;padding:16px;}
  .cald-legend-title{font-family:var(--font-heading);font-size:10px;font-weight:700;letter-spacing:0.12em;text-transform:uppercase;color:var(--foreground);opacity:0.5;margin-bottom:10px;}
  .cald-legend-item{display:flex;align-items:center;gap:8px;font-size:12px;font-weight:600;color:var(--foreground);padding:5px 0;}
  .cald-legend-item .sw{width:10px;height:10px;border-radius:3px;flex-shrink:0;}
}
`;
