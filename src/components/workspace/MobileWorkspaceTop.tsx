import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useServerFn } from "@tanstack/react-start";
import { buildCarousel, editedAgo, type EditedItem, type TodayStart } from "@/lib/edited-today";
import { getActivePlanForDate } from "@/lib/plans.functions";
import { greetingFor } from "@/lib/greeting";
import { AccountThemePicker } from "@/components/AccountThemePicker";

/** Top of the Workspace page: day header, today's events and "Edited today". One markup, two layouts (phone stack / desktop date hero with still cards). */

const CSS = `
.mw-top{display:block;margin:0 0 18px;}
.mw-d{display:none;}
.mw-edslot:empty,.mw-evslot:empty{display:none;}
@media (max-width:1023px){
  .mw-top{padding-top:calc(6px + env(safe-area-inset-top,0px));}
}
.mw-eyerow{display:flex;align-items:center;gap:12px;min-height:44px;position:relative;}
.mw-greet{flex:1;min-width:0;}
.mw-gdate{display:block;font-size:12.5px;line-height:1.4;color:var(--muted-foreground);}
.mw-greet .mw-heading{margin:2px 0 0;font-size:22px;line-height:1.25;cursor:default;}
.mw-mtitle:focus-visible{outline:2px solid var(--ring);outline-offset:2px;}
.mw-mrest{display:block;margin-top:4px;font-family:var(--font-body);font-size:14px;font-weight:400;line-height:1.45;opacity:.84;}
.mw-mtitle{display:block;max-width:100%;margin:6px 0 0;padding:0;border:none;background:none;text-align:left;font-family:var(--font-heading);font-size:16px;font-weight:600;line-height:1.35;color:var(--muted-foreground);cursor:pointer;white-space:normal;overflow-wrap:anywhere;}
/* Phones: the caption and its editor sit under the date, not under the avatar (44px + 12px gap). */
@media (max-width:1023px){
  .mw-head.has-avatar > .mw-m,.mw-head.has-avatar > .mw-edit{margin-left:56px;}
  .mw-head > .mw-edit{margin-top:6px;}
  .mw-edit .de-title-input{margin:0 0 8px;font-size:16px;font-weight:600;line-height:1.35;}
}
.mw-eyebrow{font-family:var(--font-heading);font-size:11px;font-weight:700;letter-spacing:0.12em;text-transform:uppercase;color:var(--muted-foreground);}
.mw-avatar{width:44px;height:44px;border-radius:50%;border:none;background:var(--accent);color:var(--accent-foreground);font-family:var(--font-heading);font-weight:800;font-size:16px;display:inline-flex;align-items:center;justify-content:center;overflow:hidden;padding:0;cursor:pointer;flex-shrink:0;}
.mw-avatar img{width:100%;height:100%;object-fit:cover;}
.mw-avatar:focus-visible,.mw-add:focus-visible,.mw-heading:focus-visible,.mw-resume:focus-visible{outline:2px solid var(--ring);outline-offset:2px;}
.mw-menu{position:absolute;top:calc(100% + 6px);left:0;z-index:60;min-width:200px;padding:6px;background:var(--card);border:1px solid var(--border);border-radius:16px;box-shadow:0 14px 36px rgba(0,0,0,.18);}
.mw-menu a,.mw-menu button{display:flex;align-items:center;width:100%;min-height:44px;padding:0 12px;border:none;border-radius:11px;background:transparent;color:var(--foreground);font-family:inherit;font-size:14px;font-weight:600;text-align:left;text-decoration:none;cursor:pointer;}
.mw-menu a:hover,.mw-menu button:hover{background:var(--muted);}
.mw-heading{display:block;width:100%;margin:6px 0 0;padding:0;border:none;background:none;text-align:left;font-family:var(--font-heading);font-size:28px;font-weight:800;line-height:1.15;letter-spacing:-.02em;color:var(--foreground);cursor:pointer;overflow-wrap:anywhere;}
.mw-sub{margin:6px 0 0;font-size:14.5px;line-height:1.45;color:var(--muted-foreground);overflow-wrap:anywhere;}
.mw-add{margin:4px 0 0;padding:6px 0;min-height:32px;border:none;background:none;font-family:inherit;font-size:13.5px;font-weight:600;color:var(--muted-foreground);cursor:pointer;}
.mw-edit{margin-top:8px;}
.mw-edit .de-subtitle-input{margin-bottom:8px;}
.mw-done{border:1px solid var(--border);background:var(--card);color:var(--foreground);border-radius:999px;min-height:36px;padding:0 16px;font-family:inherit;font-size:12.5px;font-weight:700;cursor:pointer;}

.mw-card{background:var(--card);border:1px solid var(--border);border-radius:14px;}
.mw-events{margin-top:18px;padding:6px 16px;}
.mw-ev{display:grid;grid-template-columns:64px 2px minmax(0,1fr);gap:12px;align-items:stretch;width:100%;padding:11px 0;border:none;background:none;font-family:inherit;text-align:left;color:var(--foreground);cursor:pointer;}
.mw-ev + .mw-ev{border-top:1px solid var(--border);}
.mw-ev-time{font-size:13px;font-weight:800;line-height:1.35;font-variant-numeric:tabular-nums;}
.mw-ev-line{border-radius:2px;background:var(--accent);}
.mw-ev:nth-child(even) .mw-ev-line{background:var(--primary);}
html[data-mode="night"] .mw-ev:nth-child(even) .mw-ev-line{background:var(--muted-foreground);}
.mw-ev-title{display:block;font-size:14.5px;font-weight:700;line-height:1.35;overflow-wrap:anywhere;}
.mw-ev-loc{display:block;margin-top:2px;font-size:12.5px;color:var(--muted-foreground);line-height:1.4;overflow-wrap:anywhere;}

.mw-edited{margin-top:20px;}
.mw-edited-head{display:flex;align-items:center;justify-content:space-between;margin-bottom:10px;}
.mw-count{font-size:12px;font-weight:700;color:var(--muted-foreground);font-variant-numeric:tabular-nums;}
.mw-row{display:flex;gap:12px;overflow-x:auto;scroll-snap-type:x mandatory;scrollbar-width:none;margin:0 -16px;padding:0 16px;scroll-padding:0 16px;-webkit-overflow-scrolling:touch;}
.mw-row::-webkit-scrollbar{display:none;}
.mw-ecard{flex:0 0 86%;scroll-snap-align:start;display:flex;flex-direction:column;min-height:168px;padding:16px;border-radius:16px;border:1px solid var(--border);background:var(--card);color:var(--foreground);min-width:0;}
.mw-row.single .mw-ecard{flex-basis:100%;}
.mw-ecard.hero{background:var(--primary);color:var(--primary-foreground);border-color:var(--primary);}
.mw-etype{font-family:var(--font-heading);font-size:10.5px;font-weight:700;letter-spacing:0.12em;text-transform:uppercase;color:var(--muted-foreground);}
.mw-ecard.hero .mw-etype{color:var(--primary-foreground);opacity:.8;}
.mw-ecard.soft{background:var(--soft-hero);color:var(--soft-hero-foreground);border-color:transparent;}
.mw-ecard.soft .mw-etype,.mw-ecard.soft .mw-eago{color:var(--soft-hero-muted);}
.mw-ecard.plain .mw-resume{background:transparent;color:var(--foreground);border:1.5px solid var(--foreground);}
.mw-etitle{font-family:var(--font-heading);margin:8px 0 4px;font-size:18px;font-weight:800;line-height:1.25;letter-spacing:-.01em;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;overflow-wrap:anywhere;}
.mw-eago{font-size:12.5px;color:var(--muted-foreground);margin-bottom:16px;}
.mw-ecard.hero .mw-eago{color:var(--primary-foreground);opacity:.8;}
.mw-resume{margin-top:auto;align-self:flex-start;min-height:44px;padding:0 18px;border-radius:999px;border:none;background:var(--accent);color:var(--accent-foreground);font-family:inherit;font-size:13.5px;font-weight:800;cursor:pointer;}
.mw-dots{display:flex;justify-content:center;gap:6px;margin-top:12px;}
.mw-dots i{width:6px;height:6px;border-radius:99px;background:var(--border);display:block;transition:width .2s ease, background .2s ease;}
.mw-dots i.on{width:18px;background:var(--foreground);}
/* Desktop: date hero on the left, "Edited today" as three still cards on the right, events below. */
@media (min-width:1024px){
  .mw-top{margin:0 0 22px;display:grid;grid-template-columns:minmax(0,1fr);row-gap:0;}
  .mw-m,a.mw-m,.mw-top .mw-avatar,.mw-top .mw-menu,.mw-dots{display:none;}
  .mw-d{display:block;}
  span.mw-d{display:inline;}
  .mw-eyerow{min-height:0;}
  .mw-date{font-family:var(--font-heading);margin:6px 0 0;font-size:32px;font-weight:800;line-height:1.15;letter-spacing:-.02em;color:var(--foreground);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
  .mw-dtitle{display:block;max-width:100%;margin:6px 0 0;padding:0;border:none;background:none;text-align:left;font-family:var(--font-heading);font-size:17px;font-weight:600;line-height:1.35;color:var(--muted-foreground);cursor:pointer;overflow-wrap:anywhere;max-width:560px;}
  .mw-dtitle.add{font-family:var(--font-body);font-size:15px;font-weight:500;color:var(--muted-foreground);opacity:.75;}
  .mw-dtitle.add:hover{color:var(--foreground);}
  .mw-dtitle:focus-visible{outline:2px solid var(--ring);outline-offset:2px;}
  .mw-top .mw-sub{margin:4px 0 0;max-width:560px;font-family:var(--font-body);font-size:14.5px;font-weight:400;line-height:1.45;opacity:.84;}
  .mw-edit{max-width:560px;margin-top:6px;}
  .mw-edit .de-title-input{margin:0 0 8px;font-size:17px;font-weight:600;line-height:1.35;}
  .mw-evslot{margin-top:16px;}
  .mw-evslot .mw-events{margin-top:0;max-width:560px;}
  .mw-edslot{margin-top:18px;width:max-content;max-width:min(616px,100%);min-width:0;}
  .mw-edited{margin-top:0;}
  .mw-row{display:grid;grid-auto-flow:column;grid-auto-columns:minmax(0,200px);justify-content:start;gap:8px;overflow:visible;margin:0;padding:0;scroll-snap-type:none;}
  .mw-ecard{min-height:0;padding:11px 10px 10px;border-radius:14px;}
  .mw-etype{font-size:9.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
  .mw-etitle{display:block;margin:6px 0 2px;font-size:13.5px;font-weight:700;white-space:nowrap;text-overflow:ellipsis;}
  .mw-eago{font-size:11px;margin-bottom:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
  .mw-resume{align-self:stretch;min-height:32px;padding:0 6px;font-size:11px;font-weight:700;white-space:nowrap;}
}
@media (min-width:1160px){
  .mw-top{grid-template-columns:minmax(0,1fr) auto;column-gap:28px;align-items:start;}
  .mw-head{grid-column:1;grid-row:1;}
  .mw-edslot{grid-column:2;grid-row:1 / span 2;justify-self:end;margin-left:auto;margin-top:0;}
  .mw-evslot{grid-column:1;grid-row:2;}
}
`;

const isoToDate = (iso: string) => new Date(`${iso}T00:00:00`);
const isoOf = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

function dayEyebrow(dateISO: string, hasTitle: boolean): string {
  const today = new Date();
  const d = isoToDate(dateISO);
  const short = d.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });
  const diff = Math.round((d.getTime() - isoToDate(isoOf(today)).getTime()) / 86400000);
  const rel = diff === 0 ? "Today" : diff === -1 ? "Yesterday" : diff === 1 ? "Tomorrow" : diff < 0 ? "Earlier" : "Upcoming";
  return hasTitle ? `${rel} · ${short}` : rel;
}
/** Desktop eyebrow: the date is always the heading, so only the relation to today. */
function dayRelation(dateISO: string): string { return dayEyebrow(dateISO, false); }

function initials(name?: string | null, email?: string | null) {
  const src = (name && name.trim()) || (email && email.split("@")[0]) || "";
  return src.split(/\s+/).slice(0, 2).map((s) => s[0]?.toUpperCase() ?? "").join("");
}

export function MobileWorkspaceTop({
  userId, dateISO, title, subtitle, onTitleChange, onSubtitleChange, studioHref, events, edited,
}: {
  userId: string | null;
  dateISO: string;
  title: string;
  subtitle: string;
  onTitleChange: (v: string) => void;
  onSubtitleChange: (v: string) => void;
  studioHref?: string | null;
  /** Today's events card. */
  events?: ReactNode;
  /** The Edited today row (below the events on phones, beside the date on desktop). */
  edited?: ReactNode;
}) {
  const [editing, setEditing] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const titleRef = useRef<HTMLInputElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const hasTitle = title.trim().length > 0;

  useEffect(() => { if (editing) titleRef.current?.focus(); }, [editing]);
  useEffect(() => { setEditing(false); }, [dateISO]);
  useEffect(() => {
    if (!menuOpen) return;
    const onDown = (e: MouseEvent) => { if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false); };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [menuOpen]);

  const profileQ = useQuery({
    queryKey: ["profile-avatar", userId],
    enabled: !!userId,
    staleTime: 5 * 60_000,
    queryFn: async () => {
      const [{ data: p }, { data: u }] = await Promise.all([
        supabase.from("profiles").select("name, avatar_url").eq("id", userId!).maybeSingle(),
        supabase.auth.getUser(),
      ]);
      return { name: p?.name ?? null, avatar: p?.avatar_url ?? null, email: u.user?.email ?? null };
    },
  });


  const isToday = dateISO === isoOf(new Date());
  const heroDate = isoToDate(dateISO).toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" });

  return (
    <div className="mw-top">
      <style dangerouslySetInnerHTML={{ __html: CSS }} />
      <div className={`mw-head${userId ? " has-avatar" : ""}`}>
      <div className="mw-eyerow" ref={menuRef}>
        {userId && (
          <button type="button" className="mw-avatar" aria-label="Account menu" aria-expanded={menuOpen} onClick={() => setMenuOpen((o) => !o)}>
            {profileQ.data?.avatar ? <img src={profileQ.data.avatar} alt="" /> : initials(profileQ.data?.name, profileQ.data?.email).slice(0, 1) || (
              <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4 3.5-6 8-6s8 2 8 6" /></svg>
            )}
          </button>
        )}
        <div className="mw-greet mw-m">
          <span className="mw-gdate">{isToday ? greetingFor(new Date().getHours()) : dayRelation(dateISO)}</span>
          <h1 className="mw-heading">{heroDate}</h1>
        </div>
        <span className="mw-eyebrow mw-d">{dayRelation(dateISO)}</span>
        {menuOpen && (
          <div className="mw-menu" role="menu">
            {userId && <AccountThemePicker userId={userId} />}
            <Link to="/profile" role="menuitem">Profile</Link>
            <Link to="/notifications" role="menuitem">Notifications</Link>
            {studioHref && <a href={studioHref} target="_blank" rel="noopener" role="menuitem">Open Studio</a>}
            <button type="button" role="menuitem" onClick={() => { setMenuOpen(false); void supabase.auth.signOut(); }}>Sign out</button>
          </div>
        )}
      </div>

      <h1 className="mw-date mw-d">{heroDate}</h1>
      {editing ? (
        <div className="mw-edit">
          <input
            ref={titleRef}
            className="de-title-input"
            aria-label="Entry title"
            placeholder="Name today's entry..."
            value={title}
            onChange={(e) => onTitleChange(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") setEditing(false); }}
          />
          <input
            className="de-subtitle-input"
            aria-label="Entry subtitle"
            placeholder="A line about why this entry matters..."
            value={subtitle}
            onChange={(e) => onSubtitleChange(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") setEditing(false); }}
          />
          <button type="button" className="mw-done" onClick={() => setEditing(false)}>Done</button>
        </div>
      ) : (
        <>
          <div className="mw-m">
            {hasTitle ? (
              <>
                <button type="button" className="mw-mtitle" onClick={() => setEditing(true)} aria-label={`${title} — edit title`} title={title}>
                  {title}{subtitle.trim() && <span className="mw-mrest">{subtitle.trim()}</span>}
                </button>
              </>
            ) : (
              <button type="button" className="mw-add" onClick={() => setEditing(true)}>+ Add a title</button>
            )}
          </div>
          <div className="mw-d">
            {hasTitle ? (
              <>
                <button type="button" className="mw-dtitle" onClick={() => setEditing(true)} aria-label={`${title} — edit title`}>{title}</button>
                {subtitle.trim() && <p className="mw-sub">{subtitle}</p>}
              </>
            ) : (
              <button type="button" className="mw-dtitle add" onClick={() => setEditing(true)}>+ Add a title</button>
            )}
          </div>
        </>
      )}
      </div>

      <div className="mw-evslot">{events}</div>
      <div className="mw-edslot">{edited}</div>
    </div>
  );
}

const KIND_LABEL: Record<EditedItem["kind"], string> = { study: "Study", note: "Note", devotional: "Devotional" };

/** At most three things edited today, newest edit first. Renders nothing when there are none. */
export function EditedTodayRow({
  userId, workspaceTemplateId, onResume, onBegin,
}: {
  userId: string;
  /** The daily Workspace template — its own entry is the page itself, not a devotional card. */
  workspaceTemplateId: string;
  onResume: (item: EditedItem) => void;
  /** Open today's unstarted devotional or study plan day. */
  onBegin: (today: TodayStart) => void;
}) {
  const fetchPlan = useServerFn(getActivePlanForDate);
  // Same query the Workspace box uses, so a card appears the moment something is saved.
  const itemsQ = useQuery({
    queryKey: ["workspace-items", userId],
    refetchOnMount: "always",
    queryFn: async () => {
      const { data, error } = await supabase.from("workspace_items" as any).select("*").eq("user_id", userId).order("updated_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as any[];
    },
  });
  const dayKey = isoOf(new Date());
  const devoQ = useQuery({
    queryKey: ["edited-today-devotionals", userId, workspaceTemplateId, dayKey],
    refetchOnMount: "always",
    queryFn: async () => {
      const start = isoToDate(dayKey).toISOString();
      const { data: entries } = await supabase.from("devotional_entries")
        .select("template_id, updated_at").eq("user_id", userId).gte("updated_at", start)
        .neq("template_id", workspaceTemplateId).order("updated_at", { ascending: false }).limit(10);
      const ids = Array.from(new Set((entries ?? []).map((e) => e.template_id).filter(Boolean))) as string[];
      if (ids.length === 0) return [] as EditedItem[];
      const { data: tpls } = await supabase.from("devotional_templates").select("id, title, is_default").in("id", ids);
      const byId = new Map((tpls ?? []).map((t) => [t.id, t] as const));
      const seen = new Set<string>();
      const out: EditedItem[] = [];
      for (const e of entries ?? []) {
        const t = e.template_id ? byId.get(e.template_id) : undefined;
        if (!t || t.is_default || seen.has(t.id)) continue;
        seen.add(t.id);
        out.push({ key: `devotional-${t.id}`, id: t.id, kind: "devotional", title: t.title || "Devotional", updatedAt: e.updated_at as string });
      }
      return out;
    },
  });

  // A devotional or study plan day scheduled for today that hasn't been started yet.
  const todayQ = useQuery({
    queryKey: ["today-start", userId, dayKey],
    refetchOnMount: "always",
    queryFn: async (): Promise<TodayStart | null> => {
      try {
        const plan = await fetchPlan({ data: { date: dayKey } });
        if (plan && plan.day_state === "not_started") {
          return { key: `plan-${plan.assignment.id}`, kind: "study", id: plan.assignment.id, title: plan.plan.name, day: plan.day_number, total: plan.plan.length_days };
        }
      } catch { /* fall through to started devotionals */ }
      const { data: saved } = await supabase.from("saved_items")
        .select("saved_at, finished_at, devotional_templates(id, title, duration_days, is_default)")
        .eq("user_id", userId).not("devotional_template_id", "is", null).order("saved_at", { ascending: false });
      for (const r of (saved ?? []) as any[]) {
        const t = r.devotional_templates;
        if (!t || t.is_default || !t.duration_days || r.finished_at) continue;
        const { data: entries } = await supabase.from("devotional_entries")
          .select("entry_date").eq("user_id", userId).eq("template_id", t.id).order("entry_date", { ascending: true });
        const dates = (entries ?? []).map((e) => String(e.entry_date));
        if (dates.includes(dayKey)) continue; // already started today
        const start = [String(r.saved_at).slice(0, 10), ...dates].sort()[0] ?? dayKey;
        const day = Math.round((isoToDate(dayKey).getTime() - isoToDate(start).getTime()) / 86400000) + 1;
        if (day >= 1 && day <= t.duration_days) {
          return { key: `devotional-${t.id}`, kind: "devotional", id: t.id, title: t.title || "Devotional", day, total: t.duration_days };
        }
      }
      return null;
    },
  });

  const [now, setNow] = useState(() => new Date());
  useEffect(() => { const id = setInterval(() => setNow(new Date()), 60_000); return () => clearInterval(id); }, []);

  const cards = useMemo(() => {
    const docs: EditedItem[] = (itemsQ.data ?? []).map((i) => {
      const firstLine = String(i.body_text ?? "").split("\n").map((l: string) => l.trim()).find((l: string) => l.length > 0) ?? "";
      const kind = i.kind === "study" ? "study" : "note";
      return { key: `${kind}-${i.id}`, id: i.id as string, kind, title: String(i.title ?? "").trim() || firstLine.slice(0, 60) || (kind === "study" ? "Untitled study" : "Untitled note"), updatedAt: i.updated_at as string };
    });
    return buildCarousel(todayQ.data ?? null, [...docs, ...(devoQ.data ?? [])], now);
  }, [itemsQ.data, devoQ.data, todayQ.data, now]);

  const rowRef = useRef<HTMLDivElement | null>(null);
  const [index, setIndex] = useState(0);
  useEffect(() => { if (index > cards.length - 1) setIndex(Math.max(0, cards.length - 1)); }, [cards.length, index]);
  const onScroll = () => {
    const row = rowRef.current;
    if (!row) return;
    const kids = Array.from(row.children) as HTMLElement[];
    const left = row.scrollLeft + row.clientWidth / 2;
    let best = 0;
    kids.forEach((k, i) => { if (k.offsetLeft - row.offsetLeft <= left) best = i; });
    setIndex(best);
  };

  if (cards.length === 0) return null;
  return (
    <section className="mw-edited" aria-label="Edited today">
      <div className="mw-edited-head">
        <span className="mw-eyebrow">{cards.some((c) => c.style !== "today") ? "Edited today" : "Today"}</span>
        <span className="mw-count mw-m" aria-label={`Card ${index + 1} of ${cards.length}`}>{index + 1} / {cards.length}</span>
        <span className="mw-count mw-d" aria-label={`${cards.length} edited today`}>{cards.length}</span>
      </div>
      <div className={`mw-row${cards.length === 1 ? " single" : ""}`} ref={rowRef} onScroll={onScroll}>
        {cards.map((c) => c.style === "today" ? (
          <article key={c.today.key} className="mw-ecard hero">
            <span className="mw-etype">{c.today.kind === "study" ? "Today's study" : "Today's devotional"}</span>
            <h2 className="mw-etitle" title={c.today.title}>{c.today.title}</h2>
            <span className="mw-eago">Day {c.today.day} of {c.today.total}</span>
            <button type="button" className="mw-resume" onClick={() => onBegin(c.today)} aria-label={`Begin: ${c.today.title}`}>Begin</button>
          </article>
        ) : (
          <article key={c.item.key} className={`mw-ecard ${c.style}`}>
            <span className="mw-etype">{KIND_LABEL[c.item.kind]}</span>
            <h2 className="mw-etitle" title={c.item.title}>{c.item.title}</h2>
            <span className="mw-eago">{editedAgo(c.item.updatedAt, now)}</span>
            <button type="button" className="mw-resume" onClick={() => onResume(c.item)} aria-label={`Resume in focus: ${c.item.title}`}>Resume in focus</button>
          </article>
        ))}
      </div>
      <div className="mw-dots" aria-hidden="true">
        {cards.map((c, i) => <i key={i} className={i === index ? "on" : ""} />)}
      </div>
    </section>
  );
}
