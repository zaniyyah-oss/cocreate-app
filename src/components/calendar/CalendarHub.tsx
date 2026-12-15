import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { AddEventDialog, useEventsWithRecurring, type UserEvent } from "@/routes/devotionals.$id";
import { RecurringTaskDialog } from "@/components/RecurringTaskDialog";
import {
  type RecurringTask,
  useRecurringTasks,
  useRecurringCompletions,
  expandOccurrences,
  toggleRecurringCompletion,
} from "@/lib/recurring-tasks";
import { TaskDetailsSheet, isChecklistDone } from "@/components/workspace/TodoChecklist";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { setShowHolidays, useShowHolidays } from "@/lib/us-holidays";
import {
  calendarDate,
  calendarWeek,
  calendarMonth,
  dateAt,
  calendarEventKind,
  eventKinds,
  type CalendarEntry,
} from "@/lib/calendar-layout";
import { ensureLinks, photoUrl } from "@/lib/gallery-storage";
import { CALENDAR_CSS } from "./styles";
import { layoutTimedEvents } from "@/lib/event-layout";
import { useCalendarEntries, useCalendarTasks, type CalendarTask } from "./data";

export function EntryPhotos({ paths }: { paths: string[] }) {
  const q = useQuery({
    queryKey: ["calendar-photos", paths],
    enabled: paths.length > 0,
    queryFn: async () => {
      await ensureLinks(paths.slice(0, 5));
      return paths.slice(0, 5).map((path) => ({ path, url: photoUrl(path) }));
    },
    staleTime: 30 * 60 * 1000,
  });
  return (
    <div className="ccal-photos">
      {(q.data ?? [])
        .filter((p) => p.url)
        .map((p, i) => (
          <img key={p.path} src={p.url!} alt={`Entry photo ${i + 1}`} width={48} height={48} />
        ))}
    </div>
  );
}
export function WorkspaceLink({
  entry,
  date,
  templateId,
  children,
  className,
}: {
  entry?: CalendarEntry;
  date: string;
  templateId: string | null;
  children: React.ReactNode;
  className?: string;
}) {
  const id = entry?.template_id ?? templateId;
  return id ? (
    <Link
      className={className}
      to="/devotionals/$id"
      params={{ id }}
      search={{ date, view: "today", ws: undefined, entry: undefined }}
    >
      {children}
    </Link>
  ) : (
    <span>{children}</span>
  );
}
export function CalendarHub({
  userId,
  view,
  date,
  onChange,
}: {
  userId: string | null;
  view: string;
  date: string;
  onChange: (view: string, date: string) => void;
}) {
  const qc = useQueryClient(),
    navigate = useNavigate();
  const showHol = useShowHolidays();
  const today = calendarDate(new Date());
  const selected = dateAt(date),
    week = calendarWeek(date),
    month = calendarMonth(date);
  const start = month[0]!,
    end = month.at(-1)!;
  const entriesQ = useCalendarEntries(start, end, userId),
    entries = new Map((entriesQ.data ?? []).map((e) => [e.entry_date, e]));
  const baseTasks = useCalendarTasks(userId);
  const recurringQ = useRecurringTasks(userId),
    recurringDone = useRecurringCompletions(userId, start, end);
  const recurringRows: CalendarTask[] = [];
  const recurringById = new Map<string, RecurringTask>();
  for (const [day, list] of expandOccurrences(
    (recurringQ.data ?? []).filter((t) => t.item_kind === "task"),
    start,
    end,
  ))
    for (const t of list) {
      const id = `recurring-task:${t.id}@${day}`;
      recurringById.set(id, t);
      recurringRows.push({
        entryId: "",
        templateId: "",
        day,
        item: {
          id,
          text: t.title,
          details: t.notes,
          done: recurringDone.data?.has(`${t.id}|${day}`) ?? false,
          recurring_id: t.id,
          due_date: day,
        },
      });
    }
  const tasks = {
    ...baseTasks,
    tasks: [...baseTasks.tasks, ...recurringRows],
    patch: async (
      t: CalendarTask,
      p: Partial<import("@/components/workspace/TodoChecklist").ChecklistItem>,
    ) => {
      const recur = recurringById.get(t.item.id);
      if (recur && userId && typeof p.done === "boolean") {
        await toggleRecurringCompletion(userId, recur.id, t.day, p.done);
        await qc.invalidateQueries({ queryKey: ["recurring-task-completions"] });
      } else await baseTasks.patch(t, p);
    },
  };

  const { map: events, tasksById } = useEventsWithRecurring(userId, start, end);
  const tplQ = useQuery({
    queryKey: ["platform-default-template-id"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("devotional_templates")
        .select("id")
        .eq("is_default" as any, true)
        .eq("status", "published")
        .maybeSingle();
      if (error) throw error;
      return data?.id ?? null;
    },
  });
  const templateId = tplQ.data ?? null;
  const [eventDate, setEventDate] = useState(date),
    [eventOpen, setEventOpen] = useState(false),
    [eventType, setEventType] = useState<"event" | "focus">("event"),
    [eventTime, setEventTime] = useState<string | undefined>(),
    [editEvent, setEditEvent] = useState<UserEvent | null>(null),
    [recur, setRecur] = useState<RecurringTask | null>(null),
    [recurOpen, setRecurOpen] = useState(false),
    [eventChoices, setEventChoices] = useState<string | null>(null);
  const [taskDate, setTaskDate] = useState<string | null>(null),
    [taskText, setTaskText] = useState(""),
    [saving, setSaving] = useState(false),
    [selectedTask, setSelectedTask] = useState<string | null>(null);
  const [miniMonth, setMiniMonth] = useState(date.slice(0, 7));
  useEffect(() => setMiniMonth(date.slice(0, 7)), [date]);
  const refreshEvents = () => {
    qc.invalidateQueries({ queryKey: ["user-events"] });
    qc.invalidateQueries({ queryKey: ["cal-day"] });
    tasks.refresh();
  };
  const addEvent = (day: string, kind: "event" | "focus" = "event", time?: string) => {
    setEventDate(day);
    setEventType(kind);
    setEventTime(time);
    setEventOpen(true);
    setEventChoices(null);
  };
  const edit = (ev: UserEvent) => {
    if (ev.id.startsWith("holiday:")) return;
    if (ev.id.startsWith("recur:")) {
      const [id, od] = ev.id.slice(6).split("@");
      const t = id ? tasksById.get(id) : null;
      if (t) {
        setRecur({ ...t, occurrence_date: od ?? ev.event_date });
        setRecurOpen(true);
      }
      return;
    }
    setEditEvent(ev);
  };
  const error = (e: unknown) => toast.error("Could not save this change. Please try again.");
  const taskRows = (day: string) => tasks.tasks.filter((t) => t.day === day);
  const renderTasks = (rows: CalendarTask[], context: string) => (
    <div className="ccal-tasks">
      {rows.map((t) => (
        <div className="ccal-task" key={t.item.id}>
          <TaskToggle
            done={isChecklistDone(t.item)}
            label={`Complete ${t.item.text} (${context})`}
            save={(done) => tasks.patch(t, { done, status: done ? "done" : "not_started" })}
          />
          <button
            className={isChecklistDone(t.item) ? "done" : ""}
            onClick={() => {
              const r = recurringById.get(t.item.id);
              if (r) {
                setRecur(r);
                setRecurOpen(true);
              } else setSelectedTask(t.item.id);
            }}
          >
            {t.item.text}
          </button>
        </div>
      ))}
    </div>
  );
  const renderEvent = (ev: UserEvent) => (
    <button
      className="ccal-event"
      data-kind={calendarEventKind(ev)}
      key={ev.id}
      onClick={(e) => {
        e.stopPropagation();
        edit(ev);
      }}
      title={ev.title ?? ""}
    >
      <i />
      <span>
        {ev.start_time && <small>{dateAtTime(ev.start_time)} </small>}
        {ev.title?.trim() ||
          (ev.event_type === "bible_study"
            ? "Bible study"
            : ev.event_type === "prayer_meeting"
              ? "Prayer meeting"
              : ev.event_type === "mentor_meeting"
                ? "Discipleship"
                : "Event")}
      </span>
    </button>
  );
  // Phones select the day in place (the card under the grid shows it); wider screens open Day.
  const pickDay = (day: string) =>
    onChange(window.matchMedia("(max-width:639px)").matches ? "month" : "day", day);
  const step = (n: number) => {
    const d = dateAt(date);
    if (view === "month") d.setMonth(d.getMonth() + n, 1);
    else d.setDate(d.getDate() + n * (view === "week" ? 7 : 1));
    onChange(view, calendarDate(d));
  };
  const title =
    view === "month"
      ? selected.toLocaleDateString("en-US", { month: "long", year: "numeric" })
      : view === "week"
        ? `${dateAt(week[0]!).toLocaleDateString("en-US", { month: "short", day: "numeric" })} – ${dateAt(week[6]!).toLocaleDateString("en-US", { month: dateAt(week[0]!).getMonth() !== dateAt(week[6]!).getMonth() ? "short" : undefined, day: "numeric" })}`
        : selected.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" });
  const subtitle =
    view === "month"
      ? "What came up again and again this month. Use it to plan your next studies."
      : view === "week"
        ? "Your week at a glance: what you wrote, what’s planned, and what’s due."
        : "Set aside time, then come back to the workspace to be present in it.";
  const allToday = events.get(date) ?? [],
    entry = entries.get(date);
  const miniDays = calendarMonth(miniMonth + "-01");
  const monthlyCount = (entriesQ.data ?? []).filter((e) =>
    e.entry_date.startsWith(date.slice(0, 7)),
  ).length;
  const dueWeek = tasks.tasks.filter((t) => week.includes(t.day) && !isChecklistDone(t.item));
  const old = tasks.tasks.some((t) => t.day < week[0]! && !isChecklistDone(t.item));
  const selTask = tasks.tasks.find((t) => t.item.id === selectedTask);
  return (
    <div className="ccal" data-view={view}>
      <style dangerouslySetInnerHTML={{ __html: CALENDAR_CSS }} />
      <header className="ccal-head">
        <div>
          <span className="ccal-label">Calendar</span>
          <div className="ccal-title">
            <h1>
              <span className="ccal-titlefull">{title}</span>
              <span className="ccal-titlecompact">
                {selected.toLocaleDateString("en-US", {
                  weekday: "short",
                  month: "short",
                  day: "numeric",
                })}
              </span>
            </h1>
            <div className="ccal-step">
              <button
                className="ccal-btn arrow"
                aria-label="Previous period"
                onClick={() => step(-1)}
              >
                ‹
              </button>
              <button className="ccal-btn" onClick={() => onChange(view, today)}>
                Today
              </button>
              <button className="ccal-btn arrow" aria-label="Next period" onClick={() => step(1)}>
                ›
              </button>
            </div>
            <details className="ccal-daymenu">
              <summary role="button" aria-label="More calendar actions">•••</summary>
              <div className="ccal-daymenuitems">
                <button
                  className="ccal-btn"
                  disabled={!userId || !templateId}
                  onClick={(e) => {
                    setTaskDate(date);
                    e.currentTarget.closest("details")?.removeAttribute("open");
                  }}
                >
                  + To-do
                </button>
                <button
                  className="ccal-btn primary"
                  disabled={!userId}
                  onClick={(e) => {
                    setEventChoices(date);
                    e.currentTarget.closest("details")?.removeAttribute("open");
                  }}
                >
                  + Event
                </button>
                <label className="ccal-hol">
                  <input
                    type="checkbox"
                    checked={showHol}
                    onChange={(e) => setShowHolidays(e.target.checked)}
                  />
                  US holidays
                </label>
              </div>
            </details>
          </div>
          <p className="ccal-sub">{subtitle}</p>
        </div>
        <div className="ccal-controls">
          <div className="ccal-toggle" aria-label="Calendar view">
            {["day", "week", "month"].map((v) => (
              <button
                key={v}
                className={view === v ? "active" : ""}
                aria-pressed={view === v}
                onClick={() => onChange(v, date)}
              >
                {v[0]!.toUpperCase() + v.slice(1)}
              </button>
            ))}
          </div>
          <label className="ccal-hol">
            <input
              type="checkbox"
              checked={showHol}
              onChange={(e) => setShowHolidays(e.target.checked)}
            />
            US holidays
          </label>
          <button
            className="ccal-btn"
            onClick={() => setTaskDate(date)}
            disabled={!userId || !templateId}
          >
            + To-do
          </button>
          <button
            className="ccal-btn primary"
            onClick={() => setEventChoices(date)}
            disabled={!userId}
          >
            + Event
          </button>
        </div>
      </header>
      {(entriesQ.isError || tasks.q.isError) && (
        <p role="alert">
          Could not load your calendar.{" "}
          <button
            onClick={() => {
              entriesQ.refetch();
              tasks.q.refetch();
            }}
          >
            Try again
          </button>
        </p>
      )}
      <div className="ccal-body">
        <main className="ccal-main">
          {view === "day" ? (
            <>
              <nav className="ccal-weekstrip" aria-label="Choose a day this week">
                {week.map((day) => {
                  const d = dateAt(day);
                  return (
                    <button
                      key={day}
                      className={"ccal-ws-day" + (day === date ? " selected" : "")}
                      aria-label={`Open ${d.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}`}
                      aria-current={day === date ? "date" : undefined}
                      onClick={() => onChange("day", day)}
                    >
                      <small>{d.toLocaleDateString("en-US", { weekday: "narrow" })}</small>
                      <span>{d.getDate()}</span>
                      {entries.has(day) && <i aria-label="Workspace entry" />}
                    </button>
                  );
                })}
              </nav>
              <div className="ccal-card ccal-entry">
                <div className="ccal-entrycopy">
                  {entry && <span className="ccal-chip">Entry started</span>}
                  <span
                    className="ccal-label"
                    style={{ display: "inline", marginLeft: entry ? 8 : 0 }}
                  >
                    Today's workspace
                  </span>
                  <h2>
                    {entry?.title ?? `Open ${date === today ? "today’s" : "this day’s"} workspace`}
                  </h2>
                  {entry?.preview && (
                    <p>
                      <b>{entry.has_where ? "Where are you: " : ""}</b>
                      {entry.preview}
                    </p>
                  )}
                </div>
                {entry && <EntryPhotos paths={entry.photo_paths} />}
                <WorkspaceLink
                  entry={entry}
                  templateId={templateId}
                  date={date}
                  className="ccal-btn primary"
                >
                  Open workspace →
                </WorkspaceLink>
              </div>
              <div className="ccal-daybody">
                <Schedule
                  date={date}
                  items={allToday.filter((e) => e.start_time)}
                  allDay={
                    <>
                      <PlanLabel userId={userId} date={date} />
                      {allToday.filter((e) => !e.start_time).map(renderEvent)}
                    </>
                  }
                  onEdit={edit}
                  onAdd={(time) => addEvent(date, "event", time)}
                />
                <div className="ccal-dayextras">
                  <section className="ccal-card ccal-due">
                    <div className="ccal-rowhead">
                      <span className="ccal-label">
                        Due {date === today ? "today" : "this day"}
                      </span>
                      <Link className="ccal-link ccal-duelink" to="/notes/todos">
                        All to-dos →
                      </Link>
                    </div>
                    {renderTasks(taskRows(date), "day")}
                    {!taskRows(date).length && <p className="ccal-small">Nothing due.</p>}
                    <button className="ccal-add" onClick={() => setTaskDate(date)}>
                      + Add a to-do for {date === today ? "today" : "this day"}
                    </button>
                  </section>
                  <section className="ccal-card ccal-allday">
                    <span className="ccal-label">All day</span>
                    <PlanLabel userId={userId} date={date} />
                    {allToday.filter((e) => !e.start_time).map(renderEvent)}
                    {!allToday.some((e) => !e.start_time) && (
                      <p className="ccal-small">Nothing else all-day.</p>
                    )}
                  </section>
                </div>
              </div>
            </>
          ) : view === "week" ? (
            <div className="ccal-week">
              {week.map((day) => {
                const d = dateAt(day),
                  e = entries.get(day);
                return (
                  <section
                    key={day}
                    className={"ccal-col" + (day === today ? " today" : "")}
                    aria-label={d.toLocaleDateString("en-US", {
                      weekday: "long",
                      month: "short",
                      day: "numeric",
                    })}
                  >
                    <div className="ccal-colhead">
                      <small>{d.toLocaleDateString("en-US", { weekday: "short" })}</small>
                      <span className="ccal-daynum">{d.getDate()}</span>
                    </div>
                    {e ? (
                      <WorkspaceLink
                        entry={e}
                        date={day}
                        templateId={templateId}
                        className="ccal-weekentry"
                      >
                        <strong>✓ Entry</strong>
                        <p>{e.preview || e.title}</p>
                        <b>Open →</b>
                      </WorkspaceLink>
                    ) : (
                      <div className="ccal-notyet">Not yet</div>
                    )}
                    <PlanLabel userId={userId} date={day} />
                    {(events.get(day) ?? []).map(renderEvent)}
                    {renderTasks(taskRows(day), "week")}
                    <button className="ccal-add" onClick={() => setEventChoices(day)}>
                      + Add
                    </button>
                  </section>
                );
              })}
            </div>
          ) : (
            <div className="ccal-month">
              {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
                <div className="ccal-dow" key={d}>
                  {d[0]}
                  <span className="ccal-dowrest">{d.slice(1)}</span>
                </div>
              ))}
              {month.map((day) => {
                const ev = events.get(day) ?? [],
                  e = entries.get(day),
                  due = taskRows(day),
                  other = day.slice(0, 7) !== date.slice(0, 7);
                return (
                  <div
                    role="button"
                    tabIndex={0}
                    aria-label={`Open ${dateAt(day).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}`}
                    key={day}
                    className={
                      "ccal-cell" +
                      (day === today ? " today" : "") +
                      (day === date ? " selected" : "") +
                      (e ? " has-entry" : "") +
                      (other ? " other" : "")
                    }
                    aria-current={day === date ? "date" : undefined}
                    onClick={() => pickDay(day)}
                    onKeyDown={(k) => {
                      if (k.key === "Enter" || k.key === " ") {
                        k.preventDefault();
                        pickDay(day);
                      }
                    }}
                  >
                    <div className="ccal-cellhead">
                      <span className="ccal-daynum">{dateAt(day).getDate()}</span>
                      {e && <span className="ccal-entrytag">✓ Entry</span>}
                    </div>
                    {ev.length > 0 && (
                      <span className="ccal-dots" aria-hidden="true">
                        {ev.slice(0, 3).map((x) => (
                          <i key={x.id} style={{ background: `var(--ce-${calendarEventKind(x)})` }} />
                        ))}
                      </span>
                    )}
                    <PlanLabel userId={userId} date={day} />
                    {ev.slice(0, 2).map(renderEvent)}
                    {ev.length > 2 && <div className="ccal-more">+{ev.length - 2} more</div>}
                    {due.length > 0 && (
                      <details
                        className="ccal-monthtasks"
                        onClick={(e) => e.stopPropagation()}
                        onKeyDown={(e) => e.stopPropagation()}
                      >
                        <summary className="ccal-count" aria-label={`Show to-dos for ${day}`}>
                          ☐ {due.length} to-do{due.length === 1 ? "" : "s"}
                        </summary>
                        {renderTasks(due, "month")}
                      </details>
                    )}
                  </div>
                );
              })}
              <div className="ccal-legend">
                <span>
                  <b />
                  Tinted = you wrote an entry
                </span>
                <span>
                  <i />
                  Dots = events
                </span>
              </div>
            </div>
          )}
          {view === "month" && (
            <section className="ccal-card ccal-selday" aria-label="Selected day">
              <div className="ccal-rowhead">
                <span className="ccal-label">
                  {selected.toLocaleDateString("en-US", {
                    weekday: "long",
                    month: "short",
                    day: "numeric",
                  })}
                </span>
                <button className="ccal-link" onClick={() => onChange("day", date)}>
                  Open day →
                </button>
              </div>
              {entry && (
                <p className="ccal-selentry">
                  <b>✓ Entry</b>
                  {(entry.preview || entry.title) && <> · {entry.preview || entry.title}</>}
                </p>
              )}
              {allToday.map(renderEvent)}
              {taskRows(date).length > 0 && renderTasks(taskRows(date), "selected day")}
              {!entry && !allToday.length && !taskRows(date).length && (
                <p className="ccal-small">Nothing written or planned for this day yet.</p>
              )}
            </section>
          )}
        </main>
        <aside className="ccal-side" aria-label="Calendar side panel">
          <section className="ccal-card ccal-minicard">
            <div className="ccal-minihead">
              <span>
                {dateAt(miniMonth + "-01").toLocaleDateString("en-US", {
                  month: "long",
                  year: "numeric",
                })}
              </span>
              <span>
                <button
                  className="ccal-btn arrow"
                  aria-label="Previous mini month"
                  onClick={() => {
                    const d = dateAt(miniMonth + "-01");
                    d.setMonth(d.getMonth() - 1);
                    setMiniMonth(calendarDate(d).slice(0, 7));
                  }}
                >
                  ‹
                </button>
                <button
                  className="ccal-btn arrow"
                  aria-label="Next mini month"
                  onClick={() => {
                    const d = dateAt(miniMonth + "-01");
                    d.setMonth(d.getMonth() + 1);
                    setMiniMonth(calendarDate(d).slice(0, 7));
                  }}
                >
                  ›
                </button>
              </span>
            </div>
            <MiniDays
              days={miniDays}
              miniMonth={miniMonth}
              today={today}
              date={date}
              userId={userId}
              onPick={(day) => onChange(view, day)}
            />
            <p className="ccal-small">• A day you filled in your workspace</p>
          </section>
          <section className="ccal-card">
            <div className="ccal-rowhead">
              <span className="ccal-label">Due this week</span>
              <Link className="ccal-link" to="/notes/todos">
                All to-dos →
              </Link>
            </div>
            {week
              .filter((day) => dueWeek.some((t) => t.day === day))
              .map((day) => (
                <div key={day}>
                  <h3 className="ccal-dueday">
                    {dateAt(day).toLocaleDateString("en-US", { weekday: "short", day: "numeric" })}
                  </h3>
                  {renderTasks(
                    dueWeek.filter((t) => t.day === day),
                    "side panel",
                  )}
                </div>
              ))}
            {!dueWeek.length && <p className="ccal-small">Nothing due this week.</p>}
            {old && (
              <Link className="ccal-old" to="/notes/todos">
                Some to-dos are from earlier weeks · Tidy up →
              </Link>
            )}
          </section>
          <Link className="ccal-allrow" to="/calendar/entries">
            <span>View all entries</span>
            <span aria-hidden="true">→</span>
          </Link>
          <section className="ccal-card tint ccal-entrycount">
            <span className="ccal-label">Your entries</span>
            <strong>
              {monthlyCount} day{monthlyCount === 1 ? "" : "s"} this month
            </strong>
            <p className="ccal-small">
              Every day you fill in your workspace is saved as an entry you can come back to.
            </p>
            <Link className="ccal-link" to="/calendar/entries">
              View all entries →
            </Link>
          </section>
          <div className="ccal-key">
            {eventKinds.map((name, i) => (
              <span key={name}>
                <i style={{ background: `var(--ce-${i})` }} />
                {name}
              </span>
            ))}
          </div>
        </aside>
      </div>
      <Dialog
        open={!!eventChoices}
        onOpenChange={(v) => {
          if (!v) setEventChoices(null);
        }}
      >
        <DialogContent>
          <DialogTitle>Add to this day</DialogTitle>
          <DialogDescription>Choose what you want to plan.</DialogDescription>
          <div className="ccal-controls">
            <button className="ccal-btn primary" onClick={() => addEvent(eventChoices ?? date)}>
              Event
            </button>
            <button
              className="ccal-btn"
              onClick={() => {
                setTaskDate(eventChoices ?? date);
                setEventChoices(null);
              }}
            >
              To-do
            </button>
            <button className="ccal-btn" onClick={() => addEvent(eventChoices ?? date, "focus")}>
              Focus item
            </button>
            <button
              className="ccal-btn"
              onClick={() => {
                setEventDate(eventChoices ?? date);
                setRecur(null);
                setRecurOpen(true);
                setEventChoices(null);
              }}
            >
              Recurring item
            </button>
          </div>
        </DialogContent>
      </Dialog>
      <Dialog
        open={!!taskDate}
        onOpenChange={(v) => {
          if (!v) {
            setTaskDate(null);
            setTaskText("");
          }
        }}
      >
        <DialogContent>
          <DialogTitle>New to-do</DialogTitle>
          <DialogDescription>Add a task to the day you choose.</DialogDescription>
          <form
            className="ccal-form"
            onSubmit={async (e) => {
              e.preventDefault();
              if (!templateId || !taskDate || !taskText.trim()) return;
              setSaving(true);
              try {
                await tasks.add(templateId, taskDate, taskText);
                setTaskDate(null);
                setTaskText("");
              } catch (e) {
                error(e);
              } finally {
                setSaving(false);
              }
            }}
          >
            <label>
              To-do
              <input
                aria-label="To-do title"
                autoFocus
                value={taskText}
                onChange={(e) => setTaskText(e.target.value)}
                required
              />
            </label>
            <label>
              Due day
              <input
                aria-label="Due day"
                type="date"
                value={taskDate ?? date}
                onChange={(e) => setTaskDate(e.target.value)}
                required
              />
            </label>
            <button className="ccal-btn primary" disabled={saving || !taskText.trim()}>
              {saving ? "Saving…" : "Add to-do"}
            </button>
          </form>
        </DialogContent>
      </Dialog>
      {selTask && (
        <TaskDetailsSheet
          item={selTask.item}
          day={selTask.day}
          todayISO={today}
          onClose={() => setSelectedTask(null)}
          onUpdate={(p) => void tasks.patch(selTask, p).catch(error)}
          onMove={(day) => void tasks.move(selTask, day).catch(error)}
          onRemove={() => void tasks.remove(selTask).catch(error)}
          onGoToDate={(day) =>
            navigate({
              to: "/devotionals/$id",
              params: { id: selTask.templateId },
              search: { date: day, view: "today", ws: undefined, entry: undefined },
            })
          }
        />
      )}
      <AddEventDialog
        open={eventOpen}
        onOpenChange={setEventOpen}
        userId={userId}
        defaultDate={eventDate}
        defaultItemType={eventType}
        defaultStartTime={eventTime}
        onSaved={refreshEvents}
      />
      <AddEventDialog
        open={!!editEvent}
        onOpenChange={(v) => {
          if (!v) setEditEvent(null);
        }}
        userId={userId}
        defaultDate={editEvent?.event_date ?? date}
        event={editEvent}
        onSaved={refreshEvents}
      />
      <RecurringTaskDialog
        open={recurOpen}
        onOpenChange={setRecurOpen}
        task={recur}
        userId={userId}
        defaultDate={eventDate}
        onSaved={() => {
          qc.invalidateQueries({ queryKey: ["recurring-tasks"] });
          qc.invalidateQueries({ queryKey: ["recurring-task-completions"] });
        }}
      />
    </div>
  );
}
function MiniDays({
  days,
  miniMonth,
  today,
  date,
  userId,
  onPick,
}: {
  days: string[];
  miniMonth: string;
  today: string;
  date: string;
  userId: string | null;
  onPick: (s: string) => void;
}) {
  const q = useCalendarEntries(days[0]!, days.at(-1)!, userId);
  const dates = new Set(q.data?.map((e) => e.entry_date));
  return (
    <div className="ccal-mini">
      {["S", "M", "T", "W", "T", "F", "S"].map((d, i) => (
        <small key={i}>{d}</small>
      ))}
      {days.map((day) => (
        <button
          key={day}
          aria-label={`Select ${dateAt(day).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}`}
          className={
            (day === today ? "today " : "") +
            (day === date ? "selected " : "") +
            (dates.has(day) ? "has-entry " : "") +
            (day.slice(0, 7) !== miniMonth ? "other" : "")
          }
          onClick={() => onPick(day)}
        >
          {dateAt(day).getDate()}
        </button>
      ))}
    </div>
  );
}
function dateAtTime(t: string) {
  const [h, m] = t.split(":").map(Number);
  return `${((h! + 11) % 12) + 1}${m ? ":" + String(m).padStart(2, "0") : ""} ${h! >= 12 ? "PM" : "AM"}`;
}
function Schedule({
  date,
  items,
  allDay,
  onEdit,
  onAdd,
}: {
  date: string;
  items: UserEvent[];
  allDay: React.ReactNode;
  onEdit: (e: UserEvent) => void;
  onAdd: (time: string) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    const refresh = () => setNow(new Date());
    refresh();
    const clock = window.setInterval(refresh, 60_000);
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.clearInterval(clock);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);
  useEffect(() => {
    if (ref.current) ref.current.scrollTop = 7 * 56;
  }, [date]);
  return (
    <section className="ccal-card ccal-schedule">
      <div className="ccal-rowhead">
        <span className="ccal-label">Schedule</span>
        <span className="ccal-small">7 AM – 9 PM · scroll for more</span>
      </div>
      <div className="ccal-scheduleallday">{allDay}</div>
      <div className="ccal-scroll" ref={ref}>
        <div className="ccal-hours">
          {Array.from({ length: 24 }, (_, i) => (
            <button
              className="ccal-hour"
              key={i}
              aria-label={`Add event at ${dateAtTime(String(i) + ":00")}`}
              onClick={() => onAdd(String(i).padStart(2, "0") + ":00")}
            >
              <span>{dateAtTime(String(i) + ":00")}</span>
            </button>
          ))}
          {now && calendarDate(now) === date && (
            <div className="ccal-now" role="separator" aria-label="Current time" style={{ top: (now.getHours() + now.getMinutes() / 60) * 56 }}>
              <span>{dateAtTime(`${now.getHours()}:${now.getMinutes()}`)}</span>
            </div>
          )}
          <div className="ccal-scheduled">
            {layoutTimedEvents(items, 56).map((e) => (
              <button
                key={e.id}
                type="button"
                className="ccal-event ccal-duration"
                data-kind={calendarEventKind(e)}
                style={{
                  top: e._top,
                  height: e._height,
                  left: `calc(${e._col * 100 / e._cols}% + 2px)`,
                  width: `calc(${100 / e._cols}% - 4px)`,
                  ...(e.color ? { "--ev": e.color } : {}),
                } as React.CSSProperties}
                onClick={() => onEdit(e)}
              >
                <strong>{e.title?.trim() || (e.event_type === "bible_study" ? "Bible study" : e.event_type === "prayer_meeting" ? "Prayer meeting" : e.event_type === "mentor_meeting" ? "Discipleship" : "Event")}</strong>
                <small>{dateAtTime(e.start_time!)}{e.end_time && ` – ${dateAtTime(e.end_time)}`}</small>
                {e.notes && <span className="ccal-eventnotes">{e.notes}</span>}
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
function PlanLabel({ userId, date }: { userId: string | null; date: string }) {
  const q = useQuery({
    queryKey: ["calendar-plan-labels", userId],
    enabled: !!userId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("plan_assignments" as any)
        .select("id,start_date,plans(name,length_days)")
        .eq("user_id", userId!)
        .order("start_date", { ascending: false })
        .limit(200);
      if (error) throw error;
      return (data ?? []) as unknown as {
        id: string;
        start_date: string;
        plans: { name: string; length_days: number };
      }[];
    },
  });
  const active = (q.data ?? [])
    .map((a) => ({
      ...a,
      day: Math.round((dateAt(date).getTime() - dateAt(a.start_date).getTime()) / 86400000) + 1,
    }))
    .find((a) => a.day >= 1 && a.day <= a.plans.length_days);
  return active ? (
    <Link
      className="ccal-plan"
      to="/plans/focus/$date"
      params={{ date }}
      onClick={(e) => e.stopPropagation()}
    >
      {active.plans.name} · Day {active.day}
    </Link>
  ) : null;
}

function TaskToggle({
  done,
  label,
  save,
}: {
  done: boolean;
  label: string;
  save: (done: boolean) => Promise<void>;
}) {
  const [checked, setChecked] = useState(done),
    [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!busy) setChecked(done);
  }, [done, busy]);
  return (
    <input
      type="checkbox"
      aria-label={label}
      checked={checked}
      disabled={busy}
      onChange={async (e) => {
        const next = e.target.checked;
        setChecked(next);
        setBusy(true);
        try {
          await save(next);
        } catch {
          setChecked(done);
          toast.error("Could not save this change. Please try again.");
        } finally {
          setBusy(false);
        }
      }}
    />
  );
}
