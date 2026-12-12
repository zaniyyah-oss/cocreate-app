import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient, useMutation } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { trackEvent } from "@/lib/track";
import { RichTextField } from "@/components/RichTextField";

type Template = Database["public"]["Tables"]["devotional_templates"]["Row"];
type Topic = Database["public"]["Tables"]["topics"]["Row"];

export const Route = createFileRoute("/devotionals/focus/$id")({
  component: FocusPage,
  head: () => ({
    meta: [
      { title: "Focus — CoCreate" },
      { name: "description", content: "Full guidance for this topical devotional today." },
    ],
  }),
});

const TOPIC_COLORS: Record<string, string> = {
  amber: "#F5B301", teal: "#0F4A42", lime: "#DCE07A", "light-green": "#C7E39B",
  coral: "#FF340C", navy: "#181A4D", cream: "#FBF8ED", brown: "#441B07",
};
const topicColor = (k?: string | null) => (k && TOPIC_COLORS[k]) || "#0F4A42";
const CSS = `
.fp-root *{box-sizing:border-box;}
.fp-root{min-height:100vh;background:var(--background);font-family:var(--font-body);color:var(--foreground);-webkit-font-smoothing:antialiased;}
.fp-shell{max-width:720px;margin:0 auto;padding:calc(14px + env(safe-area-inset-top,0px)) 20px 72px;}
.fp-home{display:inline-flex;align-items:center;gap:8px;min-height:40px;padding:0 16px;border-radius:999px;border:1px solid var(--border);background:var(--card);color:var(--foreground);font-size:13.5px;font-weight:700;text-decoration:none;}
.fp-home:hover{background:var(--muted);}
.fp-home:focus-visible,.fp-chip:focus-visible,.fp-daybtn:focus-visible{outline:2px solid var(--ring);outline-offset:2px;}
.fp-eyebrow{font-family:var(--font-heading);display:flex;align-items:center;gap:8px;margin:28px 0 10px;font-size:11px;font-weight:700;letter-spacing:0.12em;text-transform:uppercase;color:var(--muted-foreground);}
.fp-eyebrow .dot{width:8px;height:8px;border-radius:99px;flex-shrink:0;}
.fp-title{font-family:var(--font-heading);font-size:32px;font-weight:800;color:var(--foreground);letter-spacing:-0.02em;line-height:1.15;margin:0;}
.fp-stroke{display:block;width:120px;height:10px;margin:10px 0 0;color:var(--underline);}
.fp-sub{font-size:16px;color:var(--muted-foreground);margin:16px 0 0;line-height:1.6;}
.fp-section{margin-top:40px;}
.fp-label{font-family:var(--font-heading);font-size:11px;font-weight:700;letter-spacing:0.12em;text-transform:uppercase;color:var(--muted-foreground);margin:0 0 12px;}
.fp-sublabel{font-family:var(--font-heading);font-size:11px;font-weight:700;letter-spacing:0.12em;text-transform:uppercase;color:var(--muted-foreground);margin:22px 0 8px;}
.fp-scr-ref{font-size:22px;font-weight:800;line-height:1.4;margin:0 0 14px;color:var(--foreground);}
.fp-scr-ref span{background:linear-gradient(var(--highlight),var(--highlight)) no-repeat 0 88%/100% 46%;padding:0 3px;margin:0 -3px;-webkit-box-decoration-break:clone;box-decoration-break:clone;}
.fp-body{font-size:18px;color:var(--foreground);line-height:1.7;margin:0;white-space:pre-wrap;overflow-wrap:anywhere;}
.fp-list{margin:0;padding-left:20px;}
.fp-list li{font-size:16.5px;color:var(--foreground);line-height:1.65;margin-bottom:8px;overflow-wrap:anywhere;}
.fp-response{margin-top:20px;background:var(--card);border-radius:12px;border:1px solid var(--border);border-left:3px solid var(--note-line);padding:16px 18px 10px;}
.fp-response.prompt{border-left-color:var(--prompt-line);}
.fp-response-label{font-family:var(--font-heading);font-size:11px;font-weight:700;letter-spacing:0.12em;text-transform:uppercase;color:var(--muted-foreground);margin:0;}
.fp-textarea{width:100%;border:none;background:transparent;font-family:var(--font-body);font-size:16px;color:var(--foreground);line-height:1.6;min-height:96px;resize:vertical;outline:none;padding:8px 0;margin-top:4px;}
.fp-textarea::placeholder{color:var(--muted-foreground);opacity:1;}
.fp-status{font-size:11.5px;color:var(--muted-foreground);font-weight:600;text-align:right;min-height:16px;}
.fp-status.on{color:var(--teal-ink);}
.fp-others{margin-top:44px;display:flex;flex-wrap:wrap;gap:8px;align-items:center;}
.fp-others .fp-label{margin:0 4px 0 0;}
.fp-chip{border:1px solid var(--border);background:var(--card);color:var(--foreground);font-family:var(--font-body);font-weight:600;font-size:12.5px;min-height:36px;padding:0 14px;border-radius:999px;cursor:pointer;text-decoration:none;display:inline-flex;align-items:center;gap:7px;}
.fp-chip:hover{background:var(--muted);}
.fp-chip .dot{width:8px;height:8px;border-radius:99px;}
.fp-daynav{margin-top:44px;padding-top:18px;border-top:1px solid var(--border);display:grid;grid-template-columns:1fr auto 1fr;align-items:center;gap:12px;}
.fp-daybtn{min-height:44px;padding:0 6px;border:none;background:none;font-family:inherit;font-size:14px;font-weight:700;color:var(--foreground);cursor:pointer;display:inline-flex;align-items:center;gap:8px;}
.fp-daybtn.next{justify-self:end;}
.fp-daybtn:disabled{visibility:hidden;}
.fp-daydots{display:flex;gap:6px;align-items:center;}
.fp-daydots i{width:6px;height:6px;border-radius:99px;background:var(--border);display:block;}
.fp-daydots i.on{width:18px;background:var(--foreground);}
@media (max-width:520px){.fp-title{font-family:var(--font-heading);font-size:28px;}.fp-body{font-size:17px;}}
`;

const isoLocal = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

function FocusPage() {
  const { id } = Route.useParams();
  const [userId, setUserId] = useState<string | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => { setUserId(data.session?.user.id ?? null); setReady(true); });
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setUserId(s?.user.id ?? null));
    return () => sub.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    document.body.style.background = "var(--background)";
    return () => { document.body.style.background = ""; };
  }, []);

  const templateQ = useQuery({
    queryKey: ["focus-template", id],
    queryFn: async () => {
      const { data, error } = await supabase.from("devotional_templates").select("*").eq("id", id).maybeSingle();
      if (error) throw error;
      return data as Template | null;
    },
  });

  const topicQ = useQuery({
    queryKey: ["focus-topic", templateQ.data?.topic_id],
    enabled: !!templateQ.data?.topic_id,
    queryFn: async () => {
      const { data, error } = await supabase.from("topics").select("*").eq("id", templateQ.data!.topic_id!).maybeSingle();
      if (error) throw error;
      return data as Topic | null;
    },
  });

  // Pacing: earliest of saved_at + first entry_date for this user+template.
  const pacingQ = useQuery({
    queryKey: ["focus-pacing", id, userId],
    enabled: ready && !!userId,
    queryFn: async () => {
      const [{ data: saved }, { data: entries }] = await Promise.all([
        supabase.from("saved_items").select("saved_at").eq("user_id", userId!).eq("devotional_template_id", id).order("saved_at", { ascending: true }).limit(1),
        supabase.from("devotional_entries").select("entry_date").eq("user_id", userId!).eq("template_id", id).order("entry_date", { ascending: true }).limit(1),
      ]);
      const dates: Date[] = [];
      if (saved && saved[0]?.saved_at) dates.push(new Date(saved[0].saved_at as string));
      if (entries && entries[0]?.entry_date) dates.push(new Date((entries[0].entry_date as string) + "T00:00:00"));
      if (dates.length === 0) return { day: 1, startISO: null as string | null };
      const start = new Date(Math.min(...dates.map(d => d.getTime())));
      const today = new Date();
      const ms = today.setHours(0,0,0,0) - start.setHours(0,0,0,0);
      const day = Math.max(1, Math.floor(ms / 86400000) + 1);
      return { day, startISO: isoLocal(start) as string | null };
    },
  });

  // Sibling active topical devotionals for the chip row.
  const siblingsQ = useQuery({
    queryKey: ["focus-siblings", userId],
    enabled: ready && !!userId,
    queryFn: async () => {
      const [{ data: saved }, { data: entryTpls }] = await Promise.all([
        supabase.from("saved_items").select("devotional_template_id").eq("user_id", userId!).not("devotional_template_id", "is", null),
        supabase.from("devotional_entries").select("template_id").eq("user_id", userId!).not("template_id", "is", null),
      ]);
      const ids = Array.from(new Set([
        ...(saved ?? []).map(r => r.devotional_template_id).filter(Boolean) as string[],
        ...(entryTpls ?? []).map(r => r.template_id).filter(Boolean) as string[],
      ]));
      if (ids.length === 0) return [] as Array<Template & { topic: Topic | null }>;
      const { data: tpls } = await supabase.from("devotional_templates").select("*").in("id", ids).eq("status", "published");
      const nonDefault = (tpls ?? []).filter(x => !x.is_default);
      const topicIds = Array.from(new Set(nonDefault.map(x => x.topic_id).filter(Boolean))) as string[];
      const topicMap: Record<string, Topic> = {};
      if (topicIds.length) {
        const { data: tps } = await supabase.from("topics").select("*").in("id", topicIds);
        (tps ?? []).forEach(tp => { topicMap[tp.id] = tp as Topic; });
      }
      return nonDefault.map(x => ({ ...(x as Template), topic: x.topic_id ? (topicMap[x.topic_id] ?? null) : null }));
    },
  });

  // The day on screen. Each day of the devotional is its own dated entry — the
  // same row backs autosave here and shows up in History via the
  // (user, template_id, entry_date) unique key. Day N is start date + N-1.
  const currentDay = pacingQ.data?.day ?? 1;
  const lastDay = Math.max(1, templateQ.data?.duration_days && templateQ.data.duration_days > 0 ? Math.min(currentDay, templateQ.data.duration_days) : currentDay);
  const [pickedDay, setPickedDay] = useState<number | null>(null);
  const viewDay = Math.min(pickedDay ?? lastDay, lastDay);
  const todayISO = (() => {
    const realToday = isoLocal(new Date());
    const startISO = pacingQ.data?.startISO;
    if (!startISO || viewDay === currentDay) return realToday;
    const d = new Date(`${startISO}T00:00:00`); d.setDate(d.getDate() + viewDay - 1);
    return isoLocal(d);
  })();

  const qc = useQueryClient();
  const entryQ = useQuery({
    queryKey: ["focus-entry", id, userId, todayISO],
    enabled: ready && !!userId,
    queryFn: async () => {
      const { data, error } = await supabase.from("devotional_entries")
        .select("*").eq("user_id", userId!).eq("template_id", id).eq("entry_date", todayISO).maybeSingle();
      if (error) throw error;
      return data as any;
    },
  });

  const [scriptureText, setScriptureText] = useState("");
  const [prayText, setPrayText] = useState("");
  const [todoText, setTodoText] = useState("");
  const [savingField, setSavingField] = useState<string | null>(null);
  const [savedField, setSavedField] = useState<string | null>(null);
  const hydratedRef = useRef<string>("");

  useEffect(() => {
    const key = `${todayISO}:${entryQ.data?.id ?? "new"}`;
    if (hydratedRef.current === key) return;
    hydratedRef.current = key;
    const e = entryQ.data;
    setScriptureText(e?.scripture_text ?? "");
    setPrayText(e?.pray_text ?? "");
    setTodoText(e?.todo_text ?? e?.apply_text ?? "");
  }, [entryQ.data?.id, todayISO]); // eslint-disable-line react-hooks/exhaustive-deps

  const upsert = useMutation({
    mutationFn: async (patch: Record<string, unknown>) => {
      if (!userId) return;
      const existing = entryQ.data;
      if (existing?.id) {
        const { error } = await supabase.from("devotional_entries").update(patch as any).eq("id", existing.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("devotional_entries").insert({
          user_id: userId, template_id: id, entry_date: todayISO, ...patch,
        } as any);
        if (error) throw error;
        trackEvent("devotional_entry_created", { template_id: id });
      }
    },
    onSuccess: (_r, vars) => {
      qc.invalidateQueries({ queryKey: ["focus-entry", id, userId, todayISO] });
      const key = Object.keys(vars)[0];
      setSavingField(null);
      setSavedField(key);
      setTimeout(() => setSavedField((s) => (s === key ? null : s)), 1400);
    },
  });

  const debouncers = useRef<Record<string, ReturnType<typeof setTimeout> | null>>({});
  const pending = useRef<Record<string, unknown>>({});
  const scheduleSave = (field: string, value: unknown) => {
    if (!userId || !ready) return;
    setSavingField(field);
    pending.current[field] = value;
    if (debouncers.current[field]) clearTimeout(debouncers.current[field]!);
    debouncers.current[field] = setTimeout(() => { delete pending.current[field]; upsert.mutate({ [field]: value }); }, 800);
  };
  /** Move to another day; anything still waiting to save goes to the day it was written on first. */
  const goToDay = (n: number) => {
    for (const [field, value] of Object.entries(pending.current)) {
      if (debouncers.current[field]) clearTimeout(debouncers.current[field]!);
      upsert.mutate({ [field]: value });
    }
    pending.current = {};
    setPickedDay(Math.max(1, Math.min(lastDay, n)));
    window.scrollTo({ top: 0 });
  };
  const statusRow = (field: string) => (
    <div className={`fp-status ${savedField === field ? "on" : ""}`}>
      {savingField === field ? "Saving…" : savedField === field ? "Saved" : ""}
    </div>
  );

  const t = templateQ.data;
  const topic = topicQ.data;
  const color = topicColor(topic?.color_key);
  const eyebrow = t
    ? [topic?.name ?? "Devotional", t.duration_days && t.duration_days > 0 ? `Day ${viewDay} of ${t.duration_days}` : `Day ${viewDay}`].join(" · ")
    : "";
  const dotCount = Math.min(5, lastDay);
  const dotStart = Math.max(1, Math.min(viewDay - 2, lastDay - dotCount + 1));
  const others = (siblingsQ.data ?? []).filter((s) => s.id !== id);

  const scriptureItems = (t && Array.isArray((t as any).scripture_items) ? (t as any).scripture_items : []) as Array<{ reference?: string; note?: string }>;
  const prayItems = (t && Array.isArray((t as any).pray_items) ? (t as any).pray_items : []) as string[];
  const todoItems = (t && Array.isArray((t as any).todo_items_pool) ? (t as any).todo_items_pool : []) as string[];

  return (
    <div className="fp-root">
      <style dangerouslySetInnerHTML={{ __html: CSS }} />
      <div className="fp-shell">
        <Link to="/devotionals" className="fp-home"><span aria-hidden="true">←</span> Home</Link>

        {templateQ.isLoading ? (
          <div style={{ height: 200, marginTop: 28, background: "var(--card)", borderRadius: 14 }} />
        ) : !t ? (
          <div style={{ textAlign: "center", padding: 40 }}>Devotional not found.</div>
        ) : (
          <>
            <div className="fp-eyebrow"><span className="dot" style={{ background: color }} aria-hidden="true" />{eyebrow}</div>
            <h1 className="fp-title">{t.title}</h1>
            <svg className="fp-stroke" viewBox="0 0 120 10" fill="none" aria-hidden="true"><path d="M2 6.5C20 2.5 34 8.5 54 5.2S92 2 118 6" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" /></svg>
            {t.description && <p className="fp-sub">{t.description}</p>}

            {/* READ */}
            <section className="fp-section" aria-label="Read">
              <div className="fp-label">Read</div>
              {t.scripture_focus && <p className="fp-scr-ref"><span>{t.scripture_focus}</span></p>}
              {t.reflect_prompt && <p className="fp-body">{t.reflect_prompt}</p>}
              {scriptureItems.length > 0 && (
                <>
                  <div className="fp-sublabel">Supplemental material</div>
                  <ul className="fp-list">
                    {scriptureItems.map((it, i) => (
                      <li key={i}>
                        {it.reference ? <strong>{it.reference}</strong> : null}
                        {it.reference && it.note ? " — " : null}
                        {it.note ?? ""}
                      </li>
                    ))}
                  </ul>
                </>
              )}
              {userId && (
                <div className="fp-response">
                  <div className="fp-response-label">Your notes</div>
                  <RichTextField
                    key={`read-${todayISO}`}
                    className="fp-textarea"
                    disabled={entryQ.isLoading}
                    placeholder="What did you notice? What is God saying?"
                    value={scriptureText}
                    onChange={(html) => { setScriptureText(html); scheduleSave("scripture_text", html); }}
                  />
                  {statusRow("scripture_text")}
                </div>
              )}
            </section>

            {/* PRAY */}
            <section className="fp-section" aria-label="Pray">
              <div className="fp-label">Pray</div>
              {t.pray_prompt && <p className="fp-body">{t.pray_prompt}</p>}
              {prayItems.length > 0 && (
                <>
                  <div className="fp-sublabel">Prayer prompts</div>
                  <ul className="fp-list">
                    {prayItems.map((p, i) => <li key={i}>{p}</li>)}
                  </ul>
                </>
              )}
              {userId && (
                <div className="fp-response prompt">
                  <div className="fp-response-label">Your prayer</div>
                  <RichTextField
                    key={`pray-${todayISO}`}
                    className="fp-textarea"
                    disabled={entryQ.isLoading}
                    placeholder="Speak plainly to God…"
                    value={prayText}
                    onChange={(html) => { setPrayText(html); scheduleSave("pray_text", html); }}
                  />
                  {statusRow("pray_text")}
                </div>
              )}
            </section>

            {/* TO-DO / ACTION */}
            <section className="fp-section" aria-label="To-do">
              <div className="fp-label">To-do</div>
              {t.apply_prompt && <p className="fp-body">{t.apply_prompt}</p>}
              {todoItems.length > 0 && (
                <>
                  <div className="fp-sublabel">Action prompts</div>
                  <ul className="fp-list">
                    {todoItems.map((p, i) => <li key={i}>{p}</li>)}
                  </ul>
                </>
              )}
              {userId && (
                <div className="fp-response prompt">
                  <div className="fp-response-label">What is God asking you to do today?</div>
                  <RichTextField
                    key={`todo-${todayISO}`}
                    className="fp-textarea"
                    disabled={entryQ.isLoading}
                    placeholder="What is God asking you to do today?"
                    value={todoText}
                    onChange={(html) => { setTodoText(html); scheduleSave("todo_text", html); }}
                  />
                  {statusRow("todo_text")}
                </div>
              )}
            </section>

            {others.length > 0 && (
              <div className="fp-others">
                <span className="fp-label">Your other devotionals</span>
                {others.map((s) => (
                  <Link key={s.id} to="/devotionals/focus/$id" params={{ id: s.id }} className="fp-chip">
                    <span className="dot" style={{ background: topicColor(s.topic?.color_key) }} aria-hidden="true" />
                    {s.topic?.name ?? s.title}
                  </Link>
                ))}
              </div>
            )}

            <nav className="fp-daynav" aria-label="Devotional days">
              <button type="button" className="fp-daybtn" disabled={viewDay <= 1} onClick={() => goToDay(viewDay - 1)}>
                <span aria-hidden="true">‹</span> Day {Math.max(1, viewDay - 1)}
              </button>
              <div className="fp-daydots" aria-label={`Day ${viewDay} of ${lastDay} so far`}>
                {Array.from({ length: dotCount }, (_, i) => dotStart + i).map((n) => <i key={n} className={n === viewDay ? "on" : ""} />)}
              </div>
              <button type="button" className="fp-daybtn next" disabled={viewDay >= lastDay} onClick={() => goToDay(viewDay + 1)}>
                Day {viewDay + 1} <span aria-hidden="true">›</span>
              </button>
            </nav>
          </>
        )}
      </div>
    </div>
  );
}
