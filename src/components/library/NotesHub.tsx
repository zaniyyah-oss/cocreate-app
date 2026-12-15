import { useEffect, useMemo, useRef, useState } from "react";
import { usePageSearch } from "@/lib/page-search";
import { Link, useNavigate, useSearch } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { DocPanel, NOTES_CSS, type Doc } from "./NotePanel";
import { LIBRARY_CSS } from "./styles";
import { TodosView, type TodosViewHandle } from "@/components/workspace/TodosView";
import { recentPicks, notePreview } from "@/lib/library-layout";
import { toast } from "sonner";

const norm = (s: string) =>
  s
    .trim()
    .toLowerCase()
    .replace(/[\s_-]+/g, " ");
const date = (s: string) =>
  new Date(s).toLocaleDateString(undefined, { month: "short", day: "numeric" });
export function NotesHub({
  userId,
  screen = "home",
}: {
  userId: string;
  screen?: "home" | "all" | "todos";
}) {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const params = useSearch({ strict: false }) as {
    doc?: string;
    q?: string;
    tag?: string;
    todo?: string;
  };
  const q = params.q ?? "";
  const { searchRef, searchOpen, closeSearch } = usePageSearch();
  const tag = params.tag ?? "";
  const docsQ = useQuery({
    queryKey: ["notes-docs-all", userId],
    queryFn: async () => {
      const all: Doc[] = [];
      let offset = 0;
      for (;;) {
        const { data, error } = await supabase
          .from("workspace_items" as any)
          .select("*")
          .eq("user_id", userId)
          .eq("kind", "note")
          .order("updated_at", { ascending: false })
          .order("id")
          .range(offset, offset + 199);
        if (error) throw error;
        const rows = (data ?? []) as unknown as Doc[];
        if (!rows.length) break;
        all.push(...rows);
        offset += rows.length;
      }
      return all;
    },
    refetchOnMount: "always",
  });
  const docs = docsQ.data ?? [];
  const colorsQ = useQuery({
    queryKey: ["user-tag-colors", userId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("user_tag_colors" as any)
        .select("tag,color")
        .eq("user_id", userId);
      if (error) throw error;
      return Object.fromEntries(
        ((data ?? []) as unknown as { tag: string; color: string }[]).map((r) => [
          norm(r.tag),
          r.color,
        ]),
      );
    },
  });
  const colors = colorsQ.data ?? {};
  const colorFor = (s: string) => colors[norm(s)];
  const tags = useMemo(() => {
    const m = new Map<string, { name: string; count: number }>();
    for (const d of docs)
      for (const t of new Set(d.tags?.map(norm) ?? [])) {
        m.set(t, {
          name: t.replace(/\b\w/g, (c) => c.toUpperCase()),
          count: (m.get(t)?.count ?? 0) + 1,
        });
      }
    return [...m].sort((a, b) => a[1].name.localeCompare(b[1].name));
  }, [docs]);
  const [tabs, setTabs] = useState<string[]>([]);
  const [active, setActive] = useState<string | null>(null);
  const [closed, setClosed] = useState<string[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [taskTabs, setTaskTabs] = useState<{ id: string; text: string }[]>([]);
  const [activeTask, setActiveTask] = useState<string | null>(null);
  const [detailTarget, setDetailTarget] = useState<HTMLDivElement | null>(null);
  const todos = useRef<TodosViewHandle>(null);
  const [library, setLibrary] = useState("All notes");
  const [visible, setVisible] = useState(36);
  const moreRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(`cc-note-tabs:${userId}`) ?? "[]");
      if (Array.isArray(saved)) {
        const ids = saved.filter((x: unknown): x is string => typeof x === "string");
        setTabs(ids);
        setActive(ids[0] ?? null);
      }
    } catch {}
    setLoaded(true);
  }, [userId]);
  useEffect(() => {
    if (loaded) localStorage.setItem(`cc-note-tabs:${userId}`, JSON.stringify(tabs));
  }, [tabs, loaded, userId]);
  const openNote = (id: string) => {
    setTabs((cur) => (cur.includes(id) ? cur : [...cur, id]));
    setActive(id);
    setActiveTask(null);
    todos.current?.closeTask();
  };
  useEffect(() => {
    if (params.doc && loaded) openNote(params.doc);
  }, [params.doc, loaded]);
  useEffect(() => {
    if (!moreRef.current || screen !== "all") return;
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) setVisible((n) => n + 36);
    });
    observer.observe(moreRef.current);
    return () => observer.disconnect();
  }, [screen, visible, docs.length]);
  const closeNote = (id: string) => {
    setTabs((cur) => cur.filter((x) => x !== id));
    if (active === id) setActive(tabs.filter((x) => x !== id)[0] ?? null);
    setClosed((cur) => [id, ...cur.filter((x) => x !== id)]);
  };
  const create = useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase
        .from("workspace_items" as any)
        .insert({
          user_id: userId,
          devotional_entry_id: null,
          kind: "note",
          title: "",
          body: {},
          body_text: "",
          tags: [],
          status: "open",
        })
        .select()
        .single();
      if (error) throw error;
      return data as unknown as Doc;
    },
    onSuccess: (d) => {
      qc.setQueryData<Doc[]>(["notes-docs-all", userId], (cur) => [d, ...(cur ?? [])]);
      qc.invalidateQueries({ queryKey: ["workspace-items", userId] });
      if (screen === "all") navigate({ to: "/notes", search: { doc: d.id } });
      else openNote(d.id);
    },
    onError: () => toast.error("Could not create your note. Please try again."),
  });
  const filter = (d: Doc) =>
    (!tag || (tag === "__none" ? !d.tags?.length : d.tags?.some((t) => norm(t) === tag))) &&
    (!q || `${d.title} ${d.body_text}`.toLowerCase().includes(q.toLowerCase()));
  const filtered = docs.filter(filter);
  const recent = recentPicks(
    docs.filter((d) => !q || `${d.title} ${d.body_text}`.toLowerCase().includes(q.toLowerCase())),
    7,
    closed,
  );
  const activeDoc = docs.find((d) => d.id === active);
  const changeSearch = (value: string) =>
    navigate({
      to: screen === "all" ? "/notes/all" : screen === "todos" ? "/notes/todos" : "/notes",
      search: (prev: any) => ({ ...prev, q: value || undefined }),
      replace: true,
    });
  const openTask = (item: { id: string; text: string }) => {
    setTaskTabs((cur) => (cur.some((t) => t.id === item.id) ? cur : [...cur, item]));
    setActiveTask(item.id);
  };
  const card = (d: Doc, i: number, all = false) => (
    <article
      className="lib-card"
      key={d.id}
      onClick={all ? () => navigate({ to: "/notes", search: { doc: d.id } }) : undefined}
      tabIndex={all ? 0 : undefined}
      onKeyDown={
        all
          ? (e) => {
              if (e.key === "Enter") navigate({ to: "/notes", search: { doc: d.id } });
            }
          : undefined
      }
    >
      <div className="lib-sectionhead" style={{ margin: 0 }}>
        <span className="lib-label" style={{ fontSize: 9 }}>
          <span className="lib-dot" style={{ background: colorFor(d.tags?.[0] ?? "") }} />
          {d.tags?.[0] || "Note"}
        </span>
        {tabs.includes(d.id) && !all && <span className="lib-open">OPEN</span>}
      </div>
      <h3 className="lib-title">{d.title?.trim() || "Untitled note"}</h3>
      <p className="lib-preview">{notePreview(d.body_text) || "No writing yet."}</p>
      <div className="lib-cardfoot">
        <span className="lib-date">{date(d.updated_at)}</span>
        {!all && (
          <button className="lib-link" onClick={() => openNote(d.id)}>
            {tabs.includes(d.id) ? "Go to note →" : "Resume →"}
          </button>
        )}
      </div>
    </article>
  );
  return (
    <div className="lib-page notes">
      <style>
        {NOTES_CSS +
          LIBRARY_CSS +
          `
 .lib-page.notes .nt-panel:not(.is-focus){height:auto;min-height:300px;border:0}.lib-page.notes .nt-panel:not(.is-focus) .nt-panel-header{padding:8px 0}.lib-page.notes .nt-panel:not(.is-focus) .nt-backbtn{display:none}.lib-page.notes .nt-panel:not(.is-focus) .nt-panel-body{padding:12px 0}.lib-page.notes .nt-panel:not(.is-focus) .nt-p-title{display:none}.lib-page.notes .nt-panel-title-input{font-size:22px}.lib-page.notes .nt-panel:not(.is-focus) .nt-panel-close{display:none}.lib-page.notes .nt-edit-btn{padding:6px 12px;font-size:12px}.lib-page.notes .nt-panel-title-input,.lib-page.notes .nt-p-title{font-family:var(--font-body)}.lib-page.notes .nt-panel-tag{background:none;padding:0;color:var(--muted-foreground);font-size:10px}.lib-page.notes .tds-cover{width:auto;background:var(--primary);color:var(--primary-foreground);padding:8px 18px;border-radius:999px;font-size:13px;min-height:34px}.lib-page.notes .tds-del{color:var(--lib-rust)}.lib-page.notes .nt-panel-header-info{min-width:0}.lib-page.notes .tds-title{overflow-wrap:anywhere}
 `}
      </style>
      <header className={`lib-head${screen === "home" ? " home" : ""}${searchOpen || q ? " search-open" : ""}`}>
        <div>
          {screen === "home" ? (
            <div className="lib-label">Notes</div>
          ) : (
            <Link to="/notes" className="lib-link lib-label">
              ← Notes
            </Link>
          )}
          <h1>
            {screen === "all" ? "All notes" : screen === "todos" ? "All to-dos" : "Your notes"}
          </h1>
          <p>
            {screen === "all"
              ? "Flip through everything you’ve written, or narrow it down by tag."
              : screen === "todos"
                ? "Plan the week ahead, and clear out what’s gone stale."
                : "Sermons, podcasts, books, and what you’re carrying this week."}
          </p>
        </div>
        <div className="lib-actions">
          <input
            ref={searchRef}
            onBlur={() => { if (!q) closeSearch(); }}
            className="lib-search"
            placeholder={screen === "all" ? "Search titles and text…" : "Search notes and to-dos…"}
            aria-label={screen === "all" ? "Search titles and text" : "Search notes and to-dos"}
            value={q}
            onChange={(e) => changeSearch(e.target.value)}
          />
          {screen !== "todos" && (
            <button
              className="lib-btn primary"
              onClick={() => create.mutate()}
              disabled={create.isPending}
            >
              + New note
            </button>
          )}
          {screen === "home" && (
            <button className="lib-btn" onClick={() => todos.current?.focusAdd()}>
              + To-do
            </button>
          )}
        </div>
      </header>
      {docsQ.isError && (
        <p role="alert">
          Could not load your notes.{" "}
          <button className="lib-btn" onClick={() => docsQ.refetch()}>
            Try again
          </button>
        </p>
      )}
      {screen === "all" ? (
        <div className="lib-subcols">
          <aside>
            <div className="lib-label">Show</div>
            {[
              ["", "All notes", docs.length],
              ...tags.map(([id, t]) => [id, t.name, t.count]),
              ["__none", "No tag", docs.filter((d) => !d.tags?.length).length],
            ].map(([id, name, count]) => (
              <button
                className={`lib-filter${tag === id ? " active" : ""}`}
                key={id}
                onClick={() => {
                  setVisible(36);
                  navigate({
                    to: "/notes/all",
                    search: (prev: any) => ({ ...prev, tag: id || undefined }),
                    replace: true,
                  });
                }}
              >
                <span>{name}</span>
                <span>{count}</span>
              </button>
            ))}
          </aside>
          <main>
            <div className="lib-sectionhead">
              <strong>
                {tag === "__none"
                  ? "No tag"
                  : (tags.find(([id]) => id === tag)?.[1].name ?? "All notes")}
              </strong>
              <span className="lib-date">Newest first · {filtered.length}</span>
            </div>
            <div className="lib-allgrid">
              {filtered.slice(0, visible).map((d, i) => card(d, i, true))}
            </div>
            {docsQ.isLoading && <p className="lib-date">Loading notes…</p>}
            {!filtered.length && !docsQ.isLoading && (
              <div className="lib-empty">No notes match this view.</div>
            )}
            {visible < filtered.length && (
              <div ref={moreRef}>
                <button className="lib-btn lib-load" onClick={() => setVisible((n) => n + 36)}>
                  Load more notes
                </button>
              </div>
            )}
          </main>
        </div>
      ) : screen === "todos" ? (
        <div className="lib-cols">
          <TodosView
            ref={todos}
            userId={userId}
            search={q}
            layout="planner"
            embedded
            onTaskOpen={openTask}
            onTaskClose={() => setActiveTask(null)}
            detailTarget={detailTarget}
          />
          <div className="lib-card" ref={setDetailTarget} style={{ minHeight: 330 }}>
            {!activeTask && (
              <p className="lib-date">Select a to-do to see its notes, day and repeat settings.</p>
            )}
          </div>
        </div>
      ) : (
        <>
          <div className="lib-week-top">
            <section>
              <div className="lib-sectionhead">
                <div className="lib-label">Pick back up · your most recent</div>
                <Link className="lib-link" to="/notes/all">
                  All notes →
                </Link>
              </div>
              <div className="lib-recent">
                {Array.from({ length: 7 }, (_, i) =>
                  recent[i] ? (
                    card(recent[i], i)
                  ) : (
                    <div
                      className="lib-card"
                      key={`empty-${i}`}
                      aria-hidden
                      style={{ borderStyle: "dashed", background: "transparent", opacity: 0.5 }}
                    />
                  ),
                )}
                <Link
                  className="lib-card"
                  style={{
                    borderStyle: "dashed",
                    background: "transparent",
                    alignItems: "center",
                    justifyContent: "center",
                    textDecoration: "none",
                    color: "var(--foreground)",
                    fontSize: 12,
                    textAlign: "center",
                  }}
                  to="/notes/all"
                >
                  <strong>All notes →</strong>
                  <small>or search above</small>
                </Link>
              </div>
            </section>
            <div style={{ paddingTop: 26, minWidth: 0 }}>
              <TodosView
                ref={todos}
                userId={userId}
                search={q}
                layout="week"
                embedded
                onTaskOpen={openTask}
                onTaskClose={() => setActiveTask(null)}
                detailTarget={activeTask ? detailTarget : null}
              />
            </div>
          </div>
          <div className="lib-cols">
            <section className="lib-workspace">
              <div className="lib-tabs">
                <span className="lib-badge">Note workspace</span>
                {tabs.map((id) => {
                  const d = docs.find((d) => d.id === id);
                  return d ? (
                    <span
                      key={id}
                      className={`lib-tab${active === id && !activeTask ? " active" : ""}`}
                    >
                      <button onClick={() => openNote(id)}>{d.title || "Untitled note"}</button>
                      <button
                        className="x"
                        aria-label={`Close ${d.title || "Untitled note"}`}
                        onClick={() => closeNote(id)}
                      >
                        ×
                      </button>
                    </span>
                  ) : null;
                })}
                {taskTabs.map((t) => (
                  <span key={t.id} className={`lib-tab${activeTask === t.id ? " active" : ""}`}>
                    <button
                      onClick={() => {
                        setActiveTask(t.id);
                        todos.current?.openTask(t.id);
                      }}
                    >
                      ☐ {t.text}
                    </button>
                    <button
                      className="x"
                      aria-label={`Close to-do ${t.text}`}
                      onClick={() => {
                        setTaskTabs((cur) => cur.filter((x) => x.id !== t.id));
                        if (activeTask === t.id) {
                          setActiveTask(null);
                          todos.current?.closeTask();
                        }
                      }}
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
              <div ref={setDetailTarget} style={{ display: activeTask ? "block" : "none" }} />
              {!activeTask &&
                (activeDoc ? (
                  <DocPanel
                    key={activeDoc.id}
                    doc={activeDoc}
                    userId={userId}
                    colorFor={colorFor}
                    tagColors={colors}
                    onClose={() => closeNote(activeDoc.id)}
                  />
                ) : (
                  <div className="lib-empty">
                    <strong>Nothing open right now</strong>
                    <span>
                      Choose Resume on a note above, or open a note from your library. Notes and
                      to-dos appear here as tabs.
                    </span>
                  </div>
                ))}
            </section>
            <aside>
              <div className="lib-sectionhead">
                <div className="lib-label">Library</div>
                <Link className="lib-link" to="/notes/all">
                  All notes →
                </Link>
              </div>
              <div className="lib-toggle">
                {["All notes", "Tags"].map((v) => (
                  <button
                    className={library === v ? "active" : ""}
                    key={v}
                    onClick={() => setLibrary(v)}
                  >
                    {v}
                  </button>
                ))}
              </div>
              <div className="lib-list" style={{ maxHeight: 480, overflowY: "auto" }}>
                {library === "Tags"
                  ? tags.map(([id, t]) => (
                      <Link
                        key={id}
                        className="lib-row"
                        style={{ textDecoration: "none" }}
                        to="/notes/all"
                        search={{ tag: id }}
                      >
                        <span className="lib-dot" style={{ background: colorFor(id) }} />
                        <span className="name">{t.name}</span>
                        <small>{t.count}</small>
                      </Link>
                    ))
                  : filtered.map((d) => (
                      <button className="lib-row" key={d.id} onClick={() => openNote(d.id)}>
                        <span className="name">
                          <strong>{d.title || "Untitled note"}</strong>
                          <small>
                            <span
                              className="lib-dot"
                              style={{ background: colorFor(d.tags?.[0] ?? "") }}
                            />
                            {d.tags?.[0] || "No tag"}
                          </small>
                        </span>
                        <small>{date(d.updated_at)}</small>
                      </button>
                    ))}
              </div>
            </aside>
          </div>
        </>
      )}
    </div>
  );
}
