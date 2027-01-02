import { isPickableColor } from "@/lib/brand-palette";
import { createFileRoute, Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { supabase } from "@/integrations/supabase/client";
import {
  CATEGORY_COLORS,
  createEventCategory,
  deleteEventCategory,
  updateEventCategory,
  useEventCategories,
  type EventCategory,
} from "@/lib/event-categories";
import { deleteStudyOnly } from "@/lib/study-delete";
import { useRecurringOccurrences, useRecurringTasks, useRecurringCompletions, expandOccurrences, occurrenceOn, toggleRecurringCompletion, skipOccurrence, moveOccurrence, type RecurringTask } from "@/lib/recurring-tasks";
import { RecurringTaskDialog } from "@/components/RecurringTaskDialog";
import { EventRepeatFields } from "@/components/EventRepeatFields";
import { repeatRuleError, type EventRepeatRule } from "@/lib/event-recurrence";
import { fetchCalendarEventRows } from "@/lib/calendar-events";
import { useShowHolidays, holidaysInRange } from "@/lib/us-holidays";
import type { Database } from "@/integrations/supabase/types";
import { trackEvent } from "@/lib/track";
import { WorkspaceSection } from "@/components/workspace/WorkspaceSection";
import { DeleteConfirmModal } from "@/components/DeleteConfirmModal";

import { RichTextField, stripHtml } from "@/components/RichTextField";
import type { Editor } from "@tiptap/react";
import { ReadStudyLog } from "@/components/workspace/ReadStudyLog";
import { TodoChecklist } from "@/components/workspace/TodoChecklist";
import { PrayerList } from "@/components/workspace/PrayerList";
import { SavedPrayersButton } from "@/components/workspace/SavedPrayers";
import { normalizePrayers, receiveMovedPrayer, type PrayerItem } from "@/lib/prayer-list";
import { syncFocusTodo, removeFocusTodo, ensureDayFocusTodos } from "@/lib/focus-tasks";
import { mergeDayFocusTodos } from "@/lib/focus-todo-list";
import { resolveDayEntry, updateEntryPrayers } from "@/lib/day-entry";
import { WorkspaceEditor } from "@/components/workspace/WorkspaceEditor";
import { AppShell, studioHref } from "@/components/AppShell";
import { MobileWorkspaceTop, EditedTodayRow } from "@/components/workspace/MobileWorkspaceTop";
import { isEventOver } from "@/lib/event-over";
import { eventDateError, eventsByDay, sortDayEvents } from "@/lib/event-span";
import { SectionTabs } from "@/components/workspace/SectionTabs";
import { ExpandIcon } from "@/components/workspace/ExpandIcon";
import type { EditedItem } from "@/lib/edited-today";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { CalendarDayView } from "@/components/CalendarDayView";
import { BookTagger, useBibleBooks } from "@/components/BookTagger";
import { TopicPicker, useAllTopics } from "@/components/TopicPicker";
import { TodoStatusSelect, TodoStatusSelectStyles } from "@/components/TodoStatusSelect";
import { PlanDayBanner } from "@/components/PlanDayBanner";


type Template = Database["public"]["Tables"]["devotional_templates"]["Row"];
type Entry = Database["public"]["Tables"]["devotional_entries"]["Row"] & {
  where_text?: string | null;
  scripture_reference?: string | null;
  scripture_text?: string | null;
  todo_text?: string | null;
  todo_items?: TodoItem[] | null;
  entry_title?: string | null;
  entry_subtitle?: string | null;
};

type Topic = Database["public"]["Tables"]["topics"]["Row"];

type TodoStatus = "not_started" | "in_progress" | "done";

type TodoItem = {
  id: string;
  text: string;
  done: boolean;
  due_date?: string | null;
  /** Tri-state status. `done` stays in sync for older rows / calendar reads. */
  status?: TodoStatus;
  /** Rich-text detail, only surfaced in focus mode. */
  details?: string | null;
  /** Day the task was originally written (kept when moved). */
  written_on?: string | null;
  recurring_id?: string | null;
  /** Set when this to-do is the check-off for a calendar focus item. */
  focus_event_id?: string | null;
};

const todoStatusOf = (it: TodoItem): TodoStatus =>
  it.status ?? (it.done ? "done" : "not_started");

/** Task title field that grows to a second (and third) row instead of
 *  truncating, so a long task and its due date are both visible. */
function TodoTextArea({
  value, done, onChange,
}: { value: string; done: boolean; onChange: (v: string) => void }) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const fit = () => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  };
  useEffect(fit, [value]);
  // Width changes (rotation, sidebar, focus mode) change how many rows the text
  // needs, so re-measure whenever the field is resized — not just when typing.
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => fit());
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return (
    <textarea
      ref={ref}
      rows={1}
      className={`de-todo-text${done ? " done" : ""}`}
      placeholder="A small, specific step"
      value={value}
      onInput={fit}
      onChange={(e) => onChange(e.target.value)}
      onKeyDown={(e) => { if (e.key === "Enter") e.preventDefault(); }}
    />
  );
}


export const Route = createFileRoute("/devotionals/$id")({
  component: EntryPage,
  validateSearch: (s: Record<string, unknown>) => ({
    date: typeof s.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s.date) ? s.date : undefined,
    view: s.view === "week" || s.view === "month" ? (s.view as "week" | "month") : ("today" as const),
    ws: typeof s.ws === "string" ? s.ws : undefined,
    entry: typeof s.entry === "string" ? s.entry : undefined,
  }),

  errorComponent: ({ error }) => (
    <div style={{ minHeight: "100vh", background: "var(--background)", fontFamily: "var(--font-body)", padding: 80, textAlign: "center" }}>
      <h1 style={{ color: "var(--foreground)", fontWeight: 900 }}>This devotional didn't load</h1>
      <p style={{ color: "var(--muted-foreground)" }}>{error instanceof Error ? error.message : String(error)}</p>
      <Link to="/devotionals" style={{ color: "var(--foreground)", fontWeight: 700 }}>Back to Devotionals</Link>
    </div>
  ),
  notFoundComponent: () => (
    <div style={{ minHeight: "100vh", background: "var(--background)", fontFamily: "var(--font-body)", padding: 80, textAlign: "center" }}>
      <h1 style={{ color: "var(--foreground)", fontWeight: 900 }}>Template not found</h1>
      <Link to="/devotionals" style={{ color: "var(--foreground)", fontWeight: 700 }}>Back to Devotionals</Link>
    </div>
  ),
  head: () => ({
    meta: [
      { title: "Workspace — CoCreate" },
      { name: "description", content: "Where are you, Read, Pray, To-Do, Workspace." },
      { property: "og:title", content: "Workspace — CoCreate" },
      { property: "og:description", content: "Reflect, pray, study Scripture, and organize your daily writing with CoCreate." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
});


const TOPIC_COLORS: Record<string, string> = {
  amber: "#F5B301", teal: "#0F4A42", lime: "#DCE07A", "light-green": "#C7E39B",
  coral: "#FF340C", navy: "#181A4D", cream: "#FBF8ED", brown: "#441B07",
};
const topicColor = (k?: string | null) => (k && TOPIC_COLORS[k]) || "#0F4A42";
const hexToRgba = (hex: string, alpha: number) => {
  const h = hex.replace("#", "");
  const n = h.length === 3 ? h.split("").map(c => c + c).join("") : h;
  const r = parseInt(n.slice(0, 2), 16), g = parseInt(n.slice(2, 4), 16), b = parseInt(n.slice(4, 6), 16);
  return `rgba(${r},${g},${b},${alpha})`;
};

const CSS = `
.de-root *{box-sizing:border-box;}
.de-root{min-height:100vh;background:var(--background);font-family:var(--font-body);color:var(--foreground);}
.de-nav{background:var(--card);border-bottom:1px solid var(--border);padding:14px 24px;display:flex;align-items:center;justify-content:space-between;gap:12px;position:sticky;top:0;z-index:50;}
.de-brand{display:flex;align-items:center;gap:10px;text-decoration:none;}
.de-brand .mark{width:28px;height:28px;background:var(--tint);border-radius:8px;display:flex;align-items:center;justify-content:center;color:var(--foreground);font-weight:900;}
.de-brand .word{font-weight:900;font-size:19px;color:var(--foreground);letter-spacing:-0.02em;}
.de-back{color:var(--muted-foreground);font-weight:700;font-size:12.5px;text-decoration:none;}
.de-back:hover{color:var(--foreground);}
.de-signin{background:var(--primary);color:#fff;font-weight:800;font-size:12.5px;padding:9px 18px;border-radius:20px;text-decoration:none;border:none;cursor:pointer;font-family:var(--font-body);}
.de-navmenu{display:none;align-items:center;gap:2px;}
.de-navmenu a{color:var(--muted-foreground);text-decoration:none;font-weight:700;font-size:13px;padding:8px 14px;border-radius:20px;transition:background .15s,color .15s;}
.de-navmenu a:hover{color:var(--foreground);background:var(--background);}
.de-navmenu a.active{background:var(--tint);color:var(--foreground);}
.de-navright{display:flex;align-items:center;gap:10px;}
.de-navavatar{display:inline-flex;align-items:center;justify-content:center;width:38px;height:38px;border-radius:50%;background:var(--background);color:var(--foreground);text-decoration:none;border:1px solid var(--border);transition:background .15s;}
.de-navavatar:hover{background:var(--tint);}
.de-navavatar svg{width:20px;height:20px;stroke:currentColor;fill:none;stroke-width:2;stroke-linecap:round;stroke-linejoin:round;}
@media (min-width:820px){.de-navmenu{display:flex;}}
.de-shell{width:100%;margin:0;padding:28px 44px 120px;box-sizing:border-box;}
.de-shell-inner{padding:0;}
.de-desk{width:100%;min-width:0;}
@media (min-width:900px){.de-desk{width:90%;margin-left:auto;margin-right:auto;}}
.de-headcard{background:transparent;padding:0;margin:0 0 4px;border:none;position:relative;}
.de-headcard-inner{padding:0;}

/* Breadcrumb */
.de-headtop{font-size:13px;color:color-mix(in srgb, var(--foreground) 55%, transparent);margin-bottom:6px;font-weight:600;display:flex;align-items:center;gap:6px;flex-wrap:wrap;}
.de-headtitle-brand{font-family:var(--font-heading);color:var(--foreground);font-weight:600;opacity:1;}
.de-headarrow{color:color-mix(in srgb, var(--foreground) 55%, transparent);}
.de-headdate{color:color-mix(in srgb, var(--foreground) 55%, transparent);font-weight:600;}

/* Title / subtitle */
.de-title-input{width:100%;border:none;border-bottom:1.5px dashed var(--border);background:transparent;font-family:var(--font-heading);font-size:27px;font-weight:700;color:var(--foreground);letter-spacing:-0.01em;line-height:1.2;padding:0 0 6px;outline:none;margin:2px 0 8px;}
.de-title-input:focus{border-bottom-color:var(--foreground);}
.de-title-input::placeholder{color:var(--foreground);opacity:0.35;}
.de-subtitle-input{display:block;width:100%;border:none;border-bottom:1.5px dashed var(--border);background:transparent;font-family:var(--font-body);font-size:14px;font-weight:400;color:var(--foreground);padding:0 0 6px;outline:none;margin:0 0 22px;max-width:640px;opacity:1;}
.de-subtitle-input:focus{border-bottom-color:var(--foreground);}
.de-subtitle-input::placeholder{color:var(--foreground);opacity:0.4;}
.de-headrule{display:none;}

/* Study switcher + start-of-day chooser */
.de-studyline{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-left:auto;}
.de-studybtn{display:inline-flex;align-items:center;justify-content:space-between;gap:6px;background:transparent;border:1px solid var(--border);border-radius:999px;padding:5px 12px;font-family:var(--font-body);font-size:12px;font-weight:700;color:var(--foreground);cursor:pointer;width:216px;max-width:100%;flex:0 0 auto;}
.de-studybtn:hover{border-color:var(--foreground);}
.de-studybtn .lbl{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
.de-studyadd{background:transparent;border:1px dashed color-mix(in srgb, var(--foreground) 22%, transparent);border-radius:999px;padding:5px 12px;font-family:var(--font-body);font-size:12px;font-weight:700;color:color-mix(in srgb, var(--foreground) 70%, transparent);cursor:pointer;}
.de-studyadd:hover{border-color:var(--foreground);color:var(--foreground);}
.de-studywrap{position:relative;display:inline-flex;flex:0 0 auto;}
/* Read box toolbar: study switcher + add study + quiet tag icons */
.de-readbar{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin:2px 0 8px;}
.de-readbar-left{display:flex;align-items:center;gap:8px;flex-wrap:wrap;min-width:0;}
.de-readbar-right{display:flex;align-items:center;gap:2px;margin-left:auto;}
.de-readbar .de-studymenu{left:0;right:auto;}
.de-readchips{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin:0 0 10px;}
.de-readchip{display:inline-flex;align-items:center;gap:5px;font-size:11px;font-weight:700;padding:5px 10px;border-radius:999px;background:color-mix(in srgb, var(--foreground) 5%, transparent);color:var(--foreground);}
.de-readchip.topic{background:#0F4A42;color:#fff;}
.de-readchip.suggest{background:transparent;border:1px dashed color-mix(in srgb, var(--foreground) 25%, transparent);color:color-mix(in srgb, var(--foreground) 70%, transparent);cursor:pointer;}
.de-readchip.suggest:hover{border-color:var(--foreground);color:var(--foreground);}
.de-readchip button{background:transparent;border:none;color:inherit;font-size:13px;line-height:1;cursor:pointer;padding:0;}

.de-studymenu{position:absolute;top:calc(100% + 6px);right:0;z-index:60;background:var(--card);border:1px solid var(--border);border-radius:14px;box-shadow:0 12px 32px rgba(0,0,0,.12);width:320px;max-width:calc(100vw - 48px);padding:6px;max-height:340px;overflow:auto;}
.de-studymenu .grp{font-family:var(--font-heading);font-size:10px;font-weight:800;letter-spacing:0.12em;text-transform:uppercase;color:color-mix(in srgb, var(--foreground) 40%, transparent);padding:8px 10px 4px;}
.de-studyopt{display:block;width:100%;text-align:left;border:none;background:transparent;border-radius:10px;padding:8px 10px;font-family:var(--font-body);font-size:13px;color:var(--foreground);cursor:pointer;}
.de-studyopt:hover{background:var(--background);}
.de-studyopt.on{background:var(--background);font-weight:700;}
.de-studyopt .sub{display:block;font-size:11px;color:color-mix(in srgb, var(--foreground) 50%, transparent);font-weight:400;margin-top:2px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
.de-studyopt.danger{color:var(--danger);}
.de-studyopt.danger:hover{background:rgba(255,52,12,0.08);}
.de-studyopt.danger .sub{color:rgba(179,34,12,0.6);}
.de-studysep{height:1px;background:color-mix(in srgb, var(--foreground) 8%, transparent);margin:6px 4px;}
.de-studyicon{display:inline-flex;align-items:center;justify-content:center;width:30px;height:30px;background:transparent;border:none;border-radius:8px;color:color-mix(in srgb, var(--foreground) 60%, transparent);cursor:pointer;flex:0 0 auto;}
.de-studyicon:hover{background:color-mix(in srgb, var(--foreground) 6%, transparent);color:var(--foreground);}
.de-studysearch{width:100%;border:1px solid var(--border);border-radius:10px;padding:8px 10px;font-family:var(--font-body);font-size:13px;margin:4px 0 6px;outline:none;}
.de-studysearch:focus{border-color:var(--foreground);}
.de-headquote,.de-headref{display:none;}

/* Card + badge */
.de-block{background:var(--card);border-radius:14px;padding:20px 22px;margin-bottom:14px;border:1px solid var(--border);min-width:0;max-width:100%;overflow-wrap:anywhere;word-break:break-word;box-sizing:border-box;}
.de-block *{min-width:0;max-width:100%;}
.de-textarea{box-sizing:border-box;max-width:100%;overflow-wrap:anywhere;word-break:break-word;}
.de-shell{min-width:0;}
@media (max-width:899px){
  .de-shell{padding-left:16px;padding-right:16px;overflow-x:clip;}
  .de-block{padding:16px 14px;}
}
.de-badge{display:inline-block;font-weight:600;font-size:11px;letter-spacing:0.12em;text-transform:uppercase;padding:5px 12px;border-radius:6px;color:var(--primary-foreground);margin-bottom:12px;font-family:var(--font-heading);}
.de-badge.where{background:var(--primary);}
.de-badge.read{background:var(--accent);color:var(--accent-foreground);margin-bottom:6px;}
.de-badge.pray{background:var(--sec-pray);color:var(--accent-foreground);margin-bottom:6px;}
.de-badge.todo{background:var(--sec-todo);color:var(--accent-foreground);margin-bottom:6px;}

.de-prompt{font-size:14px;line-height:1.5;color:var(--foreground);opacity:0.7;margin:0 0 10px;font-weight:400;max-width:520px;}
.de-textarea{width:100%;border:none;border-bottom:1px solid var(--border);background:transparent;font-family:var(--font-body);font-size:14px;color:var(--foreground);line-height:1.5;min-height:38px;resize:vertical;outline:none;padding:0 0 9px;transition:border-color .15s ease;}
.de-textarea.tall{min-height:120px;}
.de-textarea.short{min-height:38px;}
@media (max-width:899px){
  .de-textarea{min-height:112px;}
  .de-textarea.short{min-height:96px;}
}

.de-anchor{scroll-margin-top:72px;}
.de-textarea:focus{border-bottom-color:var(--foreground);}
.de-textarea::placeholder{color:var(--foreground);opacity:0.35;}
.de-status{margin-top:8px;font-size:11px;color:var(--muted-foreground);font-weight:600;text-align:right;min-height:14px;}
.de-status.on{color:var(--teal-ink);}

/* Read card internal parts (scripture ref + further reading) */
.de-block.read{padding:20px 22px;}
.de-read-head{padding:0;}
.de-read-part{padding:12px 0 0;border-top:none;margin-top:10px;}
.de-read-part:first-of-type{margin-top:0;}
.de-sublabel{font-family:var(--font-heading);font-size:10.5px;font-weight:700;letter-spacing:0.12em;text-transform:uppercase;color:var(--muted-foreground);margin:0 0 8px;}
.de-scr-ref{width:100%;border:none;border-bottom:1px solid var(--border);background:transparent;font-family:var(--font-body);font-size:13px;color:var(--teal-ink);font-weight:600;outline:none;padding:0 0 8px;margin-bottom:10px;}
.de-scr-ref:focus{border-bottom-color:var(--teal-ink);}
.de-invite{display:none;}

/* To-do */
.de-prompt{font-size:14px;color:var(--muted-foreground);font-weight:400;line-height:1.5;margin:0 0 10px;}
.de-todos{margin-top:10px;padding:0;background:transparent;}
.de-todos-head{font-family:var(--font-heading);font-size:10.5px;font-weight:700;letter-spacing:0.12em;text-transform:uppercase;color:var(--foreground);margin:0 0 6px;padding-top:2px;border-top:none;}
.de-todo{display:grid;grid-template-columns:auto minmax(0,1fr) auto auto;align-items:start;column-gap:10px;row-gap:4px;padding:8px 0;border-bottom:1px solid var(--border);}
.de-todo:last-of-type{border-bottom:none;}
.de-todo-select{grid-column:1;appearance:none;-webkit-appearance:none;font-family:var(--font-body);font-size:10.5px;font-weight:700;letter-spacing:0.12em;text-transform:uppercase;border:1px solid var(--border);border-radius:999px;padding:4px 10px;margin-top:3px;cursor:pointer;background:color-mix(in srgb, var(--foreground) 6%, transparent);color:var(--foreground);outline:none;}
.de-todo-select[data-s="in_progress"]{background:color-mix(in srgb, #FFE9A8 var(--pastel-mix), var(--card));color:var(--accent-ink);border-color:rgba(122,91,0,0.25);}
.de-todo-select[data-s="done"]{background:color-mix(in srgb, #CDEBD8 var(--pastel-mix), var(--card));color:var(--teal-ink);border-color:rgba(15,74,66,0.25);}
${TodoStatusSelectStyles}
.de-todo-text{grid-column:2;width:100%;border:none;background:transparent;font-family:var(--font-body);font-size:13px;line-height:1.45;color:var(--foreground);outline:none;padding:2px 0;resize:none;overflow:hidden;min-height:20px;white-space:pre-wrap;word-break:break-word;}
.de-todo-text.done{color:var(--muted-foreground);text-decoration:line-through;}
.de-todo[data-status="in_progress"] .de-todo-text{color:var(--accent-ink);}
.de-todo-x{background:none;border:none;color:var(--muted-foreground);cursor:pointer;font-size:15px;padding:2px 6px;line-height:1;}
.de-todo-x:hover{color:var(--danger);}
.de-todo-date{border:none;background:transparent;font-family:var(--font-body);font-size:11px;color:var(--peri-ink);outline:none;padding:2px 4px;cursor:pointer;flex-shrink:0;width:110px;}
.de-todo-date:hover{color:var(--foreground);}
.de-todo-add{background:none;border:1px dashed rgba(15,74,66,0.25);color:var(--teal-ink);font-family:var(--font-body);font-weight:600;font-size:11.5px;letter-spacing:0.03em;padding:7px 12px;border-radius:6px;cursor:pointer;margin-top:8px;width:100%;transition:background .15s ease;}
.de-todo-add:hover{background:rgba(15,74,66,0.06);}
/* Second row inside a task: details, focus mode only */
.de-todo-more{grid-column:2 / -1;display:flex;align-items:center;flex-wrap:wrap;gap:8px;padding:2px 0 2px;}
.de-todo-details-btn{background:none;border:none;font-family:var(--font-body);font-size:11px;font-weight:600;color:var(--peri-ink);cursor:pointer;padding:4px 2px;}
.de-todo-details-btn:hover{color:var(--foreground);}
.de-todo-details{grid-column:2 / -1;margin:2px 0 6px;}
.de-todo-details .rtf-editor{min-height:90px;border:1px solid var(--border);border-radius:10px;padding:10px 12px;background:var(--background);}
/* Compact (non-focus) view: status + task name + details; due date is implied by the day */
.de-block:not(.is-full) .de-todo{grid-template-columns:auto minmax(0,1fr) auto;}
.de-block:not(.is-full) .de-todo-date{display:none;}
/* Phones: the due date crowds out the task on every view, including focus */
@media (max-width: 640px){
  .de-todo{grid-template-columns:auto minmax(0,1fr) auto;column-gap:8px;}
  .de-todo-date{display:none;}
  .de-todo-text{font-size:13.5px;}
}



/* Past entries */
.de-past{margin-top:40px;}
.de-past h3{font-family:var(--font-heading);font-size:12px;font-weight:700;color:var(--muted-foreground);letter-spacing:0.12em;text-transform:uppercase;margin:0 0 12px;}
.de-past ul{list-style:none;margin:0;padding:0;background:var(--card);border-radius:12px;border:1px solid var(--border);overflow:hidden;}
.de-past li{padding:14px 20px;border-bottom:1px solid var(--border);cursor:pointer;display:flex;justify-content:space-between;align-items:center;gap:16px;}
.de-past li:last-child{border-bottom:none;}
.de-past li:hover{background:var(--background);}
.de-past li.active{background:var(--background);}
.de-past .d{font-size:13px;font-weight:600;color:var(--foreground);}
.de-past .preview{font-size:12px;color:var(--muted-foreground);font-weight:500;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:60%;}
.de-past .empty{padding:20px;text-align:center;color:var(--muted-foreground);font-size:13px;}
.de-skel{height:180px;background:var(--card);border-radius:14px;animation:dep 1.4s infinite;}
@keyframes dep{0%,100%{opacity:1}50%{opacity:.55}}
.de-signgate{background:var(--card);border:1px solid var(--border);border-left:4px solid var(--danger);border-radius:14px;padding:22px;}
.de-signgate h3{font-family:var(--font-heading);font-size:16px;font-weight:700;color:var(--foreground);margin:0 0 6px;}
.de-signgate p{font-size:13.5px;color:var(--muted-foreground);margin:0 0 14px;line-height:1.55;}

/* Stack: Read/Pray/To-Do share ONE white card with connected column dividers */
.de-stack{border-radius:14px;overflow:hidden;border:1px solid var(--border);background:var(--card);margin-bottom:14px;position:relative;}
@media (min-width:900px){
  .de-stack::before,.de-stack::after{content:'';position:absolute;top:0;bottom:0;width:1px;background:color-mix(in srgb, var(--foreground) 12%, transparent);z-index:2;pointer-events:none;}
  .de-stack::before{left:33.3333%;}
  .de-stack::after{left:66.6666%;}
}
.de-cols{display:grid;grid-template-columns:1fr;gap:0;}
.de-cols .de-block{margin-bottom:0;border:none;border-radius:0;background:transparent;height:100%;display:flex;flex-direction:column;padding:20px 22px;}
.de-cols .de-block + .de-block{border-top:1px solid var(--border);}
.de-pray-card .de-pray-textarea{flex:1;}
@media (min-width:720px){
  .de-pray-card .de-pray-textarea{min-height:220px;}
}
@media (min-width:900px){
  .de-cols{grid-template-columns:1fr 1fr 1fr;}
  .de-cols .de-block + .de-block{border-top:none;}
  .de-pray-card .de-pray-textarea{height:100%;min-height:0;}
}
/* Tablet & desktop: keep the three columns proportionate — long entries
   scroll inside their own box instead of stretching the whole card. */
@media (min-width:900px){
  .de-cols .de-block .rtf-editor,
  .de-cols .de-block textarea.de-textarea{
    max-height:42vh;overflow-y:auto;
  }
  .de-pray-card .de-pray-textarea{min-height:180px;}
  .de-cols .de-block .rtf-editor{min-height:120px;}
}
@media (min-width:900px) and (max-width:1199px){
  .de-cols .de-block{padding:16px 16px;}
}
@media (min-width:1200px){
  .de-cols .de-block .rtf-editor,
  .de-cols .de-block textarea.de-textarea{max-height:56vh;}
}


/* Topical devotional bands (aligned to same 3-col grid inside .de-stack) */
.de-band{display:grid;grid-template-columns:1fr;border-top:1px solid var(--border);position:relative;}
@media (min-width:900px){ .de-band{grid-template-columns:1fr 1fr 1fr;} }
.de-band-cell{padding:14px 18px;display:flex;align-items:flex-start;gap:9px;cursor:pointer;min-width:0;}
.de-band-cell:hover .de-band-line{opacity:1;}
.de-band-tag{font-family:var(--font-body);display:inline-flex;align-items:center;font-size:10px;font-weight:600;text-transform:uppercase;letter-spacing:0.12em;border-radius:999px;padding:3px 10px;flex-shrink:0;line-height:1.4;color:var(--foreground);}
.de-band-line{font-size:12.5px;color:var(--foreground);opacity:0.75;line-height:1.4;min-width:0;}

/* Focus / fullscreen for a section */
.de-block, .ws-root { position: relative; }
.de-focus-btn{background:transparent;border:1px solid var(--border);color:var(--foreground);font-family:var(--font-body);font-weight:600;font-size:10.5px;letter-spacing:0.12em;text-transform:uppercase;padding:4px 9px;border-radius:99px;cursor:pointer;display:inline-flex;align-items:center;gap:6px;}
.de-focus-btn:hover{background:var(--primary);color:#fff;border-color:var(--foreground);}
.de-block-header{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:12px;}
.de-block-header .de-badge{margin-bottom:0;}
.de-focus-btn .ico{display:none;}
/* Mobile Workspace: compact sections, section colors, icon-only Focus */
@media (max-width:899px){
  .de-badge.pray{background:var(--sec-pray);}
  .de-badge.todo{background:var(--sec-todo);}
  .de-cols .de-block{padding:11px 14px 10px;}
  .de-cols .de-block .de-block-header{margin-bottom:5px;min-height:26px;}
  .de-cols .de-block .de-prompt{margin-bottom:4px;}
  .de-cols .de-block .de-badge{padding:4px 10px;}
  .de-cols .de-block:not(.is-full) .de-section-doc.is-inline .ws-editor-content{min-height:34px;padding-top:2px;}
  .de-cols .de-block .de-add-row,.de-cols .de-block .rsl-lead{padding:2px 2px;}
  .de-cols .de-block .de-todos{margin-top:2px;}
  .de-focus-btn:not(.on),.ws-focus-btn.ws-headfocus:not(.on){width:28px;height:28px;padding:0;border:none;border-radius:8px;justify-content:center;color:var(--muted-foreground);flex:none;}
  .de-focus-btn:not(.on) .lbl,.ws-focus-btn.ws-headfocus:not(.on) .lbl{display:none;}
  .de-focus-btn:not(.on) .ico,.ws-focus-btn.ws-headfocus:not(.on) .ico{display:block;width:13px;height:13px;}
  .de-focus-btn:not(.on):hover,.ws-focus-btn.ws-headfocus:not(.on):hover{background:var(--muted);color:var(--foreground);}
}
.de-block.is-full, .ws-root.is-full{position:fixed;inset:0;z-index:300;margin:0;border-radius:0;overflow-y:auto;padding:14px 16px 24px;background:var(--card);border:none;max-width:100vw;display:flex;flex-direction:column;}
@media (min-width:768px){
  .de-block.is-full, .ws-root.is-full{padding:72px 48px 80px;}
  .de-block.is-full > *, .ws-root.is-full > *{max-width:980px;margin-left:auto;margin-right:auto;width:100%;}
}
@media (min-width:1200px){
  .de-block.is-full{padding:84px 72px 100px;}
  .de-block.is-full > *{max-width:1200px;}
  .de-block.is-full.read{padding:80px 64px 100px;}
  .de-block.is-full.read > *{max-width:1200px;}
}
/* The panel scrolls, so its rows keep their full height: a shrunken editor spills over the list below. */
.de-block.is-full > *{flex-shrink:0;}
.de-block.is-full .de-textarea{flex:1;min-height:60vh;}
@media (min-width:768px){
  .de-block.is-full .de-textarea{min-height:55vh;}
  .de-block.is-full.read .de-textarea{min-height:38vh;}
}
/* When a RichTextField is used as a de-textarea, avoid the doubled
   bottom border (the wrap and the inner editor both draw one). */
.de-textarea.rtf-wrap{border-bottom:0;}
/* In focus mode, let the rich-text editor fill the whole panel. */
.de-block.is-full .rtf-wrap{display:flex;flex-direction:column;flex:1;min-height:0;}
.de-block.is-full .rtf-editor{flex:1;min-height:0 !important;height:auto !important;resize:none;}

.de-block.is-full.read .de-read-head,
.de-block.is-full.read .de-read-part{padding-left:0;padding-right:0;}
.de-block.is-full .de-cols{grid-template-columns:1fr;}


/* View switcher */
.de-daybanner{background:var(--accent);color:var(--accent-foreground);font-family:var(--font-body);font-weight:700;font-size:13px;padding:6px 6px 6px 16px;border-radius:999px;margin-bottom:16px;display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:nowrap;}
.de-db-text{min-width:0;flex:1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
.de-viewrow{display:flex;justify-content:space-between;align-items:center;margin-bottom:18px;gap:12px;flex-wrap:wrap;}
@media (min-width:900px){.de-viewrow.day{justify-content:flex-start;}}
.de-db-jump{background:var(--primary);color:#fff;border:none;border-radius:999px;padding:6px 14px;font-family:var(--font-body);font-weight:700;font-size:12px;cursor:pointer;flex:none;white-space:nowrap;}
@media (max-width:899px){
  .de-daybanner{padding-left:14px;gap:8px;font-size:12.5px;margin-bottom:12px;}
}
.de-viewtabs{display:flex;gap:4px;background:var(--card);border:1px solid var(--border);border-radius:999px;padding:4px;}
.de-viewtabs button{border:none;background:none;font-family:var(--font-body);font-weight:600;font-size:12.5px;color:var(--foreground);opacity:0.55;cursor:pointer;padding:7px 15px;border-radius:999px;}
.de-viewtabs button.active{opacity:1;background:var(--primary);color:var(--primary-foreground);}
.de-viewtabs button:hover:not(.active){opacity:0.85;}

/* History table */
.de-hist-header{background:var(--card);border:1px solid var(--border);border-radius:12px 12px 0 0;display:grid;grid-template-columns:45px 55px 1fr 220px 100px 250px 50px;padding:11px 18px;font-size:10.5px;font-weight:600;text-transform:uppercase;letter-spacing:0.12em;color:var(--foreground);opacity:0.55;font-family:var(--font-heading);}
.de-hist-row{display:grid;grid-template-columns:45px 55px 1fr 220px 100px 250px 50px;align-items:flex-start;padding:14px 18px;background:var(--card);border:1px solid var(--border);border-top:none;font-size:13px;font-family:var(--font-body);color:var(--foreground);gap:8px;cursor:pointer;transition:background .12s;}
.de-hist-row:hover{background:var(--background);}
.de-hist-row:last-child{border-radius:0 0 12px 12px;}
.de-hist-row.empty{opacity:0.55;}
.de-hist-row > div{min-width:0;}
.de-hist-mood{width:8px;height:8px;border-radius:50%;display:inline-block;margin-right:8px;flex-shrink:0;vertical-align:middle;margin-top:5px;}
.de-hist-name{font-weight:600;color:var(--foreground);overflow-wrap:anywhere;}
.de-hist-subtitle{font-size:11.5px;color:var(--foreground);opacity:0.7;line-height:1.45;overflow-wrap:anywhere;word-break:break-word;display:block;}
.de-hist-tags{display:flex;gap:6px;flex-wrap:wrap;}
.de-hist-tag{border-radius:999px;padding:3px 10px;font-size:10px;font-weight:600;font-family:var(--font-body);}
.de-hist-tag.daily{background:color-mix(in srgb, var(--foreground) 8%, transparent);color:var(--foreground);}
.de-hist-wstag{background:rgba(15,74,66,0.08);color:var(--teal-ink);border-radius:999px;padding:3px 10px;font-size:10px;font-weight:600;font-family:var(--font-body);border:none;cursor:pointer;text-decoration:none;display:inline-block;}
.de-hist-wstag:hover{background:rgba(15,74,66,0.18);}
.de-hist-none{font-size:11.5px;color:var(--foreground);opacity:0.35;}
.de-hist-open{color:var(--foreground);font-size:11.5px;font-weight:600;text-align:right;text-decoration:none;font-family:var(--font-body);}
.de-hist-open:hover{text-decoration:underline;}
.de-streaknote{font-size:13px;color:var(--foreground);margin:16px 4px 0;font-style:italic;opacity:0.9;font-family:var(--font-body);}
@media (max-width: 720px){
  .de-hist-header{display:none;}
  .de-hist-row{
    grid-template-columns: 40px 58px 1fr;
    grid-template-areas:
      "day date entry"
      ".   .    notes"
      ".   .    focus"
      ".   .    wstags"
      ".   .    open";
    row-gap:6px;
    column-gap:8px;
    padding:14px 14px;
    border-radius:12px;
    border-top:1px solid var(--border);
    margin-bottom:10px;
    font-size:13px;
  }
  .de-hist-row:last-child{border-radius:12px;}
  .de-hist-row > div:nth-child(1){font-family:var(--font-heading);grid-area:day;font-weight:600;color:var(--foreground);font-size:12px;text-transform:uppercase;letter-spacing:0.12em;padding-top:2px;}
  .de-hist-row > div:nth-child(2){grid-area:date;font-weight:600;color:var(--foreground);font-size:12px;padding-top:2px;}
  .de-hist-row > div:nth-child(3){grid-area:entry;}
  .de-hist-row > div:nth-child(4){grid-area:notes;}
  .de-hist-row > div:nth-child(5){grid-area:focus;}
  .de-hist-row > div:nth-child(6){grid-area:wstags;}
  .de-hist-row > div:nth-child(7){grid-area:open;text-align:left !important;margin-top:2px;}
  .de-hist-row > div:empty{display:none;}
}
`;



function useAuth() {
  const [userId, setUserId] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => { setUserId(data.session?.user.id ?? null); setReady(true); });
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setUserId(s?.user.id ?? null));
    return () => sub.subscription.unsubscribe();
  }, []);
  return { userId, ready };
}

const todayISO = () => {
  const d = new Date();
  const y = d.getFullYear(); const m = String(d.getMonth() + 1).padStart(2, "0"); const dd = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${dd}`;
};

const formatDate = (iso: string) => new Date(iso + "T00:00:00").toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" });

const shiftISODate = (iso: string, delta: number) => {
  const d = new Date(iso + "T00:00:00");
  d.setDate(d.getDate() + delta);
  const y = d.getFullYear(); const m = String(d.getMonth() + 1).padStart(2, "0"); const dd = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${dd}`;
};

/** Compact label for the ‹ Today › stepper center: "Today", "Yesterday",
 *  "Tomorrow", or a short "Sep 8" style date for dates further out. */
const shortDateLabel = (iso: string) => {
  const today = todayISO();
  if (iso === today) return "Today";
  if (iso === shiftISODate(today, -1)) return "Yesterday";
  if (iso === shiftISODate(today, 1)) return "Tomorrow";
  return new Date(iso + "T00:00:00").toLocaleDateString(undefined, { month: "short", day: "numeric" });
};

const stepBtnStyle: CSSProperties = {
  width: 30, height: 30, borderRadius: 999, border: "1px solid var(--border)",
  background: "var(--card)", color: "var(--foreground)", fontSize: 17, lineHeight: 1,
  cursor: "pointer", display: "inline-flex", alignItems: "center", justifyContent: "center",
};

// Saveable field types
type SaveField =
  | "where_text"
  | "scripture_reference"
  | "scripture_text"
  | "pray_text"
  | "todo_text"
  | "todo_items"
  | "pray_items"
  | "entry_title"
  | "entry_subtitle"
  | "book_of_bible"
  | "book_source"
  | "book_confirmed"
  | "books_of_bible"
  | "topic_ids";

/** Fields that belong to the Read section, i.e. to the study itself. */
const READ_FIELDS = new Set<SaveField>([
  "scripture_reference",
  "scripture_text",
  "book_of_bible",
  "book_source",
  "book_confirmed",
  "books_of_bible",
  "topic_ids",
]);


function NavMenu() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const items: Array<{ to: string; label: string; match?: string[] }> = [
    { to: "/", label: "Home" },
    { to: "/devotionals", label: "Workspace" },
    { to: "/calendar", label: "Calendar" },
    { to: "/explore", label: "Bookmarks" },
    { to: "/notes", label: "Notes" },
  ];
  const isActive = (it: { to: string; match?: string[] }) => {
    if (it.match?.some((p) => pathname === p || pathname.startsWith(p + "/"))) return true;
    if (it.to === "/") return pathname === "/";
    return pathname === it.to || pathname.startsWith(it.to + "/");
  };
  return (
    <div className="de-navmenu">
      {items.map((it) => (
        <Link key={it.to} to={it.to} className={isActive(it) ? "active" : ""}>{it.label}</Link>
      ))}
    </div>
  );
}

function EntryPage() {
  const { id } = Route.useParams();
  const { userId, ready } = useAuth();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const search = Route.useSearch();
  const [selectedDate, setSelectedDate] = useState<string>(search.date ?? todayISO());
  useEffect(() => { if (search.date) setSelectedDate(search.date); }, [search.date]);
  // Changing days clears any study id left in the address, so the new day always
  // loads its own Where / Pray / To-do instead of a study from another day.
  const goToDate = (iso: string) => {
    if (iso === selectedDateRef.current) return;
    // Send the old day's unsaved text to the old day before switching, then
    // start the new day blank until its own saved fields load.
    void flushRef.current();
    hydratedRef.current = "";
    dayHydratedRef.current = "";
    setWhereText(""); setPrayText(""); setTodoText(""); setTodoItems([]); setPrayItems([]);
    setEntryTitle(""); setEntrySubtitle("");
    setSelectedDate(iso);
    navigate({ to: "/devotionals/$id", params: { id }, search: { date: iso } as any, replace: true });
  };
  const [workspaceMode, setWorkspaceMode] = useState<"entry" | "day">("entry");
  const [dayAddSlot, setDayAddSlot] = useState<HTMLSpanElement | null>(null);

  const [focusSection, setFocusSection] = useState<string | null>(null);
  const [openTodoId, setOpenTodoId] = useState<string | null>(null);
  const [wsOpenReq, setWsOpenReq] = useState<{ id: string; n: number } | null>(null);

  // Lock body scroll when a section is focused
  useEffect(() => {
    if (focusSection) {
      const prev = document.body.style.overflow;
      document.body.style.overflow = "hidden";
      return () => { document.body.style.overflow = prev; };
    }
  }, [focusSection]);
  // ESC to exit fullscreen
  useEffect(() => {
    if (!focusSection) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setFocusSection(null); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [focusSection]);

  useEffect(() => {
    document.body.style.background = "var(--background)";
    return () => { document.body.style.background = ""; };
  }, []);


  const templateQ = useQuery({
    queryKey: ["dev-template", id],
    queryFn: async () => {
      const { data, error } = await supabase.from("devotional_templates").select("*").eq("id", id).maybeSingle();
      if (error) throw error;
      return data as Template | null;
    },
  });

  const topicQ = useQuery({
    queryKey: ["dev-template-topic", templateQ.data?.topic_id],
    enabled: !!templateQ.data?.topic_id,
    queryFn: async () => {
      const { data, error } = await supabase.from("topics").select("*").eq("id", templateQ.data!.topic_id!).maybeSingle();
      if (error) throw error;
      return data as Topic | null;
    },
  });

  const pastQ = useQuery({
    queryKey: ["dev-entries", id, userId],
    enabled: ready && !!userId,
    refetchOnMount: "always",
    queryFn: async () => {
      const { data, error } = await supabase.from("devotional_entries")
        .select("*").eq("user_id", userId!).eq("template_id", id)
        .order("entry_date", { ascending: false });
      if (error) throw error;
      return (data ?? []) as Entry[];
    },
  });

  // Active topical devotionals attached by this user (saved or with entries),
  // excluding the current default (Abide) template.
  const topicalsQ = useQuery({
    queryKey: ["dev-active-topicals", userId, id],
    enabled: ready && !!userId,
    queryFn: async () => {
      const [{ data: saved }, { data: entryTpls }] = await Promise.all([
        supabase.from("saved_items").select("devotional_template_id").eq("user_id", userId!).not("devotional_template_id", "is", null),
        supabase.from("devotional_entries").select("template_id").eq("user_id", userId!).not("template_id", "is", null),
      ]);
      const ids = Array.from(new Set([
        ...(saved ?? []).map(r => r.devotional_template_id).filter(Boolean) as string[],
        ...(entryTpls ?? []).map(r => r.template_id).filter(Boolean) as string[],
      ])).filter(x => x !== id);
      if (ids.length === 0) return [] as Array<Template & { topic: Topic | null }>;
      const { data: tpls } = await supabase
        .from("devotional_templates")
        .select("*")
        .in("id", ids)
        .eq("status", "published");
      const topicIds = Array.from(new Set((tpls ?? []).map(x => x.topic_id).filter(Boolean))) as string[];
      const topicMap: Record<string, Topic> = {};
      if (topicIds.length) {
        const { data: tps } = await supabase.from("topics").select("*").in("id", topicIds);
        (tps ?? []).forEach(tp => { topicMap[tp.id] = tp as Topic; });
      }
      return (tpls ?? []).map(x => ({ ...(x as Template), topic: x.topic_id ? (topicMap[x.topic_id] ?? null) : null }));
    },
  });

  // Studies attached to the selected day, oldest first (Study 1, Study 2, Study 3).
  const MAX_STUDIES_PER_DAY = 3;
  const dayEntries: Entry[] = useMemo(
    () =>
      (pastQ.data ?? [])
        .filter((e) => e.entry_date === selectedDate)
        .slice()
        .sort((a, b) => String(a.created_at ?? "").localeCompare(String(b.created_at ?? ""))),
    [pastQ.data, selectedDate]
  );
  // --- Study switching: start new, or continue an existing study ---------------
  const [studyMenuOpen, setStudyMenuOpen] = useState(false);
  const [studyQuery, setStudyQuery] = useState("");
  // A brand-new study the user opened but hasn't written in yet: nothing is
  // written to the database until the first keystroke, so blank studies never
  // accumulate in Read.
  const [pendingNewStudy, setPendingNewStudy] = useState(false);
  const [deletingStudy, setDeletingStudy] = useState(false);
  const [pendingDeleteStudyId, setPendingDeleteStudyId] = useState<string | null>(null);

  // The active study can be one from another date that the user chose to continue —
  // in that case we keep the selected date and just load that study's content.
  const activeEntryId = pendingNewStudy
    ? null
    : search.entry && (pastQ.data ?? []).some((e) => e.id === search.entry)
      ? search.entry
      : (dayEntries[0]?.id ?? null);
  const currentEntry: Entry | undefined = (pastQ.data ?? []).find((e) => e.id === activeEntryId);

  const goToEntry = (e: { id: string; entry_date: string | null }) => {
    setStudyMenuOpen(false);
    setStudyQuery("");
    setStudyQuery("");
    setPendingNewStudy(false);
    // Stay on the currently selected date; only swap which study is loaded.
    navigate({ to: "/devotionals/$id", params: { id }, search: { date: selectedDate, entry: e.id } as any });
  };

  const studiesForDayCount = dayEntries.length + (pendingNewStudy ? 1 : 0);

  // Opens a blank study for the day. No row is created until something is typed.
  const addStudyForDay = () => {
    if (!userId) return;
    if (studiesForDayCount >= MAX_STUDIES_PER_DAY) return;
    setStudyMenuOpen(false);
    setStudyQuery("");
    setPendingNewStudy(true);
    navigate({ to: "/devotionals/$id", params: { id }, search: { date: selectedDate } as any });
  };

  // Delete only the study (Read column). The rest of the day — title, Where,
  // Pray, To-Do — is never removed; the row goes away only if it's otherwise empty.
  // Deleting a study is destructive — always confirm with the branded modal first.
  const requestDeleteStudy = (entryId: string) => {
    if (!userId || deletingStudy) return;
    setStudyMenuOpen(false);
    setPendingDeleteStudyId(entryId);
  };

  const confirmDeleteStudy = async () => {
    const entryId = pendingDeleteStudyId;
    if (!entryId || !userId || deletingStudy) return;
    setDeletingStudy(true);
    try {
      const outcome = await deleteStudyOnly(entryId);
      if (outcome === "removed") {
        qc.setQueryData<Entry[]>(["dev-entries", id, userId], (cur) => (cur ?? []).filter((e) => e.id !== entryId));
        if (currentEntryIdRef.current === entryId) currentEntryIdRef.current = null;
      } else {
        await qc.invalidateQueries({ queryKey: ["dev-entries", id, userId] });
      }
      pendingEntryPatchRef.current = null;
      setPendingDeleteStudyId(null);
      if (outcome === "cleared") {
        navigate({ to: "/devotionals/$id", params: { id }, search: { date: selectedDate, entry: entryId } as any });
      } else {
        const remaining = dayEntries.filter((e) => e.id !== entryId);
        if (remaining[0]) {
          navigate({ to: "/devotionals/$id", params: { id }, search: { date: selectedDate, entry: remaining[0].id } as any });
        } else {
          setPendingNewStudy(false);
          navigate({ to: "/devotionals/$id", params: { id }, search: { date: selectedDate } as any });
        }
      }
    } catch (err) {
      console.error("could not delete study", err);
    } finally {
      setDeletingStudy(false);
    }
  };

  const pendingDeleteStudyName = useMemo(() => {
    const e = pendingDeleteStudyId ? dayEntries.find((d) => d.id === pendingDeleteStudyId) : null;
    return (e?.scripture_reference && e.scripture_reference.trim()) || e?.entry_title || "Untitled study";
  }, [pendingDeleteStudyId, dayEntries]);



  // Name studies by what they're reading (the Read scripture field) first.
  const studyLabel = (e: Entry | undefined, idx: number) =>
    (e?.scripture_reference && e.scripture_reference.trim()) ||
    (e?.entry_title && e.entry_title.trim()) ||
    (e ? `Study ${Math.max(1, idx + 1)}` : "Untitled study");


  // Past studies (any date) available to continue, most recent first.
  const continuable = useMemo(() => {
    const q = studyQuery.trim().toLowerCase();
    return (pastQ.data ?? [])
      .filter((e) => e.entry_date !== selectedDate)
      .filter((e) => {
        if (!q) return true;
        return `${e.entry_title ?? ""} ${e.scripture_reference ?? ""}`.toLowerCase().includes(q);
      })
      .slice(0, 40);
  }, [pastQ.data, selectedDate, studyQuery]);


  // 5-section state
  const [entryTitle, setEntryTitle] = useState("");
  const [entrySubtitle, setEntrySubtitle] = useState("");
  const [whereText, setWhereText] = useState("");
  const [scriptureRef, setScriptureRef] = useState("");
  const [scriptureText, setScriptureText] = useState("");
  const [prayText, setPrayText] = useState("");
  const [todoText, setTodoText] = useState("");
  const [todoItems, setTodoItems] = useState<TodoItem[]>([]);
  const [prayItems, setPrayItems] = useState<PrayerItem[]>([]);

  // Recurring tasks appear in the day's to-do list as virtual rows — they are
  // never written into todo_items, so they can't roll over or duplicate.
  // Checking one off records a completion for that occurrence only.
  const recurTasksQ = useRecurringTasks(userId ?? null);
  const recurDoneQ = useRecurringCompletions(userId ?? null, selectedDate, selectedDate);
  const recurringTodos = useMemo<TodoItem[]>(() => {
    const day = new Date(`${selectedDate}T12:00:00`);
    const doneSet = recurDoneQ.data ?? new Set<string>();
    const out: TodoItem[] = [];
    for (const t of recurTasksQ.data ?? []) {
      if (t.item_kind !== "task" || t.hide_from_workspace) continue;
      const occ = occurrenceOn(t, day);
      if (!occ) continue;
      const occDate = occ.occurrence_date ?? selectedDate;
      // Done is recorded against the day the task is shown on (as the calendar does),
      // so an occurrence moved to this day can be checked off here.
      const done = doneSet.has(`${t.id}|${selectedDate}`);
      out.push({
        id: `recur:${t.id}@${occDate}`,
        text: occ.title,
        done,
        status: done ? "done" : "not_started",
        due_date: selectedDate,
        recurring_id: t.id,
      });
    }
    return out;
  }, [recurTasksQ.data, recurDoneQ.data, selectedDate]);
  const [bookOfBible, setBookOfBible] = useState<string | null>(null);
  const [bookSource, setBookSource] = useState<"manual" | "auto" | null>(null);
  const [bookConfirmed, setBookConfirmed] = useState<boolean>(false);
  const [booksOfBible, setBooksOfBible] = useState<string[]>([]);
  const [topicIds, setTopicIds] = useState<string[]>([]);


  const [savingField, setSavingField] = useState<string | null>(null);
  const [savedField, setSavedField] = useState<string | null>(null);
  const hydratedRef = useRef<string>("");
  const dayHydratedRef = useRef<string>("");
  const entrySaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingEntryPatchRef = useRef<Record<string, unknown> | null>(null);
  const entrySaveInFlightRef = useRef(false);
  // The day the pending / in-flight save belongs to.
  const saveDateRef = useRef<string | null>(null);
  const inFlightDateRef = useRef<string | null>(null);
  const currentEntryIdRef = useRef<string | null>(null);
  const [colsEl, setColsEl] = useState<HTMLDivElement | null>(null);

  // Title / Where / Pray / To-Do always belong to the day, not to a study. The
  // day's own first entry owns them, so switching studies (or continuing a past
  // one) never swaps the Pray / To-Do content.
  const continuingEntry: Entry | undefined =
    currentEntry && currentEntry.entry_date !== selectedDate ? currentEntry : undefined;
  const dayFieldsEntry: Entry | undefined = dayEntries[0] ?? (continuingEntry ? undefined : currentEntry);
  // True when Read and the day fields live in different rows.
  const splitRows = Boolean(
    (currentEntry && dayFieldsEntry && currentEntry.id !== dayFieldsEntry.id) ||
    ((pendingNewStudy || continuingEntry) && dayEntries.length > 0)
  );


  const dayEntryIdRef = useRef<string | null>(null);
  const selectedDateRef = useRef(selectedDate);
  selectedDateRef.current = selectedDate;
  // Bumps after a save settles so a hydration skipped mid-save runs again.
  const [saveTick, setSaveTick] = useState(0);
  // Bumps whenever the day's fields are reloaded, so the editors remount with the
  // loaded text — but never because autosave just created the day's row.
  const [dayLoadVersion, setDayLoadVersion] = useState(0);
  const continuingRef = useRef(false);

  useEffect(() => {
    currentEntryIdRef.current = currentEntry?.id ?? null;
  }, [currentEntry?.id]);

  useEffect(() => {
    dayEntryIdRef.current = dayFieldsEntry?.id ?? null;
  }, [dayFieldsEntry?.id]);

  useEffect(() => {
    continuingRef.current = splitRows;
  }, [splitRows]);


  /* Visual balance (iPad + desktop, 3-column layout only):
     the Pray and To-Do writing areas end on the same baseline as the bottom
     rule of Read's "supplemental material" field. */
  useEffect(() => {
    const cols = colsEl;
    if (!cols) return;

    const clear = (el: HTMLElement | null) => {
      if (!el) return;
      el.style.removeProperty("height");
      el.style.removeProperty("min-height");
      el.style.removeProperty("max-height");
      el.style.removeProperty("overflow-y");
    };

    const apply = () => {
      // Read and Pray always share one bottom baseline. The baseline is the
      // lowest of: the To-Do tasks list bottom (so extra room from added tasks
      // shows more written text instead of white space) and each editor's own
      // natural bottom.
      const anchor = cols.querySelector<HTMLElement>("#sec-todo .de-todos");
      const read = cols.querySelector<HTMLElement>(".de-read-part .rtf-editor");
      const pray = cols.querySelector<HTMLElement>(".de-pray-textarea .rtf-editor");
      const todo = cols.querySelector<HTMLElement>(".de-todo-textarea .rtf-editor");
      const targets = [read, pray].filter(Boolean) as HTMLElement[];
      const threeCol =
        typeof window !== "undefined" && window.matchMedia("(min-width:900px)").matches;
      if (!threeCol || cols.querySelector(".de-block.is-full")) {
        [read, pray, todo].forEach(clear);
        return;
      }
      // To-Do keeps its natural height — never resized by this effect.
      clear(todo);
      // Measure each target at its natural height so the baseline doesn't
      // ratchet off a height we set on a previous pass.
      targets.forEach(clear);
      let bottom = anchor ? anchor.getBoundingClientRect().bottom : 0;
      targets.forEach((el) => {
        bottom = Math.max(bottom, el.getBoundingClientRect().bottom);
      });
      targets.forEach((el) => {
        const h = bottom - el.getBoundingClientRect().top;
        if (h < 90) return;
        if (Math.abs(el.getBoundingClientRect().height - h) < 0.6) return;
        const px = `${h.toFixed(2)}px`;
        el.style.setProperty("height", px, "important");
        el.style.setProperty("min-height", px, "important");
        el.style.setProperty("max-height", px, "important");
        el.style.setProperty("overflow-y", "auto");
      });
    };



    let frame = 0;
    const schedule = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(apply);
    };

    schedule();
    const read = cols.querySelector("#sec-read");
    const todoCol = cols.querySelector("#sec-todo");
    const tasks = cols.querySelector("#sec-todo .de-todos");
    const ro = new ResizeObserver(schedule);
    // Observe intrinsic-height content only — observing the cards themselves
    // would feed their stretched row height back in as a resize loop.
    if (tasks) ro.observe(tasks);
    if (read) ro.observe(read);
    // Re-measure as tasks are added/removed and as pickers/text hydrate.
    const mo = new MutationObserver(schedule);
    const moOpts = { childList: true, subtree: true, characterData: true } as const;
    if (todoCol) mo.observe(todoCol, moOpts);
    if (read) mo.observe(read, moOpts);
    const timers = [120, 500, 1200, 2500].map((ms) => setTimeout(schedule, ms));
    window.addEventListener("resize", schedule);

    return () => {
      cancelAnimationFrame(frame);
      timers.forEach(clearTimeout);
      ro.disconnect();
      mo.disconnect();
      window.removeEventListener("resize", schedule);
    };
  }, [colsEl, focusSection, currentEntry?.id]);

  // Template prefill for a brand-new study on a non-default (topical) devotional.
  const templatePrefill = useMemo(() => {
    const t = templateQ.data;
    const empty = { scrRef: "", scrText: "", pray: "", todo: "" };
    if (!t || (t as any).is_default) return empty;
    const scr = Array.isArray((t as any).scripture_items) ? (t as any).scripture_items as Array<{ reference?: string; note?: string }> : [];
    const pray = Array.isArray((t as any).pray_items) ? (t as any).pray_items as string[] : [];
    const todo = Array.isArray((t as any).todo_items_pool) ? (t as any).todo_items_pool as string[] : [];
    const mode = (t as any).fill_mode === "sequence" ? "sequence" : "pool";
    const pastCount = (pastQ.data ?? []).length; // 0-based day index for today
    const pick = <T,>(arr: T[]): T | undefined => {
      if (arr.length === 0) return undefined;
      if (mode === "sequence") return arr[Math.min(pastCount, arr.length - 1)];
      return arr[pastCount % arr.length];
    };
    const s = pick(scr);
    return {
      scrRef: s?.reference ?? "",
      scrText: s?.note ?? "",
      pray: pick(pray) ?? "",
      todo: pick(todo) ?? "",
    };
  }, [templateQ.data?.id, (pastQ.data ?? []).length]); // eslint-disable-line react-hooks/exhaustive-deps

  // Read section: follows the active study, including a past study being continued.
  useEffect(() => {
    if ((pendingEntryPatchRef.current && saveDateRef.current === selectedDate) || (entrySaveInFlightRef.current && inFlightDateRef.current === selectedDate)) return;
    const key = `read:${selectedDate}:${currentEntry?.id ?? "new"}:${templateQ.data?.id ?? ""}:${(pastQ.data ?? []).length}`;
    if (hydratedRef.current === key) return;
    hydratedRef.current = key;
    const e = currentEntry;
    setScriptureRef(e?.scripture_reference ?? (e ? "" : templatePrefill.scrRef));
    setScriptureText(e?.scripture_text ?? (e ? "" : templatePrefill.scrText));
    setBookOfBible((e as any)?.book_of_bible ?? null);
    setBookSource(((e as any)?.book_source as "manual" | "auto" | null) ?? null);
    setBookConfirmed(Boolean((e as any)?.book_confirmed));
    const arr = Array.isArray((e as any)?.books_of_bible) ? ((e as any).books_of_bible as string[]) : [];
    const fallback = ((e as any)?.book_confirmed && (e as any)?.book_of_bible) ? [(e as any).book_of_bible as string] : [];
    setBooksOfBible(arr.length > 0 ? arr : fallback);
    setTopicIds(Array.isArray((e as any)?.topic_ids) ? ((e as any).topic_ids as string[]) : []);
  }, [selectedDate, currentEntry?.id, templateQ.data?.id, (pastQ.data ?? []).length, saveTick]); // eslint-disable-line react-hooks/exhaustive-deps

  // Title / Where / Pray / To-Do stay with the day being worked on — continuing a
  // past study never overwrites them. Legacy reflect/apply fields fill in when the
  // newer fields are empty.
  useEffect(() => {
    if ((pendingEntryPatchRef.current && saveDateRef.current === selectedDate) || (entrySaveInFlightRef.current && inFlightDateRef.current === selectedDate)) return;
    const key = `day:${selectedDate}:${dayFieldsEntry?.id ?? "new"}:${templateQ.data?.id ?? ""}:${(pastQ.data ?? []).length}`;
    if (dayHydratedRef.current === key) return;
    dayHydratedRef.current = key;
    setDayLoadVersion((v) => v + 1);
    const e = dayFieldsEntry;
    setEntryTitle(e?.entry_title ?? "");
    setEntrySubtitle(e?.entry_subtitle ?? "");
    setWhereText(e?.where_text ?? e?.reflect_text ?? "");
    setPrayText(e?.pray_text ?? (e ? "" : templatePrefill.pray));
    setTodoText(e?.todo_text ?? e?.apply_text ?? (e ? "" : templatePrefill.todo));
    // Each day shows only its own tasks — unfinished tasks stay on the day they
    // were written so future days stay clear for planning.
    const own = Array.isArray(e?.todo_items) ? (e!.todo_items as TodoItem[]) : [];
    setTodoItems(own);
    setPrayItems(normalizePrayers((e as any)?.pray_items));
  }, [selectedDate, dayFieldsEntry?.id, templateQ.data?.id, (pastQ.data ?? []).length, saveTick]); // eslint-disable-line react-hooks/exhaustive-deps

  // Focus items created/checked on the calendar write the linked to-do directly;
  // mirror that into this page's list so a later autosave can't drop it.
  useEffect(() => {
    const onFocusTodo = (e: Event) => {
      const { date, eventId, item } = (e as CustomEvent).detail ?? {};
      if (date !== selectedDate) return;
      // A queued Workspace snapshot must include the Calendar change too.
      const pending = pendingEntryPatchRef.current;
      if (saveDateRef.current === date && Array.isArray(pending?.["todo_items"])) {
        const tasks = pending["todo_items"] as TodoItem[];
        pending["todo_items"] = item
          ? [...tasks.filter((task) => task.focus_event_id !== eventId), item]
          : tasks.filter((task) => task.focus_event_id !== eventId);
      }
      setTodoItems((cur) => {
        const rest = cur.filter((t) => (t as any).focus_event_id !== eventId);
        if (!item) return rest;
        const idx = cur.findIndex((t) => (t as any).focus_event_id === eventId);
        if (idx < 0) return [...rest, item as TodoItem];
        const next = [...cur]; next[idx] = item as TodoItem; return next;
      });
    };
    window.addEventListener("cc:focus-todo", onFocusTodo);
    return () => window.removeEventListener("cc:focus-todo", onFocusTodo);
  }, [selectedDate]);

  const dayFocusEventsQ = useUserEvents(ready && (templateQ.data as any)?.is_default ? userId : null, selectedDate, selectedDate);
  useEffect(() => {
    if (!userId || !pastQ.isSuccess || dayFocusEventsQ.isFetching || !dayFocusEventsQ.data) return;
    let cancelled = false;
    void ensureDayFocusTodos(userId, selectedDate, dayFocusEventsQ.data.get(selectedDate) ?? []).then((result) => {
      if (!result || cancelled) return;
      const linked = result.items as TodoItem[];
      qc.setQueryData<Entry[]>(["dev-entries", id, userId], (entries) =>
        entries?.map((entry) => entry.id === result.entryId ? { ...entry, todo_items: linked } : entry),
      );
      if (!(pastQ.data ?? []).some((entry) => entry.id === result.entryId)) {
        void qc.invalidateQueries({ queryKey: ["dev-entries", id, userId] });
      }
      setTodoItems((current) => mergeDayFocusTodos(current, linked));
      const pending = pendingEntryPatchRef.current;
      if (saveDateRef.current === selectedDate && Array.isArray(pending?.["todo_items"])) {
        pending["todo_items"] = mergeDayFocusTodos(pending["todo_items"] as TodoItem[], linked);
      }
      void qc.invalidateQueries({ queryKey: ["notes-todos", userId] });
      void qc.invalidateQueries({ queryKey: ["focus-done"] });
    }).catch((error) => console.error("restore Calendar focus tasks failed", error));
    return () => { cancelled = true; };
  // Reconcile again after an autosave settles, including one that was already
  // in flight when Calendar inserted its linked task.
  }, [userId, selectedDate, id, pastQ.isSuccess, dayFocusEventsQ.isFetching, dayFocusEventsQ.dataUpdatedAt, saveTick]); // eslint-disable-line react-hooks/exhaustive-deps



  const applyEntryPatchToCache = (entryId: string | null, patch: Record<string, unknown>, insertedEntry?: Entry) => {
    if (!userId) return;
    qc.setQueryData<Entry[]>(["dev-entries", id, userId], (cur) => {
      const existing = cur ?? [];
      const now = new Date().toISOString();
      if (insertedEntry && !existing.some((entry) => entry.id === insertedEntry.id)) {
        return [{ ...insertedEntry, ...patch } as Entry, ...existing];
      }
      if (entryId && existing.some((entry) => entry.id === entryId)) {
        return existing.map((entry) => entry.id === entryId ? ({ ...entry, ...patch, updated_at: now } as Entry) : entry);
      }
      const match = existing.find((entry) => entry.entry_date === selectedDate && entry.template_id === id);
      if (match) {
        return existing.map((entry) => entry.id === match.id ? ({ ...entry, ...patch, updated_at: now } as Entry) : entry);
      }
      return existing;
    });
  };

  // One shared "find or create" per date, so concurrent saves / workspace
  // actions never insert two rows for the same day.
  const entryPromiseRef = useRef<Map<string, Promise<string | null>>>(new Map());
  const resolveEntryForDate = (date: string): Promise<string | null> => {
    if (!userId) return Promise.resolve(null);
    const key = `${userId}:${id}:${date}`;
    const cached = (qc.getQueryData<Entry[]>(["dev-entries", id, userId]) ?? [])
      .filter((e) => e.entry_date === date && e.template_id === id)
      .sort((a, b) => a.created_at.localeCompare(b.created_at))[0];
    if (cached) return Promise.resolve(cached.id);
    const existing = entryPromiseRef.current.get(key);
    if (existing) return existing;
    const p = (async () => {
      const rid = await resolveDayEntry(userId, id, date);
      if (!rid) return null;
      const inCache = (qc.getQueryData<Entry[]>(["dev-entries", id, userId]) ?? []).some((e) => e.id === rid);
      if (!inCache) {
        if (date === selectedDate) {
          const { data } = await supabase.from("devotional_entries").select("*").eq("id", rid).maybeSingle();
          if (data) applyEntryPatchToCache(rid, {}, data as Entry);
        } else qc.invalidateQueries({ queryKey: ["dev-entries", id, userId] });
      }
      return rid;
    })();
    entryPromiseRef.current.set(key, p);
    p.then((v) => { if (!v) entryPromiseRef.current.delete(key); }, () => entryPromiseRef.current.delete(key));
    return p;
  };

  const flushEntrySave = async () => {
    if (!userId) return;
    if (entrySaveTimerRef.current) { clearTimeout(entrySaveTimerRef.current); entrySaveTimerRef.current = null; }
    if (!pendingEntryPatchRef.current) return;
    if (entrySaveInFlightRef.current) return;
    const patch = pendingEntryPatchRef.current;
    pendingEntryPatchRef.current = null;
    entrySaveInFlightRef.current = true;

    // When the active study isn't the row that owns the day (a second study for
    // the day, or a past study being continued), Read edits go to that study and
    // Pray / To-Do / Where / title go to the day's own row.
    const continuing = continuingRef.current;
    // Capture the target rows now: if the day changes while this save is in
    // flight, the refs move to the new day and must not receive this text.
    const readTargetId = currentEntryIdRef.current;
    const dayTargetId = dayEntryIdRef.current;
    const saveDate = saveDateRef.current ?? selectedDate;
    inFlightDateRef.current = saveDate;
    const readPatch: Record<string, unknown> = {};
    const dayPatch: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(patch)) {
      if (continuing && READ_FIELDS.has(k as SaveField)) readPatch[k] = v;
      else dayPatch[k] = v;
    }

    const writeTo = async (targetId: string | null, p: Record<string, unknown>, isDayRow: boolean) => {
      if (Object.keys(p).length === 0) return;
      if (targetId) {
        const { error } = await supabase.from("devotional_entries").update(p as any).eq("id", targetId);
        if (error) throw error;
        applyEntryPatchToCache(targetId, p);
        return;
      }
      let data: { id: string };
      if (isDayRow || !continuing) {
        // The day's own row: reuse an existing / in-flight entry for this date
        // instead of inserting a duplicate.
        const rid = await resolveEntryForDate(saveDate);
        if (!rid) throw new Error("Could not resolve today's entry");
        const { error } = await supabase.from("devotional_entries").update(p as any).eq("id", rid);
        if (error) throw error;
        applyEntryPatchToCache(rid, p);
        data = { id: rid };
      } else {
        const ins = await supabase.from("devotional_entries").insert({
          user_id: userId, template_id: id, entry_date: saveDate, ...p,
        } as any).select("*").single();
        if (ins.error) throw ins.error;
        trackEvent("devotional_entry_created", { template_id: id });
        applyEntryPatchToCache(ins.data.id, p, ins.data as Entry);
        data = ins.data;
      }
      const count = (pastQ.data ?? []).length;
      if (saveDate !== selectedDateRef.current) return;
      if (isDayRow || !continuing) {
        dayEntryIdRef.current = data.id;
        dayHydratedRef.current = `day:${selectedDate}:${data.id}:${templateQ.data?.id ?? ""}:${count}`;
      }
      if (!isDayRow) {
        // The pending blank study just became real: keep the current in-progress
        // text and point the URL at the new row so autosave keeps updating it.
        currentEntryIdRef.current = data.id;
        hydratedRef.current = `read:${selectedDate}:${data.id}:${templateQ.data?.id ?? ""}:${count}`;
        setPendingNewStudy(false);
        navigate({ to: "/devotionals/$id", params: { id }, search: { date: selectedDate, entry: data.id } as any, replace: true });
      }
    };

    try {
      if (!continuing) {
        await writeTo(readTargetId, patch, false);
      } else {
        await writeTo(readTargetId, readPatch, false);
        await writeTo(dayTargetId, dayPatch, true);
      }

      const key = Object.keys(patch)[0];
      setSavingField(null);
      setSavedField(key);
      setTimeout(() => setSavedField((s) => (s === key ? null : s)), 1400);
      qc.invalidateQueries({ queryKey: ["dev-entries", id, userId], refetchType: "none" });
    } catch (e) {
      pendingEntryPatchRef.current = { ...(patch as any), ...(pendingEntryPatchRef.current ?? {}) };
      console.error("devotional entry save failed", e);
    } finally {
      entrySaveInFlightRef.current = false;
      if (pendingEntryPatchRef.current) void flushEntrySave();
      else setSaveTick((t) => t + 1);
    }
  };

  // Ensure a devotional_entries row exists for today; return its id.
  // Used by the Workspace section, which needs an entry to attach items to.
  const ensureEntry = async (): Promise<string | null> => {
    if (!userId) return null;
    if (currentEntryIdRef.current) return currentEntryIdRef.current;
    if (currentEntry?.id) return currentEntry.id;
    return resolveEntryForDate(selectedDate);
  };

  const flushRef = useRef<() => Promise<void>>(async () => {});
  flushRef.current = flushEntrySave;
  useEffect(() => { const flushForThisDay = flushRef.current; return () => { void flushForThisDay(); }; }, [selectedDate]); // eslint-disable-line react-hooks/exhaustive-deps

  const scheduleSave = (field: SaveField, value: unknown) => {
    if (!ready) return;
    if (!userId) { guestNote("type"); return; }
    setSavingField(field);
    // A leftover patch from another day goes out first, to its own day.
    if (pendingEntryPatchRef.current && saveDateRef.current && saveDateRef.current !== selectedDate) void flushEntrySave();
    saveDateRef.current = selectedDate;
    pendingEntryPatchRef.current = { ...(pendingEntryPatchRef.current ?? {}), [field]: value };
    if (entrySaveTimerRef.current) clearTimeout(entrySaveTimerRef.current);
    entrySaveTimerRef.current = setTimeout(() => { void flushEntrySave(); }, 600);
  };

  useEffect(() => {
    if (!userId) return;
    const flush = () => { void flushEntrySave(); };
    const onVis = () => { if (document.visibilityState === "hidden") flush(); };
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (pendingEntryPatchRef.current || entrySaveInFlightRef.current) {
        flush();
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("pagehide", flush);
    window.addEventListener("beforeunload", onBeforeUnload);
    document.addEventListener("visibilitychange", onVis);
    return () => {
      window.removeEventListener("pagehide", flush);
      window.removeEventListener("beforeunload", onBeforeUnload);
      document.removeEventListener("visibilitychange", onVis);
      flush();
    };
  }, [userId, id, selectedDate]); // eslint-disable-line react-hooks/exhaustive-deps

  // Todo item helpers
  const addTodoItem = () => {
    // Tasks created on a workspace day are assumed due that day.
    // New tasks are appended to the bottom of the existing list.
    const next = [...todoItems, { id: crypto.randomUUID(), text: "", done: false, status: "not_started" as TodoStatus, due_date: selectedDate }];
    setTodoItems(next);
    scheduleSave("todo_items", next);
  };
  const updateTodoItem = (idx: number, patch: Partial<TodoItem>) => {
    const next = todoItems.map((it, i) => (i === idx ? { ...it, ...patch } : it));
    setTodoItems(next);
    scheduleSave("todo_items", next);
  };
  const setTodoStatus = (idx: number, status: TodoStatus) =>
    updateTodoItem(idx, { status, done: status === "done" });
  const removeTodoItem = (idx: number) => {
    const next = todoItems.filter((_, i) => i !== idx);
    setTodoItems(next);
    scheduleSave("todo_items", next);
  };
  const addTodoWithText = (text: string) => {
    const next = [...todoItems, { id: crypto.randomUUID(), text, done: false, status: "not_started" as TodoStatus, due_date: selectedDate, written_on: selectedDate }];
    setTodoItems(next);
    scheduleSave("todo_items", next);
  };
  // Move a to-do onto another day's entry (removed here, appended there).
  const moveTodoItem = async (idx: number, date: string) => {
    const it = todoItems[idx];
    if (!it) return;
    if (!userId) { guestNote("save"); return; }
    const moved: TodoItem = { ...it, due_date: date, written_on: it.written_on ?? selectedDate };
    const targetId = await resolveEntryForDate(date);
    if (!targetId) return;
    const { data: existing } = await supabase
      .from("devotional_entries").select("id, todo_items").eq("id", targetId).maybeSingle();
    const res = await supabase.from("devotional_entries").update({
      todo_items: [...(Array.isArray((existing as any)?.todo_items) ? (existing as any).todo_items : []), moved],
    } as any).eq("id", targetId);
    if (res.error) { console.error("move to-do failed", res.error); return; }
    removeTodoItem(idx);
    await flushEntrySave();
    qc.invalidateQueries({ queryKey: ["dev-entries", id, userId] });
  };

  // Move a prayer point onto another day's entry. The other day is written first,
  // so if that fails the point simply stays where it is.
  const movePrayerItem = async (item: PrayerItem, rest: PrayerItem[], date: string): Promise<boolean> => {
    if (!userId) { guestNote("save"); return false; }
    try {
      const targetId = await resolveEntryForDate(date);
      if (!targetId) throw new Error("no entry for that day");
      const out = await updateEntryPrayers<PrayerItem>(targetId, (cur) => receiveMovedPrayer(normalizePrayers(cur), item));
      applyEntryPatchToCache(targetId, { pray_items: out });
    } catch (e) {
      console.error("move prayer failed", e);
      return false;
    }
    setPrayItems(rest);
    scheduleSave("pray_items", rest);
    await flushEntrySave();
    await qc.invalidateQueries({ queryKey: ["dev-entries", id, userId] });
    return true;
  };

  // The checklist shows the day's own to-dos followed by that day's recurring
  // tasks. Recurring rows are virtual: check-off, move and delete act on the
  // single occurrence (never on todo_items), titles are edited from Calendar.
  const checklistItems = useMemo(() => [...todoItems, ...recurringTodos], [todoItems, recurringTodos]);
  const refreshRecurring = () => {
    qc.invalidateQueries({ queryKey: ["recurring-tasks"] });
    qc.invalidateQueries({ queryKey: ["recurring-task-completions"] });
  };
  const updateChecklistItem = (idx: number, patch: Partial<TodoItem>) => {
    const it = checklistItems[idx];
    if (!it) return;
    if (it.recurring_id) {
      if ((patch.done !== undefined || patch.status !== undefined) && userId) {
        const done = patch.status ? patch.status === "done" : !!patch.done;
        void toggleRecurringCompletion(userId, it.recurring_id, selectedDate, done)
          .then(refreshRecurring, (e) => console.error("recurring check-off failed", e));
      }
      return;
    }
    updateTodoItem(idx, patch);
  };
  const removeChecklistItem = (idx: number) => {
    const it = checklistItems[idx];
    if (!it) return;
    if (it.recurring_id) {
      if (userId) {
        const occDate = it.id.split("@")[1] ?? selectedDate;
        void skipOccurrence(userId, it.recurring_id, occDate)
          .then(refreshRecurring, (e) => console.error("skip occurrence failed", e));
      }
      return;
    }
    removeTodoItem(idx);
  };
  const moveChecklistItem = (idx: number, date: string) => {
    const it = checklistItems[idx];
    if (!it) return;
    if (it.recurring_id) {
      if (userId) {
        const occDate = it.id.split("@")[1] ?? selectedDate;
        void moveOccurrence(userId, it.recurring_id, occDate, date, null, null)
          .then(refreshRecurring, (e) => console.error("move occurrence failed", e));
      }
      return;
    }
    void moveTodoItem(idx, date);
  };


  // Guest preview mode: unauthenticated visitors see the full workspace and can
  // interact locally (typing, todos, focus mode). Nothing is written to Supabase.
  const isGuest = ready && !userId;
  const [guestTyped, setGuestTyped] = useState(false);
  const [guestGate, setGuestGate] = useState<null | "type" | "save">(null);
  const guestNote = (kind: "type" | "save") => {
    if (!isGuest) return;
    if (kind === "type") {
      if (!guestTyped) setGuestTyped(true);
      setGuestGate((g) => g ?? "type");
    } else {
      setGuestGate("save");
    }
  };
  // Warn guests before losing typed content on refresh / navigation.
  useEffect(() => {
    if (!isGuest || !guestTyped) return;
    const onBefore = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", onBefore);
    return () => window.removeEventListener("beforeunload", onBefore);
  }, [isGuest, guestTyped]);



  const t = templateQ.data;
  const topic = topicQ.data;
  const color = topicColor(topic?.color_key);
  const statusText = (field: string) =>
    savingField === field ? "Saving…" : savedField === field ? "Saved" : "";
  const statusRow = (field: string) => (
    <div className={`de-status ${savedField === field ? "on" : ""}`}>{statusText(field)}</div>
  );
  const isAdminQ = useQuery({
    queryKey: ["is-admin", userId],
    enabled: !!userId,
    staleTime: 5 * 60_000,
    queryFn: async () => {
      const { data } = await supabase.rpc("has_role", { _user_id: userId!, _role: "admin" });
      return !!data;
    },
  });
  // "Resume in focus": open that exact item straight in focus, skipping the section and the focus toggle.
  const resumeReqRef = useRef(0);
  const resumeInFocus = (item: EditedItem) => {
    if (item.kind === "devotional") {
      navigate({ to: "/devotionals/focus/$id", params: { id: item.id } });
      return;
    }
    setWorkspaceMode("entry");
    resumeReqRef.current += 1;
    setWsOpenReq({ id: item.id, n: Date.now() + resumeReqRef.current });
    setFocusSection("workspace");
  };
  const focusBtn = (key: string) => (
    <button
      type="button"
      className={`de-focus-btn${focusSection === key ? " on" : ""}`}
      onClick={() => setFocusSection((cur) => (cur === key ? null : key))}
      aria-label={focusSection === key ? "Exit focus" : "Focus"}
    >
      {focusSection !== key && <ExpandIcon />}
      <span className="lbl">{focusSection === key ? "✕ Exit focus" : "⛶ Focus"}</span>
    </button>
  );


  return (
    <AppShell current="devotionals" hideTopbar={!!userId}>
    <div className="de-root">
      <style dangerouslySetInnerHTML={{ __html: CSS }} />



      <div className="de-shell">
        {templateQ.isLoading ? (
          <div className="de-shell-inner"><div className="de-skel" /></div>
        ) : !t ? (
          <div className="de-shell-inner" style={{ textAlign: "center", padding: 40 }}>Template not found.</div>
        ) : (
          <>
            {search.view === "today" && selectedDate !== todayISO() && (() => {
              const isFutureDate = selectedDate > todayISO();
              const shortDate = new Date(selectedDate + "T00:00:00").toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
              return (
                <div className="de-daybanner">
                  <span className="de-db-text">{isFutureDate ? "📅 Upcoming day · " : "⏳ Past day · "}{shortDate}</span>
                  <button type="button" className="de-db-jump" onClick={() => goToDate(todayISO())}>Jump to today</button>
                </div>
              );
            })()}
            {/* Day header, today's events, edited today (phone: stacked carousel; desktop: date hero with cards beside it). */}
            <MobileWorkspaceTop
              userId={userId}
              dateISO={selectedDate}
              title={entryTitle}
              subtitle={entrySubtitle}
              onTitleChange={(v) => { setEntryTitle(v); scheduleSave("entry_title", v); }}
              onSubtitleChange={(v) => { setEntrySubtitle(v); scheduleSave("entry_subtitle", v); }}
              studioHref={isAdminQ.data ? studioHref() : null}
              events={<TodayEventsBanner userId={userId} dateISO={selectedDate} variant="card" />}
              edited={userId && selectedDate === todayISO() ? (
                <EditedTodayRow
                  userId={userId}
                  workspaceTemplateId={id}
                  onResume={resumeInFocus}
                  onBegin={(t) => t.kind === "study"
                    ? navigate({ to: "/plans/focus/$date", params: { date: todayISO() } })
                    : navigate({ to: "/devotionals/focus/$id", params: { id: t.id } })}
                />
              ) : null}
            />

            <div className="de-desk">
            {/* View switcher */}
            {/* View switcher: Entry vs Day + Full week link */}
            <div className={"de-viewrow" + (workspaceMode === "day" ? " day" : "")}>
              <div className="de-viewtabs">
                <button
                  type="button"
                  className={workspaceMode === "entry" ? "active" : ""}
                  onClick={() => setWorkspaceMode("entry")}
                >
                  Entry
                </button>
                <button
                  type="button"
                  className={workspaceMode === "day" ? "active" : ""}
                  onClick={() => setWorkspaceMode("day")}
                  style={{ display: "inline-flex", alignItems: "center", gap: 6 }}
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>
                  </svg>
                  Day
                </button>
              </div>

              {/* Compact ‹ Today › stepper for Entry view. Day view has its own arrows. */}
              <div style={{ display: "inline-flex", flexDirection: "column", alignItems: "center", gap: 6 }}>
                {workspaceMode === "day" && <span ref={setDayAddSlot} />}
                {workspaceMode !== "day" && (
                  <div style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                    <button
                      type="button"
                      aria-label="Previous day"
                      onClick={() => goToDate(shiftISODate(selectedDate, -1))}
                      style={stepBtnStyle}
                    >
                      ‹
                    </button>
                    <button
                      type="button"
                      onClick={() => goToDate(todayISO())}
                      style={{
                        background: "none", border: "none", cursor: "pointer", padding: "0 6px",
                        fontFamily: "var(--font-body)", fontWeight: 700, fontSize: 12.5,
                        color: selectedDate === todayISO() ? "var(--foreground)" : "var(--teal-ink)",
                        minWidth: 64, textAlign: "center",
                      }}
                    >
                      {shortDateLabel(selectedDate)}
                    </button>
                    <button
                      type="button"
                      aria-label="Next day"
                      onClick={() => goToDate(shiftISODate(selectedDate, 1))}
                      style={stepBtnStyle}
                    >
                      ›
                    </button>
                  </div>
                )}
              </div>
            </div>

            {workspaceMode === "day" ? (
              <CalendarDayView
                userId={userId}
                initialDate={selectedDate}
                defaultTemplateId={id}
                onDateChange={(iso) => goToDate(iso)}
                embedded
                addSlot={dayAddSlot}
              />
            ) : (
              <>


            <PlanDayBanner userId={userId} dateISO={selectedDate} />


            <div className="de-shell-inner">
              {/* Mobile-only section tabs: sticky, follow the scroll */}
              <SectionTabs />

              {/* 1. Where Are You */}
              <div id="sec-where" className={`de-block de-anchor ${focusSection === "where" ? "is-full" : ""}`}>
                <div className="de-block-header">
                  <span className="de-badge where">where are you</span>
                  {focusBtn("where")}
                </div>
                <SectionRichEditor
                  entryKey={`${selectedDate}:${dayLoadVersion}:where`}
                  userId={userId ?? ""}
                  className={`de-where-doc${focusSection === "where" ? " is-focus" : " is-inline"}`}
                  placeholder="Share what you're thinking and feeling with the Lord — let's just start here."
                  value={whereText}
                  forceOpen={focusSection === "where"}
                  onChange={(html) => { setWhereText(html); scheduleSave("where_text", html); }}
                />
                {statusRow("where_text")}
              </div>


              {/* 2/3/4 stacked triad — one connected white card */}
              <div className="de-stack">
                <div className="de-cols" ref={setColsEl}>
                  {/* Read */}
                  <div id="sec-read" className="de-block de-anchor read">
                    <div className="de-block-header">
                      <span className="de-badge read">read</span>
                    </div>
                    <div className="de-prompt">What are you reading today?</div>
                    <ReadStudyLog
                      userId={userId ?? ""}
                      date={selectedDate}
                      guest={isGuest}
                      onGuestGate={() => guestNote("save")}
                      ensureEntry={ensureEntry}
                      onOpen={(itemId) => { setWsOpenReq({ id: itemId, n: Date.now() }); setFocusSection("workspace"); }}
                    />
                  </div>

                  {/* Pray */}
                  <div id="sec-pray" className={`de-block de-anchor de-pray-card ${focusSection === "pray" ? "is-full" : ""}`}>
                    <div className="de-block-header">
                      <span className="de-badge pray">pray</span>
                      <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                        <SavedPrayersButton
                          userId={userId ?? ""}
                          items={prayItems}
                          date={selectedDate}
                          onGuestGate={() => guestNote("save")}
                          onAdd={(item) => { const next = [...prayItems, item]; setPrayItems(next); scheduleSave("pray_items", next); }}
                        />
                        {focusBtn("pray")}
                      </span>
                    </div>
                    <div className="de-prompt">What do you want to bring to God today?</div>
                    
                    {/* Earlier free-form prayer writing stays editable; new prayers are list rows. */}
                    {(stripHtml(prayText).trim() || focusSection === "pray") && (
                      <>
                        <SectionRichEditor
                          entryKey={`${selectedDate}:${dayLoadVersion}:pray`}
                          userId={userId ?? ""}
                          value={prayText}
                          className={`de-pray-doc${focusSection === "pray" ? " is-focus" : " is-inline"}`}
                          placeholder="Jot down your prayer points"
                          forceOpen={focusSection === "pray"}
                          onChange={(html) => { setPrayText(html); scheduleSave("pray_text", html); }}
                        />
                        {statusRow("pray_text")}
                      </>
                    )}
                    <PrayerList
                      userId={userId ?? ""}
                      onGuestGate={() => guestNote("save")}
                      items={prayItems}
                      date={selectedDate}
                      onChange={(next) => { setPrayItems(next); scheduleSave("pray_items", next); }}
                      todayISO={todayISO()}
                      onMove={movePrayerItem}
                      onGoToDate={(d) => goToDate(d)}
                    />
                  </div>

                  {/* To-Do */}
                  <div id="sec-todo" className={`de-block de-anchor ${focusSection === "todo" ? "is-full" : ""}`}>
                    <div className="de-block-header">
                      <span className="de-badge todo">to-do</span>
                      {focusBtn("todo")}
                    </div>
                    <div className="de-prompt">What is God asking you to do today?</div>
                    {(stripHtml(todoText).trim() || focusSection === "todo") && (
                      <>
                        <SectionRichEditor
                          entryKey={`${selectedDate}:${dayLoadVersion}:todo`}
                          userId={userId ?? ""}
                          value={todoText}
                          className={`de-todo-doc${focusSection === "todo" ? " is-focus" : " is-inline"}`}
                          placeholder="What is God asking you to do today?"
                          forceOpen={focusSection === "todo"}
                          onChange={(html) => { setTodoText(html); scheduleSave("todo_text", html); }}
                        />
                        {statusRow("todo_text")}
                      </>
                    )}
                     <TodoChecklist
                      items={checklistItems}
                      selectedDate={selectedDate}
                      todayISO={todayISO()}
                      onUpdate={updateChecklistItem}
                      onAdd={addTodoWithText}
                      onRemove={removeChecklistItem}
                      onMove={moveChecklistItem}
                      onGoToDate={(d) => goToDate(d)}
                    />

                  </div>
                </div>

                {/* Topical devotional bands — aligned to the same 3-col grid */}
                {(topicalsQ.data ?? []).map((tp) => {
                  const c = topicColor(tp.topic?.color_key);
                  const tint = hexToRgba(c, 0.15);
                  const tagBg = hexToRgba(c, 0.35);
                  const tagName = tp.topic?.name ?? tp.title;
                  const readTeaser = tp.scripture_focus || tp.title;
                  const prayTeaser = tp.pray_prompt || "Pray with this in view.";
                  const todoTeaser = tp.apply_prompt || "Carry this into today.";
                  const go = () => navigate({ to: "/devotionals/focus/$id", params: { id: tp.id } });
                  return (
                    <div key={tp.id} className="de-band" style={{ background: tint }}>
                      <div className="de-band-cell" onClick={go}>
                        <span className="de-band-tag" style={{ background: tagBg }}>{tagName}</span>
                        <span className="de-band-line">{readTeaser} <span style={{ opacity: 0.6 }}>Full guidance →</span></span>
                      </div>
                      <div className="de-band-cell" onClick={go}>
                        <span className="de-band-line">{prayTeaser} <span style={{ opacity: 0.6 }}>Full guidance →</span></span>
                      </div>
                      <div className="de-band-cell" onClick={go}>
                        <span className="de-band-line">{todoTeaser} <span style={{ opacity: 0.6 }}>Full guidance →</span></span>
                      </div>
                    </div>
                  );
                })}
              </div>


              {/* 5. Workspace */}
              <div id="sec-workspace" className="de-anchor">
                <WorkspaceSection
                  dailyCard
                  userId={userId ?? ""}
                  ensureEntry={ensureEntry}
                  currentEntryId={currentEntry?.id ?? null}
                  isFocused={focusSection === "workspace"}
                  onToggleFocus={() => setFocusSection((cur) => (cur === "workspace" ? null : "workspace"))}
                  focusItemId={search.ws}
                  openRequest={wsOpenReq}
                  logDate={selectedDate}
                  guest={isGuest}
                  onGuestGate={guestNote}
                  historyEntryId={selectedDate !== todayISO() ? (currentEntry?.id ?? null) : null}
                />
              </div>

            </div>
            </>
            )}
            </div>
          </>

        )}
      </div>

      

      {/* keep navigate reference to avoid unused warning */}
      <span style={{ display: "none" }} aria-hidden onClick={() => navigate({ to: "/devotionals" })} />

      {/* Guest preview: soft banner (first type) + hard modal (save/comment) */}
      {isGuest && guestTyped && guestGate !== "save" && (
        <div style={{
          position: "fixed", left: "50%", transform: "translateX(-50%)",
          bottom: 88, zIndex: 500, background: "var(--primary)", color: "var(--primary-foreground)",
          borderRadius: 999, padding: "10px 18px", boxShadow: "0 10px 30px rgba(24,26,77,0.25)",
          fontFamily: "var(--font-body)", fontWeight: 600, fontSize: 12.5,
          display: "flex", alignItems: "center", gap: 12, maxWidth: "calc(100vw - 32px)",
        }}>
          <span>Sign in to save this as you go.</span>
          <Link to="/auth" style={{ background: "var(--tint)", color: "var(--foreground)", padding: "6px 14px", borderRadius: 999, textDecoration: "none", fontWeight: 700 }}>Sign in</Link>
          <button aria-label="Dismiss" onClick={() => setGuestGate(null)} style={{ background: "transparent", border: "none", color: "var(--primary-foreground)", cursor: "pointer", fontSize: 16, padding: 0, lineHeight: 1 }}>×</button>
        </div>
      )}
      {isGuest && guestGate === "save" && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setGuestGate(null)}
          style={{
            position: "fixed", inset: 0, zIndex: 600, background: "rgba(24,26,77,0.55)",
            display: "flex", alignItems: "center", justifyContent: "center", padding: 20,
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              background: "var(--card)", borderRadius: 16, padding: "28px 26px",
              maxWidth: 400, width: "100%", fontFamily: "var(--font-body)",
              boxShadow: "0 20px 60px rgba(24,26,77,0.35)", textAlign: "center",
            }}
          >
            <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.12em", textTransform: "uppercase", color: "var(--muted-foreground)", marginBottom: 8 }}>Preview mode</div>
            <h3 style={{ fontSize: 20, fontWeight: 800, color: "var(--foreground)", margin: "0 0 10px" }}>Create an account to save your notes</h3>
            <p style={{ fontSize: 13.5, color: "var(--muted-foreground)", lineHeight: 1.55, margin: "0 0 20px" }}>
              You're previewing the workspace — anything you've typed lives only on this device and will be lost when you refresh.
            </p>
            <div style={{ display: "flex", gap: 10, justifyContent: "center", flexWrap: "wrap" }}>
              <Link to="/auth" className="de-signin" style={{ padding: "10px 22px" }}>Create account</Link>
              <button onClick={() => setGuestGate(null)} style={{ background: "transparent", border: "1px solid var(--border)", color: "var(--foreground)", padding: "10px 22px", borderRadius: 20, fontFamily: "var(--font-body)", fontWeight: 700, fontSize: 12.5, cursor: "pointer" }}>Keep previewing</button>
            </div>
          </div>
        </div>
      )}
      <DeleteConfirmModal
        open={!!pendingDeleteStudyId}
        title="Delete this study?"
        itemName={pendingDeleteStudyName}
        message="Only the study is removed. That day's workspace entry — title, Where are you, Pray and To‑Do — is kept, along with any notes."
        busy={deletingStudy}
        onCancel={() => setPendingDeleteStudyId(null)}
        onConfirm={confirmDeleteStudy}
      />
    </div>
    </AppShell>
  );
}

// ============================================================================
// History view (This week / Month) — read-only table of daily entries in range
// ============================================================================

function startOfWeekMonday(d: Date): Date {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  const day = x.getDay(); // 0=Sun..6=Sat
  const diff = (day + 6) % 7; // days since Monday
  x.setDate(x.getDate() - diff);
  return x;
}
function addDays(d: Date, n: number): Date {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
}
function isoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${dd}`;
}

function HistoryView({ userId, templateId, range }: { userId: string; templateId: string; range: "week" | "month" }) {
  const today = new Date(); today.setHours(0, 0, 0, 0);
  let days: Date[] = [];
  if (range === "week") {
    const start = startOfWeekMonday(today);
    days = Array.from({ length: 7 }, (_, i) => addDays(start, i));
  } else {
    const y = today.getFullYear(), m = today.getMonth();
    const last = new Date(y, m + 1, 0).getDate();
    days = Array.from({ length: last }, (_, i) => new Date(y, m, i + 1));
  }
  const startISO = isoDate(days[0]);
  const endISO = isoDate(days[days.length - 1]);

  const histQ = useQuery({
    queryKey: ["dev-history", userId, range, startISO, endISO],
    queryFn: async () => {
      const [entriesRes, wsRes] = await Promise.all([
        supabase.from("devotional_entries").select("*").eq("user_id", userId)
          .gte("entry_date", startISO).lte("entry_date", endISO),
        supabase.from("workspace_items" as any).select("id,tags,created_at,devotional_entry_id")
          .eq("user_id", userId).eq("kind", "note")
          .gte("created_at", startISO + "T00:00:00")
          .lte("created_at", endISO + "T23:59:59"),
      ]);
      if (entriesRes.error) throw entriesRes.error;
      const entries = (entriesRes.data ?? []) as Entry[];
      const ws = (wsRes.data ?? []) as unknown as Array<{ id: string; tags: string[]; created_at: string; devotional_entry_id: string | null }>;

      const tplIds = Array.from(new Set(entries.map(e => e.template_id).filter(Boolean))) as string[];
      let templates: Template[] = [];
      const topicMap: Record<string, Topic> = {};
      if (tplIds.length) {
        const { data: tpls } = await supabase.from("devotional_templates").select("*").in("id", tplIds);
        templates = (tpls ?? []) as Template[];
        const topicIds = Array.from(new Set(templates.map(t => t.topic_id).filter(Boolean))) as string[];
        if (topicIds.length) {
          const { data: tps } = await supabase.from("topics").select("*").in("id", topicIds);
          (tps ?? []).forEach(tp => { topicMap[tp.id] = tp as Topic; });
        }
      }
      const tplMap: Record<string, Template> = {};
      templates.forEach(t => { tplMap[t.id] = t; });

      return { entries, ws, tplMap, topicMap };
    },
  });

  const data = histQ.data;
  // Aggregate per day.
  const perDay = days.map(d => {
    const iso = isoDate(d);
    const dayEntries = (data?.entries ?? []).filter(e => e.entry_date === iso);
    const dayWs = (data?.ws ?? []).filter(w => (w.created_at ?? "").slice(0, 10) === iso);
    const wsItems = dayWs.map(w => ({ id: w.id, tags: (w.tags ?? []) as string[] }));
    // Pick a representative entry for title: prefer default (Abide) template, else first.
    let representative: Entry | undefined;
    if (data) {
      representative = dayEntries.find(e => e.template_id && data.tplMap[e.template_id]?.is_default) ?? dayEntries[0];
    } else representative = dayEntries[0];
    // Focus tags: one per unique template on that day.
    const focusTags = dayEntries
      .filter(e => !!e.template_id)
      .map(e => {
        const tpl = data?.tplMap[e.template_id as string];
        if (!tpl) return null;
        const topic = tpl.topic_id ? data?.topicMap[tpl.topic_id] ?? null : null;
        const isDaily = !!tpl.is_default;
        const color = topic ? topicColor(topic.color_key) : "#181A4D";
        const name = isDaily ? "daily" : (topic?.name ?? tpl.title);
        return { key: tpl.id, name, isDaily, color };
      })
      .filter(Boolean) as Array<{ key: string; name: string; isDaily: boolean; color: string }>;
    // Dedupe by tpl id
    const seen = new Set<string>();
    const uniqueFocus = focusTags.filter(f => (seen.has(f.key) ? false : (seen.add(f.key), true)));
    // Mood dot: amber if there's any written content, lime if entry exists but empty, none otherwise.
    const hasText = dayEntries.some(e =>
      [e.where_text, e.reflect_text, e.scripture_text, e.pray_text, e.todo_text, e.apply_text, e.entry_title, e.entry_subtitle].some(v => (v ?? "").toString().trim().length > 0)
      || (Array.isArray((e as any).pray_items) && (e as any).pray_items.length > 0)
    );
    const mood = dayEntries.length === 0 ? null : hasText ? "#FFAE00" : "#DCE07A";
    const title = representative?.entry_title?.trim()
      || (representative && (representative.where_text ?? representative.reflect_text ?? "").toString().trim().slice(0, 80))
      || (dayEntries.length ? "Untitled entry" : "");
    const subtitle = representative?.entry_subtitle?.trim() ?? "";
    return { date: d, iso, dayEntries, wsItems, uniqueFocus, mood, title, subtitle };
  });

  const written = perDay.filter(p => p.dayEntries.length > 0).length;
  const isFuture = (d: Date) => d.getTime() > today.getTime();
  const rangeLabel = range === "week" ? "this week" : "this month";
  const summary = `${written} of ${perDay.filter(p => !isFuture(p.date)).length} days ${rangeLabel}. Not a score — a mirror.`;

  const weekday = (d: Date) => d.toLocaleDateString(undefined, { weekday: "short" });
  const monthday = (d: Date) => d.toLocaleDateString(undefined, { month: "short", day: "numeric" });

  const navigate = useNavigate();
  const titleText = range === "week" ? "Covered This Week" : "Covered This Month";
  const subtitleText = range === "week"
    ? "An overview of what you've covered, worked on, and worked through with the Lord over the course of this week."
    : "An overview of what came up continually over the month. Use this recap to help plan a few of your studies and workspaces.";

  return (
    <div>
      <div className="de-headtop" style={{ marginBottom: 6 }}>
        <span className="de-headtitle-brand">Abide</span>
        <span className="de-headarrow">→</span>
        <span className="de-headdate">{range === "week" ? "This week" : "Month"}</span>
      </div>
      <div style={{ fontFamily: "var(--font-heading)", fontSize: 27, fontWeight: 700, color: "var(--foreground)", letterSpacing: "-0.01em", margin: "2px 0 6px" }}>
        {titleText}
      </div>
      <p style={{ fontFamily: "var(--font-body)", fontSize: 14, color: "var(--foreground)", opacity: 0.65, margin: "0 0 22px", maxWidth: 640 }}>
        {subtitleText}
      </p>

      {histQ.isLoading ? (
        <div style={{ padding: 40, textAlign: "center", color: "var(--muted-foreground)" }}>Loading…</div>
      ) : (
        <>
          <div className="de-hist-header">
            <div>Day</div><div>Date</div><div>Entry</div><div>Notes</div><div>Focus</div><div>Workspace tags</div><div />
          </div>
          {perDay.map(p => {
            const hasEntry = p.dayEntries.length > 0;
            const future = isFuture(p.date);
            const openRow = () => {
              if (future) return;
              navigate({ to: "/devotionals/$id", params: { id: templateId }, search: { date: p.iso } as any });
            };
            const flatWsTags = p.wsItems.flatMap(w => w.tags.map(t => ({ itemId: w.id, tag: t })));
            return (
              <div
                key={p.iso}
                className={`de-hist-row ${hasEntry ? "" : "empty"}`}
                onClick={openRow}
                role="button"
                tabIndex={future ? -1 : 0}
                onKeyDown={(e) => { if ((e.key === "Enter" || e.key === " ") && !future) { e.preventDefault(); openRow(); } }}
                style={future ? { cursor: "default" } : undefined}
              >
                <div>{weekday(p.date)}</div>
                <div>{monthday(p.date)}</div>
                <div>
                  {hasEntry ? (
                    <>
                      <span className="de-hist-mood" style={{ background: p.mood ?? "transparent" }} />
                      <span className="de-hist-name">{p.title || "Untitled entry"}</span>
                    </>
                  ) : (
                    <>
                      <span className="de-hist-mood" style={{ background: "transparent", border: "1px solid var(--border)" }} />
                      <span style={{ color: "var(--muted-foreground)" }}>— no entry —</span>
                    </>
                  )}
                </div>
                <div>
                  {hasEntry && p.subtitle ? (
                    <span className="de-hist-subtitle">{p.subtitle}</span>
                  ) : (
                    <span className="de-hist-none">—</span>
                  )}
                </div>
                <div className="de-hist-tags">
                  {p.uniqueFocus.length === 0 ? null : p.uniqueFocus.map(f => (
                    f.isDaily ? (
                      <span key={f.key} className="de-hist-tag daily">daily</span>
                    ) : (
                      <span
                        key={f.key}
                        className="de-hist-tag"
                        style={{ background: hexToRgba(f.color, 0.18), color: f.color }}
                      >
                        {f.name}
                      </span>
                    )
                  ))}
                </div>
                <div className="de-hist-tags">
                  {flatWsTags.length === 0 ? (
                    <span className="de-hist-none">none</span>
                  ) : (
                    flatWsTags.map((w, i) => (
                      <Link
                        key={`${w.itemId}-${w.tag}-${i}`}
                        to="/devotionals/$id"
                        params={{ id: templateId }}
                        search={{ date: p.iso, ws: w.itemId } as any}
                        className="de-hist-wstag"
                        onClick={(e) => e.stopPropagation()}
                      >
                        #{w.tag}
                      </Link>
                    ))
                  )}
                </div>
                <div style={{ textAlign: "right" }} onClick={(e) => e.stopPropagation()}>
                  {future ? (
                    <span className="de-hist-none">—</span>
                  ) : (
                    <Link
                      to="/devotionals/$id"
                      params={{ id: templateId }}
                      search={{ date: p.iso } as any}
                      className="de-hist-open"
                    >
                      {hasEntry ? "open →" : "start →"}
                    </Link>
                  )}
                </div>
              </div>
            );
          })}
          <p className="de-streaknote">{summary}</p>
        </>
      )}
    </div>
  );
}


// ============================================================================
// Month calendar view — 7-column grid, static/sample data (wired up later)
// ============================================================================

const MONTH_CAL_CSS = `
.mcal-wrap{font-family:var(--font-body);color:var(--foreground);}
.mcal-nav{display:flex;align-items:center;gap:14px;margin:2px 0 16px;}
.mcal-nav .title{font-family:var(--font-heading);font-size:24px;font-weight:700;color:var(--foreground);letter-spacing:-0.01em;}
.mcal-nav button{width:30px;height:30px;border-radius:50%;border:1px solid var(--border);background:var(--card);color:var(--foreground);font-size:14px;cursor:pointer;display:flex;align-items:center;justify-content:center;font-family:inherit;}
.mcal-nav button:hover{border-color:var(--foreground);}
.mcal-legend{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:16px;}
.mcal-legend > span{display:inline-flex;align-items:center;gap:6px;font-family:var(--font-body);font-size:12px;font-weight:600;color:var(--foreground);background:var(--card);border:1px solid var(--border);border-radius:999px;padding:6px 12px;}
.mcal-legend .dot{width:8px;height:8px;min-width:8px;min-height:8px;border-radius:50%;display:inline-block;flex-shrink:0;}
.mcal-add-btn{white-space:nowrap;min-width:max-content;flex-shrink:0;}
.mcal-dow{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));margin-bottom:6px;}
.mcal-dow div{text-align:center;font-family:var(--font-body);font-size:10.5px;letter-spacing:0.12em;text-transform:uppercase;color:var(--muted-foreground);font-weight:600;min-width:0;}
.mcal-weeks{display:grid;gap:6px;width:100%;}
.mcal-week{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:6px;width:100%;}
.mcal-cell{background:var(--card);border:1px solid var(--border);border-radius:14px;min-height:96px;padding:10px;position:relative;cursor:pointer;display:flex;flex-direction:column;gap:6px;transition:.15s;font-family:var(--font-body);text-align:left;min-width:0;overflow:hidden;}
.mcal-cell > div{max-width:100%;min-width:0;}
.mcal-cell:hover{border-color:var(--foreground);}
.mcal-cell.other{opacity:0.35;}
.mcal-cell.today{box-shadow:inset 0 0 0 2px var(--foreground);}
.mcal-cell.devo{border-left:4px solid var(--accent);}
.mcal-cell.topical{border-right:4px solid var(--teal-ink);}
.mcal-num{font-family:var(--font-body);font-size:13.5px;font-weight:700;color:var(--foreground);}
.mcal-cell.other .mcal-num{color:var(--muted-foreground);}
.mcal-dots{display:flex;gap:4px;flex-wrap:wrap;}
.mcal-dots .d{width:8px;height:8px;min-width:8px;min-height:8px;border-radius:50%;flex-shrink:0;}
.mcal-note{font-family:var(--font-body);font-size:11.5px;color:var(--muted-foreground);line-height:1.3;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;}
@media(max-width:640px){
  .mcal-cell{min-height:64px;padding:6px;border-radius:10px;gap:4px;}
  .mcal-num{font-size:12px;}
  .mcal-note{display:none;}
  .mcal-nav .title{font-family:var(--font-heading);font-size:20px;}
}
`;

// Shared hook: returns Set of ISO dates (YYYY-MM-DD) in [startISO, endISO]
// where the user has ANY content across the 5 devotional sections
// (Where Are You, Read, Pray, To-Do, Workspace) for any template.
function useDevoContentDates(userId: string | null, startISO: string, endISO: string) {
  return useQuery({
    queryKey: ["devo-content-dates", userId, startISO, endISO],
    enabled: !!userId,
    queryFn: async () => {
      const [entriesRes, wsRes] = await Promise.all([
        supabase.from("devotional_entries")
          .select("entry_date, where_text, reflect_text, scripture_text, pray_text, todo_text, pray_items")
          .eq("user_id", userId!)
          .gte("entry_date", startISO).lte("entry_date", endISO),
        supabase.from("workspace_items" as any)
          .select("created_at, devotional_entry_id, title, content")
          .eq("user_id", userId!).eq("kind", "note")
          .gte("created_at", startISO + "T00:00:00")
          .lte("created_at", endISO + "T23:59:59"),
      ]);
      const dates = new Set<string>();
      const nonEmpty = (v: unknown) => typeof v === "string" && v.trim().length > 0;
      for (const e of (entriesRes.data ?? []) as any[]) {
        const where = nonEmpty(e.where_text) || nonEmpty(e.reflect_text);
        if (where || nonEmpty(e.scripture_text) || nonEmpty(e.pray_text) || nonEmpty(e.todo_text) || (Array.isArray(e.pray_items) && e.pray_items.length > 0)) {
          dates.add(e.entry_date);
        }
      }
      for (const w of (wsRes.data ?? []) as any[]) {
        if (nonEmpty(w.title) || nonEmpty(w.content)) {
          dates.add((w.created_at ?? "").slice(0, 10));
        }
      }
      dates.delete("");
      return dates;
    },
  });
}

// Returns Map of ISO date -> topic name for any entry whose template has a topic.
function useTopicalDates(userId: string | null, startISO: string, endISO: string) {
  return useQuery({
    queryKey: ["topical-dates", userId, startISO, endISO],
    enabled: !!userId,
    queryFn: async () => {
      const { data } = await supabase
        .from("devotional_entries")
        .select("entry_date, devotional_templates!inner(topic_id, topics(name))")
        .eq("user_id", userId!)
        .gte("entry_date", startISO).lte("entry_date", endISO)
        .not("devotional_templates.topic_id", "is", null);
      const map = new Map<string, string>();
      for (const row of (data ?? []) as any[]) {
        const name = row.devotional_templates?.topics?.name;
        if (name && row.entry_date) map.set(row.entry_date, name);
      }
      return map;
    },
  });
}

// ============================================================================
// User events (Prayer meeting, Bible study, Discipleship, Other)
// ============================================================================

export type UserEventType = "prayer_meeting" | "bible_study" | "mentor_meeting" | "other";
export type UserEventItemType = "event" | "focus";
export type UserEvent = {
  id: string;
  repeat_rule?: EventRepeatRule | null;
  event_date: string;
  end_date?: string | null;
  source_event?: UserEvent;
  event_type: UserEventType;
  title: string | null;
  color: string;
  notes: string | null;
  item_type?: UserEventItemType;
  start_time?: string | null;
  end_time?: string | null;
  hide_from_workspace?: boolean;
};

const EVENT_TYPE_META: Record<Exclude<UserEventType, "other">, { label: string; color: string }> = {
  prayer_meeting: { label: "Prayer meeting", color: "#E990A2" },
  bible_study: { label: "Bible study", color: "#FFAE00" },
  mentor_meeting: { label: "Discipleship", color: "#8A96E0" },
};

const OTHER_COLOR_SWATCHES: { name: string; value: string }[] = [
  { name: "Navy", value: "#181A4D" },
  { name: "Teal", value: "#0F4A42" },
  { name: "Amber", value: "#FFAE00" },
  { name: "Periwinkle", value: "#8A96E0" },
  { name: "Blush", value: "#E990A2" },
  { name: "Limelight", value: "#DCE07A" },
  { name: "Apple red", value: "#FF3B30" },
  { name: "Neon yellow", value: "#EEFF00" },
  { name: "Gray", value: "#9B9B93" },
];
const OTHER_DEFAULT_COLOR = "#9B9B93";

function eventDisplayLabel(ev: UserEvent): string {
  if (ev.event_type === "other") return ev.title?.trim() || "Event";
  return EVENT_TYPE_META[ev.event_type].label;
}

// Light background colors that need navy text (and rectangular tile) on Week/Month.
const LIGHT_EVENT_BGS = new Set(["#DCE07A", "#EEFF00", "#CAC307", "#FBF8ED"].map(s => s.toUpperCase()));
function isLightEventBg(hex: string): boolean {
  return LIGHT_EVENT_BGS.has((hex || "").toUpperCase());
}

// Returns Map of ISO date -> count of to-do items due on that date (across all entries).
function useTodoDueDates(userId: string | null, startISO: string, endISO: string) {
  return useQuery({
    queryKey: ["todo-due-dates", userId, startISO, endISO],
    enabled: !!userId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("devotional_entries")
        .select("todo_items")
        .eq("user_id", userId!)
        .not("todo_items", "is", null);
      if (error) throw error;
      const map = new Map<string, number>();
      for (const row of (data ?? []) as any[]) {
        const items = Array.isArray(row.todo_items) ? row.todo_items : [];
        for (const it of items) {
          const d = typeof it?.due_date === "string" ? it.due_date : null;
          if (!d || d < startISO || d > endISO) continue;
          map.set(d, (map.get(d) ?? 0) + 1);
        }
      }
      return map;
    },
  });
}

function useUserEvents(userId: string | null, startISO: string, endISO: string) {
  return useQuery({
    queryKey: ["user-events", userId, startISO, endISO],
    enabled: !!userId,
    refetchOnMount: "always",
    queryFn: async () => {
      const data = await fetchCalendarEventRows<UserEvent>(userId!, startISO, endISO);
      return eventsByDay(data, startISO, endISO);
    },
  });
}

/** Resolve a "recur:<taskId>@<originalDate>" event id to that occurrence. */
function recurFromId(id: string, tasksById: Map<string, RecurringTask>): RecurringTask | null {
  const [tid, od] = id.slice(6).split("@");
  const t = tid ? tasksById.get(tid) : undefined;
  return t ? { ...t, ...(od ? { occurrence_date: od } : {}) } : null;
}

/** One-off events plus recurring events expanded over the range (ids "recur:<taskId>@<originalDate>"). */
export function useEventsWithRecurring(userId: string | null, startISO: string, endISO: string) {
  const eventsQ = useUserEvents(userId, startISO, endISO);
  const recurQ = useRecurringTasks(userId);
  const showHolidays = useShowHolidays();
  const map = useMemo(() => {
    const out = new Map<string, UserEvent[]>();
    if (showHolidays) for (const h of holidaysInRange(startISO, endISO)) {
      out.set(h.iso, [{ id: `holiday:${h.iso}:${h.name}`, event_date: h.iso, event_type: "other", title: h.name,
        color: "#B9B4A4", notes: null, item_type: "event", start_time: null, end_time: null } as unknown as UserEvent]);
    }
    for (const [k, v] of eventsQ.data ?? []) out.set(k, [...(out.get(k) ?? []), ...v]);
    const evTasks = (recurQ.data ?? []).filter(t => t.item_kind === "event");
    for (const [iso, tasks] of expandOccurrences(evTasks, startISO, endISO)) {
      const arr = out.get(iso) ?? [];
      for (const t of tasks) arr.push({
        id: `recur:${t.id}@${t.occurrence_date ?? iso}`, event_date: iso, event_type: "other", title: t.title, color: t.color,
        notes: t.notes, item_type: "event", start_time: t.start_time, end_time: t.end_time, hide_from_workspace: !!t.hide_from_workspace,
      } as unknown as UserEvent);
      arr.sort((a: any, b: any) => (a.start_time ?? "zz").localeCompare(b.start_time ?? "zz"));
      out.set(iso, arr);
    }
    return out;
  }, [eventsQ.data, recurQ.data, startISO, endISO, showHolidays]);
  const tasksById = useMemo(() => new Map((recurQ.data ?? []).map(t => [t.id, t] as const)), [recurQ.data]);
  return { map, tasksById };
}

export function AddEventDialog({
  open, onOpenChange, userId, defaultDate, event: suppliedEvent, onSaved, defaultItemType,
  defaultStartTime, defaultEndTime,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  userId: string | null;
  defaultDate: string;
  event?: UserEvent | null;
  onSaved: () => void;
  defaultItemType?: UserEventItemType;
  defaultStartTime?: string;
  defaultEndTime?: string;
}) {
  const event = suppliedEvent?.source_event ?? suppliedEvent;
  const isEdit = !!event;
  const qc = useQueryClient();
  const [date, setDate] = useState(defaultDate);
  const [endDate, setEndDate] = useState(defaultDate);
  const [itemType, setItemType] = useState<UserEventItemType>(defaultItemType ?? "event");
  const [type, setType] = useState<UserEventType>("prayer_meeting");
  const [title, setTitle] = useState("");
  const [color, setColor] = useState<string>(OTHER_DEFAULT_COLOR);
  const [notes, setNotes] = useState("");
  const [startTime, setStartTime] = useState<string>("");
  const [endTime, setEndTime] = useState<string>("");
  const [hideWs, setHideWs] = useState(false);
  const [repeatRule, setRepeatRule] = useState<EventRepeatRule | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [manageCats, setManageCats] = useState(false);
  const [catId, setCatId] = useState<string | null>(null);
  const [confirmCatDelete, setConfirmCatDelete] = useState<string | null>(null);
  const [newCatLabel, setNewCatLabel] = useState("");
  const [newCatColor, setNewCatColor] = useState(CATEGORY_COLORS[0].value);
  const catsQuery = useEventCategories(userId);
  const categories: EventCategory[] = catsQuery.data ?? [];
  const refreshCats = () => { void catsQuery.refetch(); };

  useEffect(() => {
    if (!open) return;
    setManageCats(false);
    setConfirmCatDelete(null);
    setNewCatLabel("");
    setRepeatRule(event?.repeat_rule ?? null);
    if (event) {
      setCatId(
        event.event_type === "other"
          ? (categories.find(c => c.label === (event.title ?? "").trim())?.id ?? null)
          : null,
      );
      setDate(event.event_date);
      setEndDate(event.end_date ?? event.event_date);
      setItemType(event.item_type ?? "event");
      setType(event.event_type);
      setTitle(event.title ?? "");
      setColor(event.color || OTHER_DEFAULT_COLOR);
      setNotes(event.notes ?? "");
      setStartTime((event.start_time ?? "").slice(0, 5));
      setEndTime((event.end_time ?? "").slice(0, 5));
      setHideWs(!!event.hide_from_workspace);
    } else {
      setHideWs(false);
      setCatId(null);
      setDate(defaultDate);
      setEndDate(defaultDate);
      setItemType(defaultItemType ?? "event");
      // Focus items are always custom (no fixed subtype)
      setType(defaultItemType === "focus" ? "other" : "prayer_meeting");
      setTitle("");
      setColor(OTHER_DEFAULT_COLOR);
      setNotes("");
      setStartTime(defaultStartTime ?? "");
      setEndTime(defaultEndTime ?? "");
    }
    setErr(null);
  }, [open, defaultDate, event, defaultItemType, defaultStartTime, defaultEndTime]);

  const isFocus = itemType === "focus";
  // Focus items force custom (title + color)
  const effectiveType: UserEventType = isFocus ? "other" : type;
  const isOther = effectiveType === "other";
  const resolvedColor = isOther ? color : EVENT_TYPE_META[effectiveType].color;

  const save = async () => {
    if (!userId) { setErr("Please sign in to save."); return; }
    if (isOther && !title.trim()) { setErr(isFocus ? "Add a name for this focus item." : "Add a name for this event."); return; }
    const dateError = eventDateError(date, isFocus ? date : endDate, startTime, endTime);
    if (dateError) { setErr(dateError); return; }
    const repeatError = repeatRuleError(isFocus ? null : repeatRule, date);
    if (repeatError) { setErr(repeatError); return; }
    setSaving(true); setErr(null);
    const payload = {
      event_date: date,
      end_date: !isFocus && endDate > date ? endDate : null,
      event_type: effectiveType,
      title: isOther ? title.trim() : null,
      color: resolvedColor,
      notes: notes.trim() || null,
      item_type: itemType,
      start_time: startTime || null,
      end_time: endTime || null,
      hide_from_workspace: !isFocus && hideWs,
      repeat_rule: isFocus ? null : repeatRule,
    };
    let error;
    let savedId: string | null = event?.id ?? null;
    if (isEdit && event) {
      ({ error } = await supabase.from("user_events" as any).update(payload).eq("id", event.id));
    } else {
      let data: any;
      ({ data, error } = await supabase.from("user_events" as any).insert({ user_id: userId, ...payload }).select("id").single());
      savedId = data?.id ?? null;
    }
    if (!error && savedId) {
      // Focus items are scheduled tasks: keep one linked to-do on their day.
      try {
        if (isFocus) await syncFocusTodo(userId, { id: savedId, event_date: date, title: title.trim() }, event?.event_date);
        else if (event?.item_type === "focus") await removeFocusTodo(userId, savedId, event.event_date);
      } catch (error) { console.error("Calendar focus link failed; Workspace will retry", error); }
      qc.invalidateQueries({ queryKey: ["focus-done"] });
      qc.invalidateQueries({ queryKey: ["todo-due-dates"] });
      qc.invalidateQueries({ queryKey: ["dev-entries"] });
      qc.invalidateQueries({ queryKey: ["notes-todos"] });
      qc.invalidateQueries({ queryKey: ["calendar-entries"] });
    }
    setSaving(false);
    if (error) { setErr(error.message); return; }
    qc.invalidateQueries({ queryKey: ["user-events"] });
    qc.invalidateQueries({ queryKey: ["cal-day"] });
    onSaved();
    onOpenChange(false);
  };


  const remove = async () => {
    if (!event) return;
    setConfirmDelete(true);
  };

  const confirmRemove = async () => {
    if (!event) return;
    setDeleting(true); setErr(null);
    const { error } = await supabase.from("user_events" as any).delete().eq("id", event.id);
    if (!error && event.item_type === "focus" && userId) {
      try { await removeFocusTodo(userId, event.id, event.event_date); } catch { /* ignore */ }
      qc.invalidateQueries({ queryKey: ["focus-done"] });
      qc.invalidateQueries({ queryKey: ["dev-entries"] });
      qc.invalidateQueries({ queryKey: ["notes-todos"] });
      qc.invalidateQueries({ queryKey: ["calendar-entries"] });
    }
    setDeleting(false);
    if (error) { setErr(error.message); return; }
    setConfirmDelete(false);
    qc.invalidateQueries({ queryKey: ["user-events"] });
    qc.invalidateQueries({ queryKey: ["cal-day"] });
    onSaved();
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[440px]" style={{ fontFamily: "var(--font-body)", maxHeight: "90vh", overflowY: "auto" }}>
        <DialogHeader>
          <DialogTitle style={{ color: "var(--foreground)", fontWeight: 700 }}>{isEdit ? (isFocus ? "Edit focus item" : "Edit event") : (isFocus ? "Add focus item" : "Add new event")}</DialogTitle>
        </DialogHeader>
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            <div style={{ fontSize: 12, fontWeight: 600, color: "var(--foreground)" }}>Item type</div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
              {(["event", "focus"] as const).map((v) => {
                const active = itemType === v;
                return (
                  <button key={v} type="button" onClick={() => setItemType(v)}
                    style={{
                      padding: "10px 12px", borderRadius: 10,
                      border: active ? `2px solid var(--foreground)` : "1px solid var(--border)",
                      background: active ? "var(--primary)" : "var(--card)", color: active ? "var(--primary-foreground)" : "var(--foreground)",
                      cursor: "pointer", fontFamily: "inherit", fontSize: 13, fontWeight: 700, textAlign: "center",
                    }}>
                    {v === "event" ? "Event" : "Focus item"}
                  </button>
                );
              })}
            </div>
          </div>
          <label style={{ display: "flex", flexDirection: "column", gap: 6, fontSize: 12, fontWeight: 600, color: "var(--foreground)" }}>
            {isFocus ? "Date" : "Start date"}
            <input type="date" value={date} onChange={(e) => { const next = e.target.value; setDate(next); if (endDate === date || endDate < next) setEndDate(next); }}
              style={{ padding: "10px 12px", border: "1px solid var(--border)", borderRadius: 10, fontFamily: "inherit", fontSize: 14 }} />
          </label>
          {!isFocus && <label style={{ display: "flex", flexDirection: "column", gap: 6, fontSize: 12, fontWeight: 600, color: "var(--foreground)" }}>
            End date
            <input type="date" min={date} value={endDate} onChange={(e) => setEndDate(e.target.value)}
              style={{ padding: "10px 12px", border: "1px solid var(--border)", borderRadius: 10, fontFamily: "inherit", fontSize: 14 }} />
            <span style={{ fontWeight: 400, color: "var(--muted-foreground)" }}>Includes this day. Leave the dates the same for a one-day event.</span>
          </label>}
          {!isFocus && endDate > date && <div style={{ fontSize: 12, color: "var(--muted-foreground)" }}>Times are optional: start time applies on the first day, end time on the final day. Leave both blank for an all-day event.</div>}

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
            <label style={{ display: "flex", flexDirection: "column", gap: 6, fontSize: 12, fontWeight: 600, color: "var(--foreground)" }}>
              Start time <span style={{ fontWeight: 400, opacity: 0.6 }}>(optional)</span>
              <input type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)}
                style={{ padding: "10px 12px", border: "1px solid var(--border)", borderRadius: 10, fontFamily: "inherit", fontSize: 14 }} />
            </label>
            <label style={{ display: "flex", flexDirection: "column", gap: 6, fontSize: 12, fontWeight: 600, color: "var(--foreground)" }}>
              End time <span style={{ fontWeight: 400, opacity: 0.6 }}>(optional)</span>
              <input type="time" value={endTime} onChange={(e) => setEndTime(e.target.value)}
                style={{ padding: "10px 12px", border: "1px solid var(--border)", borderRadius: 10, fontFamily: "inherit", fontSize: 14 }} />
            </label>
          </div>

          {!isFocus && (
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                <div style={{ fontSize: 12, fontWeight: 600, color: "var(--foreground)" }}>Event type</div>
                <button type="button" onClick={() => setManageCats(v => !v)}
                  style={{ background: "none", border: "none", padding: 0, cursor: "pointer", fontFamily: "inherit", fontSize: 11.5, fontWeight: 700, color: "var(--foreground)", textDecoration: "underline" }}>
                  {manageCats ? "Done" : "Edit categories"}
                </button>
              </div>
              {/* Built-in types — fixed, not editable */}
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                {([
                  ["prayer_meeting", "Prayer meeting", "#E990A2"],
                  ["bible_study", "Bible study", "#FFAE00"],
                  ["mentor_meeting", "Discipleship", "#8A96E0"],
                ] as const).map(([val, label, sw]) => {
                  const active = type === val;
                  return (
                    <button key={val} type="button" onClick={() => { setType(val); setCatId(null); }}
                      style={{
                        display: "flex", alignItems: "center", gap: 8,
                        padding: "10px 12px", borderRadius: 10,
                        border: active ? `2px solid var(--foreground)` : "1px solid var(--border)",
                        background: "var(--card)", cursor: "pointer",
                        fontFamily: "inherit", fontSize: 13, fontWeight: 600, color: "var(--foreground)",
                        textAlign: "left",
                      }}>
                      <span style={{ width: 12, height: 12, borderRadius: 999, background: sw, flex: "none" }} />
                      {label}
                    </button>
                  );
                })}
                <button type="button" onClick={() => { setType("other"); setCatId(null); }}
                  style={{
                    display: "flex", alignItems: "center", gap: 8,
                    padding: "10px 12px", borderRadius: 10,
                    border: (type === "other" && !catId) ? `2px solid var(--foreground)` : "1px solid var(--border)",
                    background: "var(--card)", cursor: "pointer",
                    fontFamily: "inherit", fontSize: 13, fontWeight: 600, color: "var(--foreground)",
                    textAlign: "left",
                  }}>
                  <span style={{ width: 12, height: 12, borderRadius: 999, background: "#9B9B93", flex: "none" }} />
                  One-off
                </button>
              </div>

              {/* Your own categories — editable, marked with a dotted outline */}
              <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 4 }}>
                <span style={{ fontSize: 10.5, fontWeight: 700, letterSpacing: "0.12em", textTransform: "uppercase", color: "var(--muted-foreground)", whiteSpace: "nowrap" }}>
                  Your categories
                </span>
                <span style={{ flex: 1, borderTop: "1px dashed var(--border)" }} />
              </div>
              {categories.length === 0 ? (
                <div style={{ fontSize: 12, color: "var(--muted-foreground)" }}>
                  None yet — use “Edit categories” to add your own (e.g. Girls night).
                </div>
              ) : (
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                  {categories.map((c) => {
                    const active = type === "other" && catId === c.id;
                    return (
                      <button key={c.id} type="button"
                        onClick={() => { setType("other"); setCatId(c.id); setTitle(c.label); setColor(c.color); }}
                        style={{
                          display: "flex", alignItems: "center", gap: 8,
                          padding: "10px 12px", borderRadius: 10,
                          border: active ? `2px dashed var(--foreground)` : "1px dashed var(--border)",
                          background: "var(--background)", cursor: "pointer",
                          fontFamily: "inherit", fontSize: 13, fontWeight: 600, color: "var(--foreground)",
                          textAlign: "left",
                        }}>
                        <span style={{ width: 12, height: 12, borderRadius: 999, background: c.color, flex: "none" }} />
                        <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{c.label}</span>
                      </button>
                    );
                  })}
                </div>
              )}


              {manageCats && (
                <div style={{ border: "1px solid var(--border)", borderRadius: 12, padding: 12, display: "flex", flexDirection: "column", gap: 10, background: "var(--background)" }}>
                  {categories.map((c) => (
                    <div key={c.id} style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <input
                        type="text"
                        defaultValue={c.label}
                        onBlur={(e) => {
                          const v = e.target.value.trim();
                          if (v && v !== c.label) updateEventCategory(c.id, { label: v }).then(refreshCats);
                        }}
                        style={{ flex: 1, minWidth: 0, padding: "8px 10px", border: "1px solid var(--border)", borderRadius: 8, fontFamily: "inherit", fontSize: 13 }}
                      />
                      <select
                        value={c.color}
                        onChange={(e) => updateEventCategory(c.id, { color: e.target.value }).then(refreshCats)}
                        style={{ padding: "8px 6px", border: "1px solid var(--border)", borderRadius: 8, fontFamily: "inherit", fontSize: 12, background: "var(--card)" }}
                      >
                        {CATEGORY_COLORS.filter(isPickableColor).map(s => <option key={s.value} value={s.value}>{s.name}</option>)}
                      </select>
                      <button type="button" aria-label={`Delete ${c.label}`}
                        onClick={() => { if (confirmCatDelete === c.id) { deleteEventCategory(c.id).then(() => { setConfirmCatDelete(null); if (catId === c.id) setCatId(null); refreshCats(); }); } else setConfirmCatDelete(c.id); }}
                        style={{ background: "none", border: "none", cursor: "pointer", fontFamily: "inherit", fontSize: 11.5, fontWeight: 700, color: "var(--danger)" }}>
                        {confirmCatDelete === c.id ? "Sure?" : "Delete"}
                      </button>
                    </div>
                  ))}
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <input
                      type="text"
                      value={newCatLabel}
                      onChange={(e) => setNewCatLabel(e.target.value)}
                      placeholder="New category (e.g. Girls night)"
                      style={{ flex: 1, minWidth: 0, padding: "8px 10px", border: "1px solid var(--border)", borderRadius: 8, fontFamily: "inherit", fontSize: 13 }}
                    />
                    <select value={newCatColor} onChange={(e) => setNewCatColor(e.target.value)}
                      style={{ padding: "8px 6px", border: "1px solid var(--border)", borderRadius: 8, fontFamily: "inherit", fontSize: 12, background: "var(--card)" }}>
                      {CATEGORY_COLORS.filter(isPickableColor).map(s => <option key={s.value} value={s.value}>{s.name}</option>)}
                    </select>
                    <button type="button"
                      onClick={() => {
                        const v = newCatLabel.trim();
                        if (!userId || !v) return;
                        createEventCategory(userId, v, newCatColor, categories.length)
                          .then((c) => { setNewCatLabel(""); refreshCats(); setType("other"); setCatId(c.id); setTitle(c.label); setColor(c.color); })
                          .catch((e) => setErr(e?.message ?? "Could not add that category."));
                      }}
                      style={{ padding: "8px 12px", borderRadius: 999, border: "none", background: "var(--primary)", color: "var(--primary-foreground)", cursor: "pointer", fontFamily: "inherit", fontSize: 12, fontWeight: 700 }}>
                      Add
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}


          {isOther && (
            <>
              <label style={{ display: "flex", flexDirection: "column", gap: 6, fontSize: 12, fontWeight: 600, color: "var(--foreground)" }}>
                Name
                <input type="text" value={title} onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Concert, Retreat"
                  style={{ padding: "10px 12px", border: "1px solid var(--border)", borderRadius: 10, fontFamily: "inherit", fontSize: 14 }} />
              </label>
              <div>
                <div style={{ fontSize: 12, fontWeight: 600, color: "var(--foreground)", marginBottom: 6 }}>Color</div>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                  {OTHER_COLOR_SWATCHES.filter(isPickableColor).map(sw => {
                    const active = color === sw.value;
                    return (
                      <button key={sw.value} type="button" aria-label={sw.name}
                        onClick={() => setColor(sw.value)}
                        style={{
                          width: 28, height: 28, borderRadius: 999,
                          background: sw.value, cursor: "pointer",
                          border: active ? "2px solid var(--foreground)" : "1px solid var(--border)",
                          boxShadow: active ? "0 0 0 2px #fff inset" : "none",
                        }} />
                    );
                  })}
                </div>
              </div>
            </>
          )}

          <label style={{ display: "flex", flexDirection: "column", gap: 6, fontSize: 12, fontWeight: 600, color: "var(--foreground)" }}>
            Details <span style={{ fontWeight: 400, opacity: 0.6 }}>(optional)</span>
            <textarea value={notes} onChange={(e) => setNotes(e.target.value)}
              rows={3}
              style={{ padding: "10px 12px", border: "1px solid var(--border)", borderRadius: 10, fontFamily: "inherit", fontSize: 14, resize: "vertical" }} />
          </label>

          {!isFocus && (
            <label style={{ display: "flex", alignItems: "flex-start", gap: 10, fontSize: 13, fontWeight: 600, color: "var(--foreground)", cursor: "pointer" }}>
              <input type="checkbox" checked={hideWs} onChange={(e) => setHideWs(e.target.checked)} style={{ marginTop: 3 }} />
              <span>Hide from workspace<span style={{ display: "block", fontSize: 11.5, fontWeight: 400, color: "var(--muted-foreground)" }}>Shows on the calendar only — not in the “things today” row.</span></span>
            </label>
          )}

          {!isFocus && <EventRepeatFields value={repeatRule} onChange={setRepeatRule} startDate={date} />}
          {err && <div style={{ color: "var(--danger)", fontSize: 13 }}>{err}</div>}

          <div style={{ display: "flex", gap: 8, justifyContent: "space-between", alignItems: "center", marginTop: 4, flexWrap: "wrap" }}>
            <div>
              {isEdit && (
                <button type="button" onClick={remove} disabled={deleting || saving}
                  style={{ padding: "7px 14px", borderRadius: 999, border: "1.5px solid var(--danger)", background: "var(--card)", color: "var(--danger)", cursor: deleting ? "wait" : "pointer", fontFamily: "inherit", fontSize: 13, fontWeight: 700 }}>
                  {deleting ? "Deleting…" : "Delete"}
                </button>
              )}
            </div>
            <div style={{ display: "flex", gap: 8 }}>
              <button type="button" onClick={() => onOpenChange(false)}
                style={{ padding: "7px 14px", borderRadius: 999, border: "1px solid var(--border)", background: "var(--card)", cursor: "pointer", fontFamily: "inherit", fontSize: 13, fontWeight: 600, color: "var(--foreground)" }}>
                Cancel
              </button>
              <button type="button" onClick={save} disabled={saving || deleting}
                style={{ padding: "7px 16px", borderRadius: 999, border: "none", background: "var(--primary)", color: "#fff", cursor: saving ? "wait" : "pointer", fontFamily: "inherit", fontSize: 13, fontWeight: 700 }}>
                {saving ? "Saving…" : isEdit ? "Save changes" : "Add event"}
              </button>
            </div>
          </div>
        </div>
      </DialogContent>
      <DeleteConfirmModal
        open={confirmDelete}
        title={event?.repeat_rule ? "Delete this repeating event?" : "Delete this event?"}
        itemName={event?.title || (isFocus ? "this focus item" : "this event")}
        message={event?.repeat_rule ? "This event and all dates in its repeating schedule will be permanently removed from your calendar." : "This event will be permanently removed from your calendar."}
        busy={deleting}
        onCancel={() => setConfirmDelete(false)}
        onConfirm={confirmRemove}
      />
    </Dialog>
  );
}

// ============================================================================
// Today events banner — soft-tinted chips (Today's visual language)
// ============================================================================


const eventTimeLabel = (t?: string | null) => {
  if (!t) return "All day";
  const [h, m] = t.split(":").map(Number);
  if (h === undefined || Number.isNaN(h)) return "All day";
  const d = new Date(); d.setHours(h, m ?? 0, 0, 0);
  return d.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
};

function TodayEventsBanner({ userId, dateISO, variant = "pills" }: { userId: string | null; dateISO: string; variant?: "pills" | "card" }) {
  const qc = useQueryClient();
  const { map: evMap, tasksById } = useEventsWithRecurring(userId, dateISO, dateISO);
  // Timed events drop off once they're over; the clock is re-read every minute.
  const [now, setNow] = useState(() => new Date());
  useEffect(() => { const t = setInterval(() => setNow(new Date()), 60_000); return () => clearInterval(t); }, []);
  const events = sortDayEvents((evMap.get(dateISO) ?? []).filter(e => (e.item_type ?? "event") === "event" && !e.hide_from_workspace && !isEventOver(e, dateISO, now)));
  const [addOpen, setAddOpen] = useState(false);
  const [editEvent, setEditEventRaw] = useState<UserEvent | null>(null);
  const [recurEdit, setRecurEdit] = useState<RecurringTask | null>(null);
  const setEditEvent = (ev: UserEvent | null) => {
    if (ev && ev.id.startsWith("holiday:")) return;
    if (ev && ev.id.startsWith("recur:")) { setRecurEdit(recurFromId(ev.id, tasksById)); return; }
    setEditEventRaw(ev);
  };
  const onSaved = () => qc.invalidateQueries({ queryKey: ["user-events"] });

  if (!userId) return null;
  if (variant === "card") {
    // Mobile Workspace top: one soft card, a row per event. Nothing when the day is empty.
    return (
      <>
        {events.length > 0 && <section className="mw-card mw-events" aria-label="Today's events">
          {events.map((ev) => {
            const place = (ev.notes ?? "").split("\n").map((l) => l.trim()).find((l) => l.length > 0);
            return (
              <button key={ev.id} type="button" className="mw-ev" onClick={() => setEditEvent(ev)}>
                <span className="mw-ev-time">{eventTimeLabel(ev.start_time)}</span>
                <span className="mw-ev-line" aria-hidden="true" />
                <span>
                  <span className="mw-ev-title">{eventDisplayLabel(ev)}</span>
                  {place && <span className="mw-ev-loc">{place}</span>}
                </span>
              </button>
            );
          })}
        </section>}
        <AddEventDialog open={!!editEvent} onOpenChange={(v) => { if (!v) setEditEvent(null); }} userId={userId}
          defaultDate={editEvent?.event_date ?? dateISO} event={editEvent} onSaved={onSaved} />
        <RecurringTaskDialog open={!!recurEdit} onOpenChange={(v) => { if (!v) setRecurEdit(null); }} userId={userId}
          task={recurEdit} onSaved={() => { qc.invalidateQueries({ queryKey: ["recurring-tasks"] }); qc.invalidateQueries({ queryKey: ["recurring-task-completions"] }); }} />
      </>
    );
  }
  if (events.length === 0) {
    // Still show a compact "+ Add" affordance so users can add from Today.
    return (
      <>
        <div style={{ margin: "0 0 18px" }}>
          <button type="button" onClick={() => setAddOpen(true)}
            style={{
              display: "inline-flex", alignItems: "center", gap: 6,
              padding: "7px 14px", borderRadius: 999, background: "var(--card)",
              border: "1.5px dashed var(--border)", color: "var(--muted-foreground)",
              fontFamily: "var(--font-body)", fontSize: 12.5, fontWeight: 700, cursor: "pointer",
            }}>
            + Add event today
          </button>
        </div>
        <AddEventDialog open={addOpen} onOpenChange={setAddOpen} userId={userId} defaultDate={dateISO} onSaved={onSaved} />
      </>
    );
  }

  return (
    <div style={{ margin: "0 0 20px" }}>
      <div style={{ fontFamily: "var(--font-heading)", fontSize: 11, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.12em", color: "var(--muted-foreground)", marginBottom: 8 }}>
        {events.length} thing{events.length === 1 ? "" : "s"} today
      </div>
      <div style={{ display: "flex", gap: 8, overflowX: "auto", paddingBottom: 2, scrollbarWidth: "none" }}>
        {events.map(ev => (
          <button key={ev.id} type="button" onClick={() => setEditEvent(ev)}
            style={{
              display: "inline-flex", alignItems: "center", gap: 7,
              padding: "7px 14px", borderRadius: 999,
              background: hexToRgba(ev.color, 0.2),
              border: `2px solid ${ev.color}`,
              color: "var(--foreground)",
              fontFamily: "var(--font-body)", fontSize: 12.5, fontWeight: 700,
              whiteSpace: "nowrap", flex: "none", cursor: "pointer",
            }}>
            <span style={{ width: 8, height: 8, borderRadius: 999, background: ev.color, flex: "none" }} />
            {eventDisplayLabel(ev)}
          </button>
        ))}
        <button type="button" onClick={() => setAddOpen(true)}
          style={{
            display: "inline-flex", alignItems: "center", gap: 6,
            padding: "8px 14px", borderRadius: 999, background: "var(--card)",
            border: "1.5px dashed var(--border)", color: "var(--muted-foreground)",
            fontFamily: "var(--font-body)", fontSize: 12.5, fontWeight: 700,
            flex: "none", cursor: "pointer",
          }}>
          + Add
        </button>
      </div>
      <AddEventDialog open={addOpen} onOpenChange={setAddOpen} userId={userId} defaultDate={dateISO} onSaved={onSaved} />
      <AddEventDialog open={!!editEvent} onOpenChange={(v) => { if (!v) setEditEvent(null); }} userId={userId}
        defaultDate={editEvent?.event_date ?? dateISO} event={editEvent} onSaved={onSaved} />
      <RecurringTaskDialog open={!!recurEdit} onOpenChange={(v) => { if (!v) setRecurEdit(null); }} userId={userId}
        task={recurEdit} onSaved={() => { qc.invalidateQueries({ queryKey: ["recurring-tasks"] }); qc.invalidateQueries({ queryKey: ["recurring-task-completions"] }); }} />
    </div>
  );
}

// ============================================================================
// Plan-this-day dialog — writes Read/Pray/To-Do straight into that day's
// devotional_entries row (creating the row if needed). Used by future-day
// "+ Plan" on This Week.
// ============================================================================

function PlanDayDialog({
  open, onOpenChange, userId, templateId, defaultDate, onSaved,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  userId: string | null;
  templateId: string;
  defaultDate: string;
  onSaved: () => void;
}) {
  const [scriptureRef, setScriptureRef] = useState("");
  const [scriptureText, setScriptureText] = useState("");
  const [prayText, setPrayText] = useState("");
  const [todoText, setTodoText] = useState("");
  const [items, setItems] = useState<TodoItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !userId) return;
    let alive = true;
    setLoading(true); setErr(null);
    (async () => {
      const { data, error } = await supabase
        .from("devotional_entries")
        .select("scripture_reference, scripture_text, pray_text, todo_text, todo_items")
        .eq("user_id", userId).eq("template_id", templateId).eq("entry_date", defaultDate)
        .order("created_at", { ascending: true }).limit(1).maybeSingle();
      if (!alive) return;
      if (error) setErr(error.message);
      const e = data as any;
      setScriptureRef(e?.scripture_reference ?? "");
      setScriptureText(e?.scripture_text ?? "");
      setPrayText(e?.pray_text ?? "");
      setTodoText(e?.todo_text ?? "");
      setItems(Array.isArray(e?.todo_items) ? (e.todo_items as TodoItem[]) : []);
      setLoading(false);
    })();
    return () => { alive = false; };
  }, [open, userId, templateId, defaultDate]);

  const addItem = () =>
    setItems((cur) => [...cur, { id: crypto.randomUUID(), text: "", done: false, due_date: defaultDate }]);
  const updateItem = (idx: number, patch: Partial<TodoItem>) =>
    setItems((cur) => cur.map((it, i) => (i === idx ? { ...it, ...patch } : it)));
  const removeItem = (idx: number) =>
    setItems((cur) => cur.filter((_, i) => i !== idx));

  const save = async () => {
    if (!userId) { setErr("Please sign in to plan this day."); return; }
    setSaving(true); setErr(null);
    const cleaned = items.filter((it) => it.text.trim().length > 0)
      .map((it) => ({ ...it, due_date: it.due_date ?? defaultDate }));
    const patch = {
      scripture_reference: scriptureRef,
      scripture_text: scriptureText,
      pray_text: prayText,
      todo_text: todoText,
      todo_items: cleaned,
    };
    const { data: existing } = await supabase
      .from("devotional_entries").select("id")
      .eq("user_id", userId).eq("template_id", templateId).eq("entry_date", defaultDate)
      .order("created_at", { ascending: true }).limit(1).maybeSingle();
    const res = existing?.id
      ? await supabase.from("devotional_entries").update(patch as any).eq("id", existing.id)
      : await supabase.from("devotional_entries").insert({
          user_id: userId, template_id: templateId, entry_date: defaultDate, ...patch,
        } as any);
    setSaving(false);
    if (res.error) { setErr(res.error.message); return; }
    onSaved();
    onOpenChange(false);
  };

  const dateLabel = new Date(defaultDate + "T00:00:00").toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" });
  const fieldLabel: React.CSSProperties = { fontSize: 11, fontWeight: 700, letterSpacing: "0.12em", textTransform: "uppercase", color: "var(--foreground)" };
  const input: React.CSSProperties = { padding: "10px 12px", border: "1px solid #E4DFCF", borderRadius: 10, fontFamily: "inherit", fontSize: 14, width: "100%" };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[560px]" style={{ fontFamily: "var(--font-body)", maxHeight: "90vh", overflowY: "auto" }}>
        <DialogHeader>
          <DialogTitle style={{ color: "var(--foreground)", fontWeight: 700 }}>Plan this day</DialogTitle>
          <div style={{ fontSize: 13, color: "var(--muted-foreground)", marginTop: 2 }}>{dateLabel}</div>
        </DialogHeader>
        {loading ? (
          <div style={{ padding: 20, color: "var(--muted-foreground)", fontSize: 14 }}>Loading…</div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <div style={fieldLabel}>Read</div>
              <input type="text" placeholder="What scripture will you read?"
                value={scriptureRef} onChange={(e) => setScriptureRef(e.target.value)} style={input} />
              <textarea rows={3} placeholder="What do you want to notice? Any prompts?"
                value={scriptureText} onChange={(e) => setScriptureText(e.target.value)}
                style={{ ...input, resize: "vertical" }} />
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <div style={fieldLabel}>Pray</div>
              <textarea rows={4} placeholder="What do you want to bring to God on this day?"
                value={prayText} onChange={(e) => setPrayText(e.target.value)}
                style={{ ...input, resize: "vertical" }} />
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <div style={fieldLabel}>To-Do</div>
              <textarea rows={3} placeholder="What are you being called to do on this day?"
                value={todoText} onChange={(e) => setTodoText(e.target.value)}
                style={{ ...input, resize: "vertical" }} />
              <div style={{ display: "flex", flexDirection: "column", gap: 6, marginTop: 4 }}>
                {items.map((it, idx) => (
                  <div key={it.id} style={{ display: "flex", gap: 6, alignItems: "center" }}>
                    <input type="checkbox" checked={it.done}
                      onChange={(e) => updateItem(idx, { done: e.target.checked })} />
                    <input type="text" placeholder="A small, specific step"
                      value={it.text} onChange={(e) => updateItem(idx, { text: e.target.value })}
                      style={{ ...input, flex: 1 }} />
                    <button type="button" onClick={() => removeItem(idx)} aria-label="Remove"
                      style={{ border: "none", background: "transparent", color: "var(--muted-foreground)", fontSize: 20, cursor: "pointer", padding: "0 6px" }}>×</button>
                  </div>
                ))}
                <button type="button" onClick={addItem}
                  style={{ alignSelf: "flex-start", background: "transparent", border: "1px dashed #8A96E0", color: "var(--peri-ink)", padding: "6px 12px", borderRadius: 999, fontFamily: "inherit", fontWeight: 600, fontSize: 12, cursor: "pointer" }}>
                  + Add a check-off step
                </button>
              </div>
            </div>

            {err && <div style={{ color: "var(--danger)", fontSize: 13 }}>{err}</div>}

            <div style={{ display: "flex", gap: 8, justifyContent: "flex-end", marginTop: 4 }}>
              <button type="button" onClick={() => onOpenChange(false)}
                style={{ padding: "7px 14px", borderRadius: 999, border: "1px solid var(--border)", background: "var(--card)", cursor: "pointer", fontFamily: "inherit", fontSize: 13, fontWeight: 600, color: "var(--foreground)" }}>
                Cancel
              </button>
              <button type="button" onClick={save} disabled={saving}
                style={{ padding: "7px 16px", borderRadius: 999, border: "none", background: "var(--primary)", color: "#fff", cursor: saving ? "wait" : "pointer", fontFamily: "inherit", fontSize: 13, fontWeight: 700 }}>
                {saving ? "Saving…" : "Save plan"}
              </button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

// ============================================================================
// New-to-do dialog — adds a single check-off to-do to a chosen date's entry.
// Item is appended to that day's todo_items with due_date=that day, so it
// surfaces at the top of that day's To-Do section like any planned-ahead item.
// ============================================================================

function NewTodoDialog({
  open, onOpenChange, userId, templateId, defaultDate, onSaved,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  userId: string | null;
  templateId: string;
  defaultDate: string;
  onSaved: () => void;
}) {
  const [date, setDate] = useState(defaultDate);
  const [text, setText] = useState("");
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (open) { setDate(defaultDate); setText(""); setErr(null); }
  }, [open, defaultDate]);

  const save = async () => {
    if (!userId) { setErr("Please sign in to add a to-do."); return; }
    if (!text.trim()) { setErr("Add what you want to do."); return; }
    setSaving(true); setErr(null);
    const { data: existing } = await supabase
      .from("devotional_entries").select("id, todo_items")
      .eq("user_id", userId).eq("template_id", templateId).eq("entry_date", date)
      .order("created_at", { ascending: true }).limit(1).maybeSingle();
    const newItem: TodoItem = { id: crypto.randomUUID(), text: text.trim(), done: false, due_date: date };
    let res;
    if (existing?.id) {
      const cur = Array.isArray((existing as any).todo_items) ? ((existing as any).todo_items as TodoItem[]) : [];
      res = await supabase.from("devotional_entries").update({ todo_items: [...cur, newItem] } as any).eq("id", existing.id);
    } else {
      res = await supabase.from("devotional_entries").insert({
        user_id: userId, template_id: templateId, entry_date: date, todo_items: [newItem],
      } as any);
    }
    setSaving(false);
    if (res.error) { setErr(res.error.message); return; }
    onSaved();
    onOpenChange(false);
  };

  const input: React.CSSProperties = { padding: "10px 12px", border: "1px solid #E4DFCF", borderRadius: 10, fontFamily: "inherit", fontSize: 14 };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[440px]" style={{ fontFamily: "var(--font-body)", maxHeight: "90vh", overflowY: "auto" }}>
        <DialogHeader>
          <DialogTitle style={{ color: "var(--foreground)", fontWeight: 700 }}>New to-do</DialogTitle>
        </DialogHeader>
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <label style={{ display: "flex", flexDirection: "column", gap: 6, fontSize: 12, fontWeight: 600, color: "var(--foreground)" }}>
            What are you going to do?
            <input type="text" value={text} onChange={(e) => setText(e.target.value)}
              placeholder="e.g. Text mom, Reach out to Sarah" style={input} autoFocus />
          </label>
          <label style={{ display: "flex", flexDirection: "column", gap: 6, fontSize: 12, fontWeight: 600, color: "var(--foreground)" }}>
            Due date
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} style={input} />
          </label>
          {err && <div style={{ color: "var(--danger)", fontSize: 13 }}>{err}</div>}
          <div style={{ display: "flex", gap: 8, justifyContent: "flex-end", marginTop: 4 }}>
            <button type="button" onClick={() => onOpenChange(false)}
              style={{ padding: "7px 14px", borderRadius: 999, border: "1px solid var(--border)", background: "var(--card)", cursor: "pointer", fontFamily: "inherit", fontSize: 13, fontWeight: 600, color: "var(--foreground)" }}>
              Cancel
            </button>
            <button type="button" onClick={save} disabled={saving}
              style={{ padding: "7px 16px", borderRadius: 999, border: "none", background: "var(--primary)", color: "#fff", cursor: saving ? "wait" : "pointer", fontFamily: "inherit", fontSize: 13, fontWeight: 700 }}>
              {saving ? "Saving…" : "Add to-do"}
            </button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// Static sample data — topical + notes still sample; devo tag now live.
const SAMPLE_TOPICAL_DAYS = new Set([21,22,23,24,25,29,30,31]);
const SAMPLE_NOTES: Record<number, string> = {
  3: "Rooted — Day 3",
  9: "Still Waters — Day 9",
  15: "Held — Day 15",
  22: "Marriage — Day 2",
  29: "Motherhood — Day 1",
};

export function MonthCalendarView({ templateId, userId }: { templateId: string; userId: string | null }) {
  const navigate = useNavigate();
  const todayD = new Date(); todayD.setHours(0, 0, 0, 0);
  const [cursor, setCursor] = useState<{ y: number; m: number }>(() => ({ y: todayD.getFullYear(), m: todayD.getMonth() }));

  const first = new Date(cursor.y, cursor.m, 1);
  const startDow = first.getDay(); // 0=Sun..6=Sat, mockup uses Sun-start
  const daysInMonth = new Date(cursor.y, cursor.m + 1, 0).getDate();
  const prevMonthDays = new Date(cursor.y, cursor.m, 0).getDate();

  // Build 6 weeks x 7 = 42 cells.
  type Cell = { date: Date; iso: string; inMonth: boolean; dayNum: number };
  const cells: Cell[] = [];
  for (let i = 0; i < 42; i++) {
    const offset = i - startDow;
    const date = new Date(cursor.y, cursor.m, 1 + offset);
    cells.push({
      date,
      iso: isoDate(date),
      inMonth: date.getMonth() === cursor.m,
      dayNum: date.getDate(),
    });
  }
  const weeks: Cell[][] = [];
  for (let w = 0; w < 6; w++) weeks.push(cells.slice(w * 7, w * 7 + 7));
  // Trim trailing all-other-month week if unused.
  while (weeks.length > 4 && weeks[weeks.length - 1].every(c => !c.inMonth)) weeks.pop();

  const rangeStartISO = cells[0].iso;
  const rangeEndISO = cells[cells.length - 1].iso;
  const devoDatesQ = useDevoContentDates(userId, rangeStartISO, rangeEndISO);
  const devoDates = devoDatesQ.data ?? new Set<string>();
  const topicalQ = useTopicalDates(userId, rangeStartISO, rangeEndISO);
  const topicalMap = topicalQ.data ?? new Map<string, string>();
  const { map: eventsMap, tasksById } = useEventsWithRecurring(userId, rangeStartISO, rangeEndISO);
  const [recurEdit, setRecurEdit] = useState<RecurringTask | null>(null);
  const openEv = (ev: UserEvent) => {
    const id = String(ev.id);
    if (id.startsWith("holiday:")) return;
    if (id.startsWith("recur:")) { const t = recurFromId(id, tasksById); if (t) setRecurEdit(t); return; }
    setEditEvent(ev);
  };
  const todoDueQ = useTodoDueDates(userId, rangeStartISO, rangeEndISO);
  const todoDueMap = todoDueQ.data ?? new Map<string, number>();
  const qc = useQueryClient();
  const [addOpen, setAddOpen] = useState(false);
  const [addDate, setAddDate] = useState<string>(isoDate(todayD));
  const [editEvent, setEditEvent] = useState<UserEvent | null>(null);
  const [todoOpen, setTodoOpen] = useState(false);
  const [todoDate, setTodoDate] = useState<string>(isoDate(todayD));

  const monthTitle = first.toLocaleDateString(undefined, { month: "long", year: "numeric" });
  const dowLabels = ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"];
  void prevMonthDays; // reserved

  const isToday = (d: Date) =>
    d.getFullYear() === todayD.getFullYear() && d.getMonth() === todayD.getMonth() && d.getDate() === todayD.getDate();

  const openDay = (c: Cell) => {
    if (c.date.getTime() > todayD.getTime()) return;
    navigate({ to: "/devotionals/$id", params: { id: templateId }, search: { date: c.iso } as any });
  };

  return (
    <div className="mcal-wrap">
      <style dangerouslySetInnerHTML={{ __html: MONTH_CAL_CSS }} />

      <div className="de-headtop" style={{ marginBottom: 6 }}>
        <span className="de-headtitle-brand">Abide</span>
        <span className="de-headarrow">→</span>
        <span className="de-headdate">Month</span>
      </div>
      <div style={{ fontFamily: "var(--font-heading)", fontSize: 27, fontWeight: 700, color: "var(--foreground)", letterSpacing: "-0.01em", margin: "2px 0 6px" }}>
        Covered This Month
      </div>
      <p style={{ fontFamily: "var(--font-body)", fontSize: 14, color: "var(--foreground)", opacity: 0.65, margin: "0 0 18px", maxWidth: 640 }}>
        An overview of what came up continually over the month. Use this recap to help plan a few of your studies and workspaces.
      </p>

      <div className="mcal-nav" style={{ justifyContent: "space-between" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <button aria-label="Previous month" onClick={() => setCursor(c => ({ y: c.m === 0 ? c.y - 1 : c.y, m: (c.m + 11) % 12 }))}>‹</button>
          <div className="title">{monthTitle}</div>
          <button aria-label="Next month" onClick={() => setCursor(c => ({ y: c.m === 11 ? c.y + 1 : c.y, m: (c.m + 1) % 12 }))}>›</button>
        </div>
        <div style={{ display: "flex", gap: 8, flexShrink: 0 }}>
          <button type="button" className="mcal-add-btn" onClick={() => { setTodoDate(isoDate(todayD)); setTodoOpen(true); }}
            style={{ width: "auto", padding: "6px 14px", borderRadius: 999, border: "1px solid var(--foreground)", background: "var(--card)", color: "var(--foreground)", fontFamily: "var(--font-body)", fontSize: 12, fontWeight: 700, cursor: "pointer", whiteSpace: "nowrap", minWidth: "max-content", flexShrink: 0 }}>
            + New To-Do
          </button>
          <button type="button" className="mcal-add-btn" onClick={() => { setAddDate(isoDate(todayD)); setAddOpen(true); }}
            style={{ width: "auto", padding: "6px 14px", borderRadius: 999, border: "1px solid var(--foreground)", background: "var(--primary)", color: "#fff", fontFamily: "var(--font-body)", fontSize: 12, fontWeight: 700, cursor: "pointer", whiteSpace: "nowrap", minWidth: "max-content", flexShrink: 0 }}>
            + New Event
          </button>
        </div>
      </div>

      <div className="mcal-legend">
        <span><span className="dot" style={{ background: "var(--tint)" }} /> Daily devotional</span>
        <span><span className="dot" style={{ background: "#0F4A42" }} /> Topical devotional</span>
      </div>

      <div className="mcal-dow">{dowLabels.map(d => <div key={d}>{d}</div>)}</div>

      <div className="mcal-weeks">
        {weeks.map((week, wi) => (
          <div key={wi} className="mcal-week">
            {week.map(c => {
              // Devo + topical tags are live; note preview still sample.
              const isCurrentRealMonth = c.date.getFullYear() === todayD.getFullYear() && c.date.getMonth() === todayD.getMonth();
              const hasDevo = devoDates.has(c.iso);
              const topicalName = topicalMap.get(c.iso);
              const hasTopical = !!topicalName;
              const note = topicalName ?? (c.inMonth && isCurrentRealMonth ? SAMPLE_NOTES[c.dayNum] : undefined);
              const cls = [
                "mcal-cell",
                c.inMonth ? "" : "other",
                isToday(c.date) ? "today" : "",
                hasDevo ? "devo" : "",
                hasTopical ? "topical" : "",
              ].filter(Boolean).join(" ");
              return (
                <button
                  type="button"
                  key={c.iso}
                  className={cls}
                  onClick={() => openDay(c)}
                >
                  <div className="mcal-num">{c.dayNum}</div>
                  {(hasDevo || hasTopical) && (
                    <div className="mcal-dots">
                      {hasDevo && <span className="d" style={{ background: "var(--tint)" }} />}
                      {hasTopical && <span className="d" style={{ background: "#0F4A42" }} />}
                    </div>
                  )}
                  {note && <div className="mcal-note">{note}</div>}
                  {(eventsMap.get(c.iso) ?? []).length > 0 && (
                    <div style={{ display: "flex", flexDirection: "column", gap: 3, marginTop: 4, alignItems: "flex-start" }}>
                      {(eventsMap.get(c.iso) ?? []).slice(0, 3).map(ev => {
                        const light = isLightEventBg(ev.color);
                        const fg = light ? "#181A4D" : "#fff";
                        return (
                        <span key={ev.id} title={eventDisplayLabel(ev)} role="button" tabIndex={0}
                          onClick={(e) => { e.stopPropagation(); openEv(ev); }}
                          onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); e.stopPropagation(); openEv(ev); } }}
                          style={{
                            display: "inline-flex", alignItems: "center", gap: 4, maxWidth: "100%", overflow: "hidden", whiteSpace: "nowrap",
                            padding: "2px 8px", borderRadius: light ? 6 : 999, background: ev.color,
                            color: fg, fontFamily: "var(--font-body)", fontSize: 10, fontWeight: 700,
                            cursor: "pointer",
                          }}>
                          <span style={{ width: 6, height: 6, borderRadius: "50%", background: fg, flexShrink: 0, display: "inline-block" }} />
                          <span style={{ overflow: "hidden", textOverflow: "ellipsis" }}>{eventDisplayLabel(ev)}</span>
                        </span>
                        );
                      })}
                    </div>
                  )}
                  {(todoDueMap.get(c.iso) ?? 0) > 0 && (
                    <div style={{ marginTop: 4 }}>
                      <span title={`${todoDueMap.get(c.iso)} to-do${todoDueMap.get(c.iso)! > 1 ? "s" : ""} due — tap to open`}
                        style={{
                          display: "inline-block", padding: "2px 8px", borderRadius: 999,
                          background: "#8A96E0", color: "#fff",
                          fontFamily: "var(--font-body)", fontSize: 10, fontWeight: 700,
                        }}>
                        {todoDueMap.get(c.iso)} to-do{todoDueMap.get(c.iso)! > 1 ? "s" : ""}
                      </span>
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        ))}
      </div>
      <AddEventDialog open={addOpen} onOpenChange={setAddOpen} userId={userId} defaultDate={addDate}
        onSaved={() => qc.invalidateQueries({ queryKey: ["user-events"] })} />
      <AddEventDialog open={!!editEvent} onOpenChange={(v) => { if (!v) setEditEvent(null); }} userId={userId}
        defaultDate={editEvent?.event_date ?? isoDate(todayD)} event={editEvent}
        onSaved={() => qc.invalidateQueries({ queryKey: ["user-events"] })} />
      <RecurringTaskDialog open={!!recurEdit} onOpenChange={(v) => { if (!v) setRecurEdit(null); }} userId={userId}
        task={recurEdit} onSaved={() => { qc.invalidateQueries({ queryKey: ["recurring-tasks"] }); qc.invalidateQueries({ queryKey: ["recurring-task-completions"] }); }} />
      <NewTodoDialog open={todoOpen} onOpenChange={setTodoOpen} userId={userId} templateId={templateId} defaultDate={todoDate}
        onSaved={() => {
          qc.invalidateQueries({ queryKey: ["todo-due-dates"] });
          qc.invalidateQueries({ queryKey: ["dev-entries"] });
          qc.invalidateQueries({ queryKey: ["devo-content-dates"] });
        }} />
    </div>
  );
}

// ============================================================================
// Week list view — one row per day, static/sample data (wired up later)
// ============================================================================

const WEEK_LIST_CSS = `
.wlist-wrap{font-family:var(--font-body);color:var(--foreground);}
.wlist-nav{display:flex;align-items:center;gap:14px;margin:2px 0 16px;}
.wlist-nav .title{font-family:var(--font-heading);font-size:24px;font-weight:700;color:var(--foreground);letter-spacing:-0.01em;}
.wlist-nav button{width:30px;height:30px;border-radius:50%;border:1px solid var(--border);background:var(--card);color:var(--foreground);font-size:14px;cursor:pointer;display:flex;align-items:center;justify-content:center;font-family:inherit;}
.wlist-nav button:hover{border-color:var(--foreground);}
.wlist-legend{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:16px;}
.wlist-legend > span{display:inline-flex;align-items:center;gap:6px;font-family:var(--font-body);font-size:12px;font-weight:600;color:var(--foreground);background:var(--card);border:1px solid var(--border);border-radius:999px;padding:6px 12px;}
.wlist-legend .dot{width:8px;height:8px;min-width:8px;min-height:8px;border-radius:50%;display:inline-block;flex-shrink:0;}
.wlist-add-btn{white-space:nowrap;min-width:max-content;flex-shrink:0;}
.wlist{display:flex;flex-direction:column;gap:10px;}
.wl-day{background:var(--card);border:1px solid var(--border);border-radius:16px;padding:16px 18px;display:grid;grid-template-columns:64px 1fr auto;gap:14px;align-items:start;font-family:var(--font-body);}
.wl-day.today{box-shadow:inset 0 0 0 2px var(--foreground);}
.wl-day.devo{border-left:4px solid var(--accent);}
.wl-day.topical{border-right:4px solid var(--teal-ink);}
.wl-date{text-align:center;}
.wl-date .dow{font-family:var(--font-body);font-size:10.5px;letter-spacing:0.12em;text-transform:uppercase;color:var(--muted-foreground);font-weight:700;}
.wl-date .num{font-family:var(--font-body);font-size:24px;font-weight:700;color:var(--foreground);}
.wl-body{display:flex;flex-direction:column;gap:9px;min-width:0;}
.wl-tags{display:flex;gap:6px;flex-wrap:wrap;}
.wl-tag{font-family:var(--font-body);font-size:11px;font-weight:700;padding:5px 11px;border-radius:8px;display:inline-flex;align-items:center;gap:5px;line-height:1.4;}
.wl-tag .tdot{width:6px;height:6px;min-width:6px;min-height:6px;border-radius:50%;flex-shrink:0;}
.wl-tag.devo{background:var(--tint);color:var(--foreground);}
.wl-tag.topical{background:#0F4A42;color:#fff;}
.wl-tag.empty{background:color-mix(in srgb, var(--foreground) 5%, transparent);color:var(--muted-foreground);font-weight:600;}
.wl-note{width:100%;border:1px dashed var(--border);border-radius:10px;padding:9px 11px;font-family:var(--font-body);font-size:14px;color:var(--foreground);background:transparent;min-height:34px;}
.wl-note::placeholder{color:var(--muted-foreground);}
.wl-actions{display:flex;flex-direction:column;gap:6px;align-items:flex-end;}
.wl-link{font-family:var(--font-body);font-size:11.5px;font-weight:600;color:var(--foreground);background:none;border:none;cursor:pointer;padding:0;text-decoration:underline;text-underline-offset:2px;}
.wl-chip{font-family:var(--font-body);font-size:11px;color:var(--muted-foreground);border:1px solid var(--border);background:var(--card);border-radius:999px;padding:4px 10px;cursor:pointer;}
@media(max-width:520px){
  .wl-day{grid-template-columns:48px 1fr;padding:14px;}
  .wl-actions{grid-column:1/-1;flex-direction:row;justify-content:flex-end;align-items:center;}
  .wlist-nav .title{font-family:var(--font-heading);font-size:18px;}
  .wlist-nav{gap:10px;}
  .wlist-nav > div:first-child{gap:10px;}
}
`;

// Static sample data — topical + notes still sample; devo tag now live.
const SAMPLE_WEEK_TOPICAL: Record<number, string> = {
  21: "Marriage", 22: "Marriage", 23: "Marriage", 24: "Marriage", 25: "Marriage",
  29: "Motherhood", 30: "Motherhood", 31: "Motherhood",
};
const SAMPLE_WEEK_NOTES: Record<number, string> = {
  3: "Ask Maya about the retreat dates.",
  16: "Slow morning — no calls before 9.",
};

function startOfWeekSunday(d: Date): Date {
  const x = new Date(d); x.setHours(0, 0, 0, 0);
  x.setDate(x.getDate() - x.getDay());
  return x;
}

export function WeekListView({ templateId, userId }: { templateId: string; userId: string | null }) {
  const navigate = useNavigate();
  const todayD = new Date(); todayD.setHours(0, 0, 0, 0);
  const [anchor, setAnchor] = useState<Date>(() => startOfWeekSunday(todayD));

  const days: Date[] = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(anchor); d.setDate(anchor.getDate() + i); return d;
  });
  const endD = days[6];

  const devoDatesQ = useDevoContentDates(userId, isoDate(anchor), isoDate(endD));
  const devoDates = devoDatesQ.data ?? new Set<string>();
  const topicalQ = useTopicalDates(userId, isoDate(anchor), isoDate(endD));
  const topicalMap = topicalQ.data ?? new Map<string, string>();
  const { map: eventsMap, tasksById } = useEventsWithRecurring(userId, isoDate(anchor), isoDate(endD));
  const [recurEdit, setRecurEdit] = useState<RecurringTask | null>(null);
  const openEv = (ev: UserEvent) => {
    const id = String(ev.id);
    if (id.startsWith("holiday:")) return;
    if (id.startsWith("recur:")) { const t = recurFromId(id, tasksById); if (t) setRecurEdit(t); return; }
    setEditEvent(ev);
  };
  const todoDueQ = useTodoDueDates(userId, isoDate(anchor), isoDate(endD));
  const todoDueMap = todoDueQ.data ?? new Map<string, number>();
  const qc = useQueryClient();

  // Per-day free-form notes for this week (persisted).
  const dayNotesQ = useQuery({
    queryKey: ["day-notes", userId, isoDate(anchor), isoDate(endD)],
    enabled: !!userId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("day_notes")
        .select("note_date, body")
        .eq("user_id", userId!)
        .gte("note_date", isoDate(anchor))
        .lte("note_date", isoDate(endD));
      if (error) throw error;
      const m = new Map<string, string>();
      (data ?? []).forEach((r: any) => m.set(r.note_date as string, (r.body as string) ?? ""));
      return m;
    },
  });
  const dayNotes = dayNotesQ.data ?? new Map<string, string>();
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const noteTimers = useRef<Record<string, ReturnType<typeof setTimeout> | null>>({});

  const saveDayNote = async (dateISO: string, body: string) => {
    if (!userId) return;
    const { error } = await supabase
      .from("day_notes")
      .upsert({ user_id: userId, note_date: dateISO, body }, { onConflict: "user_id,note_date" });
    if (!error) qc.invalidateQueries({ queryKey: ["day-notes", userId] });
  };
  const onNoteChange = (dateISO: string, body: string) => {
    setNoteDrafts(p => ({ ...p, [dateISO]: body }));
    if (noteTimers.current[dateISO]) clearTimeout(noteTimers.current[dateISO]!);
    noteTimers.current[dateISO] = setTimeout(() => { void saveDayNote(dateISO, body); }, 700);
  };

  const [addOpen, setAddOpen] = useState(false);
  const [addDate, setAddDate] = useState<string>(isoDate(todayD));
  const [editEvent, setEditEvent] = useState<UserEvent | null>(null);
  const [todoOpen, setTodoOpen] = useState(false);
  const [todoDate, setTodoDate] = useState<string>(isoDate(todayD));
  const [planOpen, setPlanOpen] = useState(false);
  const [planDate, setPlanDate] = useState<string>(isoDate(todayD));

  const monthShort = (d: Date) => d.toLocaleDateString(undefined, { month: "short" });
  const rangeTitle =
    anchor.getMonth() === endD.getMonth()
      ? `${monthShort(anchor)} ${anchor.getDate()} – ${endD.getDate()}`
      : `${monthShort(anchor)} ${anchor.getDate()} – ${monthShort(endD)} ${endD.getDate()}`;

  const dowLabels = ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"];

  const isToday = (d: Date) =>
    d.getFullYear() === todayD.getFullYear() && d.getMonth() === todayD.getMonth() && d.getDate() === todayD.getDate();

  const openDay = (d: Date) => {
    if (d.getTime() > todayD.getTime()) return;
    navigate({ to: "/devotionals/$id", params: { id: templateId }, search: { date: isoDate(d) } as any });
  };

  const shiftWeek = (delta: number) => {
    const n = new Date(anchor); n.setDate(anchor.getDate() + delta * 7);
    setAnchor(n);
  };

  return (
    <div className="wlist-wrap">
      <style dangerouslySetInnerHTML={{ __html: WEEK_LIST_CSS }} />

      <div className="de-headtop" style={{ marginBottom: 6 }}>
        <span className="de-headtitle-brand">Abide</span>
        <span className="de-headarrow">→</span>
        <span className="de-headdate">This week</span>
      </div>
      <div style={{ fontFamily: "var(--font-heading)", fontSize: 27, fontWeight: 700, color: "var(--foreground)", letterSpacing: "-0.01em", margin: "2px 0 6px" }}>
        Covered This Week
      </div>
      <p style={{ fontFamily: "var(--font-body)", fontSize: 14, color: "var(--foreground)", opacity: 0.65, margin: "0 0 18px", maxWidth: 640 }}>
        An overview of what you've covered, worked on, and worked through with the Lord over the course of this week.
      </p>

      <div className="wlist-nav" style={{ justifyContent: "space-between" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <button aria-label="Previous week" onClick={() => shiftWeek(-1)}>‹</button>
          <div className="title">{rangeTitle}</div>
          <button aria-label="Next week" onClick={() => shiftWeek(1)}>›</button>
        </div>
        <div style={{ display: "flex", gap: 8, flexShrink: 0 }}>
          <button type="button" className="wlist-add-btn" onClick={() => { setTodoDate(isoDate(todayD)); setTodoOpen(true); }}
            style={{ width: "auto", padding: "6px 14px", borderRadius: 999, border: "1px solid var(--foreground)", background: "var(--card)", color: "var(--foreground)", fontFamily: "var(--font-body)", fontSize: 12, fontWeight: 700, cursor: "pointer", whiteSpace: "nowrap", minWidth: "max-content", flexShrink: 0 }}>
            + New To-Do
          </button>
          <button type="button" className="wlist-add-btn" onClick={() => { setAddDate(isoDate(todayD)); setAddOpen(true); }}
            style={{ width: "auto", padding: "6px 14px", borderRadius: 999, border: "1px solid var(--foreground)", background: "var(--primary)", color: "#fff", fontFamily: "var(--font-body)", fontSize: 12, fontWeight: 700, cursor: "pointer", whiteSpace: "nowrap", minWidth: "max-content", flexShrink: 0 }}>
            + New Event
          </button>
        </div>
      </div>

      <div className="wlist-legend">
        <span><span className="dot" style={{ background: "var(--tint)" }} /> Daily devotional</span>
        <span><span className="dot" style={{ background: "#0F4A42" }} /> Topical devotional</span>
      </div>

      <div className="wlist">
        {days.map(d => {
          const isCurrentRealMonth =
            d.getFullYear() === todayD.getFullYear() && d.getMonth() === todayD.getMonth();
          const dayNum = d.getDate();
          const hasDevo = devoDates.has(isoDate(d));
          const topicalName = topicalMap.get(isoDate(d));
          const dISO = isoDate(d);
          const note = noteDrafts[dISO] ?? dayNotes.get(dISO) ?? "";

          const isPast = d.getTime() < todayD.getTime();
          const today = isToday(d);
          const cls = [
            "wl-day",
            today ? "today" : "",
            hasDevo ? "devo" : "",
            topicalName ? "topical" : "",
          ].filter(Boolean).join(" ");

          return (
            <div key={isoDate(d)} className={cls}>
              <div className="wl-date">
                <div className="dow">{dowLabels[d.getDay()]}</div>
                <div className="num">{dayNum}</div>
              </div>
              <div className="wl-body">
                <div className="wl-tags">
                  {hasDevo ? (
                    <span className="wl-tag devo"><span className="tdot" style={{ background: "var(--primary)" }} />Devotional</span>
                  ) : isPast ? (
                    <span className="wl-tag empty">— not entered</span>
                  ) : null}
                  {topicalName && (
                    <span className="wl-tag topical"><span className="tdot" style={{ background: "var(--card)" }} />{topicalName}</span>
                  )}
                  {(eventsMap.get(isoDate(d)) ?? []).map(ev => {
                    const light = isLightEventBg(ev.color);
                    const fg = light ? "#181A4D" : "#fff";
                    return (
                    <button key={ev.id} type="button" onClick={() => openEv(ev)}
                      style={{
                        display: "inline-flex", alignItems: "center", gap: 6,
                        padding: "4px 10px", borderRadius: light ? 6 : 999, background: ev.color,
                        color: fg, fontFamily: "var(--font-body)", fontSize: 12, fontWeight: 700,
                        border: "none", cursor: "pointer",
                      }}>
                      <span style={{ width: 7, height: 7, borderRadius: "50%", background: fg, flexShrink: 0, display: "inline-block" }} />
                      {eventDisplayLabel(ev)}
                    </button>
                    );
                  })}
                  {(todoDueMap.get(isoDate(d)) ?? 0) > 0 && (
                    <button type="button" onClick={() => openDay(d)}
                      style={{
                        display: "inline-flex", alignItems: "center", gap: 6,
                        padding: "4px 10px", borderRadius: 999, background: "#8A96E0",
                        color: "#fff", fontFamily: "var(--font-body)", fontSize: 12, fontWeight: 700,
                        border: "none", cursor: "pointer",
                      }}
                      title="Open to see these to-dos">
                      {todoDueMap.get(isoDate(d))} to-do{todoDueMap.get(isoDate(d))! > 1 ? "s" : ""} due
                    </button>
                  )}
                </div>
                <textarea
                  className="wl-note"
                  value={note}
                  onChange={(e) => onNoteChange(dISO, e.target.value)}
                  onBlur={(e) => { if (noteTimers.current[dISO]) clearTimeout(noteTimers.current[dISO]!); void saveDayNote(dISO, e.target.value); }}
                  placeholder={!userId ? "Sign in to add a note" : isPast ? "No note added" : "Add a note for this day…"}
                  disabled={!userId}
                  rows={1}
                />

              </div>
              <div className="wl-actions">
                {hasDevo ? (
                  <button type="button" className="wl-link" onClick={() => openDay(d)}>View workspace</button>
                ) : d.getTime() > todayD.getTime() ? (
                  <button type="button" className="wl-chip"
                    onClick={() => { setPlanDate(isoDate(d)); setPlanOpen(true); }}>
                    + Plan
                  </button>
                ) : (
                  <button type="button" className="wl-chip" onClick={() => openDay(d)}>+ plan</button>
                )}
              </div>
            </div>
          );
        })}
      </div>
      <AddEventDialog open={addOpen} onOpenChange={setAddOpen} userId={userId} defaultDate={addDate}
        onSaved={() => qc.invalidateQueries({ queryKey: ["user-events"] })} />
      <AddEventDialog open={!!editEvent} onOpenChange={(v) => { if (!v) setEditEvent(null); }} userId={userId}
        defaultDate={editEvent?.event_date ?? isoDate(todayD)} event={editEvent}
        onSaved={() => qc.invalidateQueries({ queryKey: ["user-events"] })} />
      <RecurringTaskDialog open={!!recurEdit} onOpenChange={(v) => { if (!v) setRecurEdit(null); }} userId={userId}
        task={recurEdit} onSaved={() => { qc.invalidateQueries({ queryKey: ["recurring-tasks"] }); qc.invalidateQueries({ queryKey: ["recurring-task-completions"] }); }} />
      <NewTodoDialog open={todoOpen} onOpenChange={setTodoOpen} userId={userId} templateId={templateId} defaultDate={todoDate}
        onSaved={() => {
          qc.invalidateQueries({ queryKey: ["todo-due-dates"] });
          qc.invalidateQueries({ queryKey: ["dev-entries"] });
          qc.invalidateQueries({ queryKey: ["devo-content-dates"] });
        }} />
      <PlanDayDialog open={planOpen} onOpenChange={setPlanOpen} userId={userId} templateId={templateId} defaultDate={planDate}
        onSaved={() => {
          qc.invalidateQueries({ queryKey: ["todo-due-dates"] });
          qc.invalidateQueries({ queryKey: ["dev-entries"] });
          qc.invalidateQueries({ queryKey: ["devo-content-dates"] });
          qc.invalidateQueries({ queryKey: ["topical-dates"] });
        }} />
    </div>
  );
}

function ReadTagChips({
  books,
  topicIds,
  suggestion,
  onConfirmSuggestion,
  onRemoveBook,
  onRemoveTopic,
}: {
  books: string[];
  topicIds: string[];
  suggestion?: string | null;
  onConfirmSuggestion: () => void;
  onRemoveBook: (abbr: string) => void;
  onRemoveTopic: (id: string) => void;
}) {
  const booksQ = useBibleBooks();
  const topicsQ = useAllTopics();
  const bookName = (abbr: string) =>
    (booksQ.data ?? []).find((b) => b.abbreviation === abbr)?.full_name ?? abbr;
  const topicName = (id: string) => {
    const t = (topicsQ.data ?? []).find((x) => x.id === id);
    return t ? t.display_name ?? t.name : null;
  };
  const hasAny = books.length > 0 || topicIds.length > 0 || !!suggestion;
  if (!hasAny) return null;
  return (
    <div className="de-readchips">
      {books.map((abbr) => (
        <span key={abbr} className="de-readchip">
          {bookName(abbr)}
          <button type="button" aria-label={`Remove ${bookName(abbr)}`} onClick={() => onRemoveBook(abbr)}>
            ×
          </button>
        </span>
      ))}
      {topicIds.map((id) => {
        const name = topicName(id);
        if (!name) return null;
        return (
          <span key={id} className="de-readchip topic">
            {name}
            <button type="button" aria-label={`Remove ${name}`} onClick={() => onRemoveTopic(id)}>
              ×
            </button>
          </span>
        );
      })}
      {suggestion && (
        <button type="button" className="de-readchip suggest" onClick={onConfirmSuggestion}>
          Add {bookName(suggestion)}?
        </button>
      )}
    </div>
  );
}

/* ---------- Shared section editor: identical content and interactions inline or focused ---------- */
function SectionRichEditor({
  entryKey,
  userId,
  value,
  className,
  placeholder,
  onChange,
  emptyAffordance,
  forceOpen = false,
}: {
  entryKey: string;
  userId: string;
  value: string;
  className?: string;
  placeholder?: string;
  onChange: (html: string) => void;
  /** Dashed "start here" row shown in place of an empty editor. */
  emptyAffordance?: string;
  /** Keep the editor open even while empty (focus mode). */
  forceOpen?: boolean;
}) {
  // Mount once per study: older entries may be plain text, so wrap them into
  // paragraphs so the rich editor keeps the original spacing.
  const initial = useMemo(() => {
    const raw = (value ?? "").replace(/\r\n/g, "\n");
    if (!raw.trim()) return "";
    const hasBlocks = /<\s*(p|div|br|ul|ol|li|h[1-6]|blockquote|pre|table)\b/i.test(raw);
    if (hasBlocks) return raw;
    const escape = (t: string) =>
      /<[a-z][\s\S]*>/i.test(raw) ? t : t.replace(/&/g, "&amp;").replace(/</g, "&lt;");
    return raw
      .split(/\n{2,}/)
      .map((para) => `<p>${escape(para).replace(/\n/g, "<br/>")}</p>`)
      .join("");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entryKey]);

  // An empty section stays out of the way until it is asked for, so the box
  // reads as one quiet line instead of a toolbar over a blank page.
  const editorHandle = useRef<Editor | null>(null);
  const [opened, setOpened] = useState(false);
  const hasContent = stripHtml(value ?? "").trim().length > 0;
  const collapsed = !!emptyAffordance && !hasContent && !opened && !forceOpen;

  useEffect(() => {
    if (!opened || collapsed) return;
    const t = window.setTimeout(() => editorHandle.current?.commands.focus(), 0);
    return () => window.clearTimeout(t);
  }, [opened, collapsed]);

  return (
    <div className={`${className ?? ""} de-section-doc ws-doc${collapsed ? " is-collapsed" : ""}`}>
      <style>{`
        .de-section-doc.is-focus{min-height:min(60vh,560px);}
        .de-section-doc.is-focus .ProseMirror{min-height:min(56vh,520px);outline:none;}
        .de-section-doc.is-inline{min-width:0;}
        .de-section-doc.is-inline .ws-toolbar{position:relative;top:auto;z-index:20;margin-bottom:8px;}
        .de-section-doc.is-inline .ws-editor-content{min-height:120px;max-height:42vh;overflow-y:auto;padding-top:8px;}
        @media (min-width:1200px){.de-section-doc.is-inline .ws-editor-content{max-height:56vh;}}
        .de-section-doc.is-collapsed .ws-editor{display:none;}
        .de-add-row{display:flex;align-items:center;gap:10px;width:100%;text-align:left;background:transparent;border:none;padding:6px 2px;cursor:pointer;font-family:var(--font-body);font-size:14px;line-height:1.45;color:var(--muted-foreground);}
        .de-add-row:hover{color:var(--muted-foreground);}
      `}</style>
      <WorkspaceEditor
        key={entryKey}
        userId={userId}
        initialJSON={initial as unknown as any}
        ignoreExternalUpdates
        placeholder={placeholder}
        hideToolbarUntilFocused
        onEditorReady={(e) => { editorHandle.current = e; }}
        onBlur={() => setOpened(false)}
        onChange={(_json, _text, html) => onChange(html)}
      />
      {collapsed && (
        <button type="button" className="de-add-row" onClick={() => setOpened(true)}>
          {emptyAffordance}
        </button>
      )}
    </div>
  );
}
