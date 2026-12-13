import { galleryPathsOfItem, removeUnusedPhotos } from "@/lib/gallery-storage";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { SAVED_CSS, SignGate, useAuth } from "@/components/saved-shared";
import { supabase } from "@/integrations/supabase/client";
import { TagMultiSelect } from "@/components/TagMultiSelect";
import { DocPages } from "@/components/workspace/DocPages";
import { DeleteConfirmModal } from "@/components/DeleteConfirmModal";
import { TodosView, type TodosViewHandle } from "@/components/workspace/TodosView";

export const Route = createFileRoute("/notes")({
  validateSearch: (s: Record<string, unknown>): { doc?: string } =>
    typeof s.doc === "string" ? { doc: s.doc } : {},

  component: NotesPage,

  head: () => ({
    meta: [
      { title: "Notes — CoCreate" },
      { name: "description", content: "Every document you've written across the workspace, and every to-do you've written down." },
      { property: "og:title", content: "Notes — CoCreate" },
      { property: "og:description", content: "Every document you've written across the workspace, and every to-do you've written down." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
});

type Doc = {
  id: string;
  user_id: string;
  devotional_entry_id: string | null;
  title: string;
  body: any;
  body_text: string;
  tags: string[];
  status: "open" | "closed";
  pinned?: boolean;
  pages?: any;

  created_at: string;
  updated_at: string;
};

// Normalize a tag so "Deep-Prayer", "deep prayer", and "DEEP_PRAYER" collapse
// into the same filter bucket. We collapse dashes, underscores, and whitespace
// to a single space, then lowercase.
const normalizeTag = (t: string) =>
  (t ?? "").toString().trim().toLowerCase().replace(/[\s_-]+/g, " ").trim();

const displayTag = (t: string) => {
  const n = normalizeTag(t);
  if (!n) return "";
  return n.replace(/\b\w/g, (c) => c.toUpperCase());
};

const formatShort = (iso: string) =>
  new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric" });

const formatLong = (iso: string) =>
  new Date(iso).toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" });

// ─── Layout / styles ────────────────────────────────────────────────
const NOTES_CSS = `
.nt-frame{width:100%;height:100%;background:var(--background);display:flex;overflow:hidden;font-family:var(--font-body);}
/* ── Page frame ─────────────────────────────────────────────── */
.nt-wrap{width:100%;min-height:100%;background:var(--background);font-family:var(--font-body);display:flex;flex-direction:column;padding:40px 44px 28px;overflow:visible;}
.nt-eyebrow{font-family:var(--font-heading);font-size:12px;font-weight:800;letter-spacing:0.12em;text-transform:uppercase;color:var(--teal-ink);margin:0 0 8px;}
.nt-h1{font-family:var(--font-heading);font-weight:900;font-size:46px;line-height:1;letter-spacing:-.02em;margin:0 0 10px;color:var(--foreground);}
.nt-desc{color:var(--muted-foreground);font-size:15px;line-height:1.55;max-width:640px;margin:0 0 22px;}

/* ── Toolbar ────────────────────────────────────────────────── */
.nt-toolbar{display:flex;align-items:center;gap:12px;margin-bottom:20px;flex-wrap:wrap;}
.nt-newbtn{background:var(--primary);color:var(--primary-foreground);border:none;font-family:inherit;font-weight:700;font-size:14px;padding:12px 20px;border-radius:999px;cursor:pointer;display:inline-flex;align-items:center;gap:8px;white-space:nowrap;transition:background .15s ease;}
.nt-newbtn:hover{background:#0F4A42;}
.nt-newbtn:disabled{opacity:.6;cursor:default;}
.nt-select{appearance:none;-webkit-appearance:none;border:1px solid var(--border);background:#fff url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='12' height='8' viewBox='0 0 12 8'><path fill='%23181A4D' d='M6 8L0 0h12z'/></svg>") no-repeat right 14px center;background-size:9px 6px;border-radius:999px;padding:11px 34px 11px 16px;font-family:inherit;font-size:13.5px;font-weight:600;color:var(--accent-foreground);cursor:pointer;}
.nt-select:focus{outline:none;border-color:var(--foreground);}
.nt-search{display:flex;align-items:center;gap:8px;background:var(--card);border:1px solid var(--border);border-radius:999px;padding:10px 16px;flex:1;min-width:190px;max-width:320px;margin-left:auto;}
.nt-search input{border:none;outline:none;background:transparent;font-family:inherit;font-size:14px;width:100%;color:var(--foreground);}
.nt-search svg{flex-shrink:0;color:#B9B4A3;}

/* ── Tag chips ──────────────────────────────────────────────── */
.nt-sectionlabel{font-family:var(--font-heading);font-size:11px;font-weight:700;letter-spacing:0.12em;text-transform:uppercase;color:var(--muted-foreground);margin:0 0 10px;}
.nt-chiprow{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:22px;}
.nt-chip{font-family:inherit;font-weight:700;font-size:12.5px;padding:8px 15px;border-radius:999px;cursor:pointer;border:1px solid transparent;background:var(--card);color:var(--foreground);border-color:var(--border);transition:transform .12s ease,box-shadow .12s ease;white-space:nowrap;}
.nt-chip:hover{transform:translateY(-1px);}
.nt-chip.active{box-shadow:0 0 0 2px var(--foreground);}
.nt-chip.all{background:var(--primary);color:var(--primary-foreground);border-color:var(--foreground);}
.nt-chip.all.open{box-shadow:0 0 0 2px #0F4A42;}
.nt-alltags-caret{font-size:9px;margin-left:3px;opacity:.85;}
.nt-alltags{position:relative;display:inline-block;flex-shrink:0;}
.nt-alltags-menu{position:absolute;top:calc(100% + 8px);left:0;z-index:80;background:var(--card);border:1px solid var(--border);border-radius:14px;padding:8px;min-width:230px;max-height:320px;overflow:auto;box-shadow:0 10px 28px rgba(24,26,77,0.18);display:flex;flex-direction:column;gap:1px;}
.nt-alltags-item{display:flex;align-items:center;gap:9px;border:none;background:transparent;border-radius:9px;padding:8px 10px;font-family:inherit;font-size:12.5px;font-weight:600;color:var(--foreground);cursor:pointer;text-align:left;width:100%;}
.nt-alltags-item:hover{background:var(--background);}
.nt-alltags-item.on{background:rgba(15,74,66,0.1);color:var(--teal-ink);font-weight:700;}
.nt-alltags-dot{width:10px;height:10px;border-radius:50%;border:1px solid var(--border);flex-shrink:0;}

/* ── Pinned rail ────────────────────────────────────────────── */
.nt-rail{display:flex;gap:12px;overflow-x:auto;padding-bottom:18px;margin-bottom:6px;border-bottom:1px solid var(--border);}
.nt-railcard{flex:0 0 210px;background:var(--card);border:1px solid var(--border);border-radius:14px;padding:14px 16px;cursor:pointer;text-align:left;font-family:inherit;transition:border-color .15s ease;}
.nt-railcard:hover{border-color:var(--foreground);}
.nt-railcard.pinned{border-color:var(--foreground);}
.nt-railtag{font-size:10px;font-weight:700;padding:3px 9px;border-radius:999px;display:inline-block;margin-bottom:8px;background:rgba(220,224,122,.55);color:var(--teal-ink);}
.nt-railtitle{font-family:var(--font-heading);font-size:13px;font-weight:700;line-height:1.3;margin-bottom:6px;color:var(--foreground);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
.nt-raildate{font-size:11px;color:var(--muted-foreground);}
.nt-railempty{font-size:12.5px;color:var(--muted-foreground);padding:8px 0 18px;border-bottom:1px solid var(--border);margin-bottom:6px;}

/* ── Split body ─────────────────────────────────────────────── */
.nt-split{display:flex;gap:24px;align-items:flex-start;margin-top:18px;}
.nt-listcol{width:390px;flex-shrink:0;padding-right:6px;display:flex;flex-direction:column;gap:10px;}
.nt-card{background:var(--card);border:1px solid var(--border);border-radius:14px;padding:16px 18px;cursor:pointer;border-left:4px solid transparent;text-align:left;font-family:inherit;width:100%;transition:border-color .15s ease;}
.nt-card:hover{border-color:#d8d2bd;}
.nt-card.open{border-left-color:var(--accent);background:color-mix(in srgb, #F3F6DC var(--pastel-mix), var(--card));border-color:#EAEECB;}
.nt-cardtop{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px;}
.nt-doc-tags{display:flex;gap:5px;flex-wrap:wrap;min-width:0;}
.nt-doc-tag{display:inline-block;font-size:10px;font-weight:700;padding:4px 10px;border-radius:999px;background:rgba(220,224,122,0.55);color:var(--teal-ink);letter-spacing:.02em;}
.nt-doc-date{font-size:11px;color:var(--muted-foreground);font-weight:500;flex-shrink:0;}
.nt-doc-title{font-family:var(--font-heading);font-size:15px;font-weight:700;margin:0 0 4px;color:var(--foreground);}
.nt-doc-preview{font-size:12.5px;color:var(--muted-foreground);line-height:1.45;margin:0;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;}
.nt-doc-empty{padding:26px 4px;color:var(--muted-foreground);font-size:12.5px;line-height:1.55;}

.nt-detailcol{flex:1;min-width:0;}
.nt-detailcard{background:var(--card);border:1px solid var(--border);border-radius:18px;display:flex;flex-direction:column;overflow:visible;}
.nt-backbtn{display:none;}



/* ── Detail panel ───────────────────────────────────────────── */
.nt-edit-btn{background:var(--background);border:1px solid var(--border);color:var(--foreground);border-radius:999px;padding:6px 16px;font-family:var(--font-body);font-weight:600;font-size:12px;cursor:pointer;margin-right:4px;}
.nt-edit-btn:hover{background:var(--tint);border-color:var(--olive);}
.nt-edit-btn.active{background:var(--primary);color:var(--primary-foreground);border-color:var(--foreground);}
.nt-panel{flex:1;display:flex;flex-direction:column;min-width:0;background:var(--card);border-radius:18px;}
.nt-panel-header{padding:22px 30px 14px;border-radius:18px 18px 0 0;display:flex;align-items:flex-start;justify-content:space-between;gap:10px;border-bottom:1px solid #F0EBDC;background:var(--card);flex-shrink:0;}
.nt-panel-header-info{min-width:0;flex:1;}
.nt-tag-pill{display:inline-block;font-size:10px;font-weight:700;padding:4px 10px;border-radius:999px;background:var(--tint);color:var(--foreground);margin-bottom:6px;letter-spacing:.02em;}
.nt-p-title{font-family:var(--font-heading);font-weight:800;font-size:20px;color:var(--foreground);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
.nt-p-date{font-size:12px;color:var(--muted-foreground);font-weight:500;margin-top:3px;}
.nt-panel-close{background:none;border:none;cursor:pointer;color:var(--muted-foreground);font-size:18px;line-height:1;padding:2px 6px;border-radius:6px;flex-shrink:0;}
.nt-panel-close:hover{background:color-mix(in srgb, var(--foreground) 6%, transparent);color:var(--foreground);}
.nt-panel-body{flex:1;padding:24px 34px 34px;}
/* Focus mode: the open note takes the whole screen, nothing else visible. */
.nt-panel.is-focus{position:fixed;inset:0;z-index:120;background:var(--card);overflow-y:auto;border-radius:0;display:block;}
.nt-panel.is-focus .nt-panel-header{position:relative;border-radius:0;padding:18px max(24px,4vw) 14px;}
.nt-panel.is-focus .nt-panel-body{max-width:none;margin:0;padding:0 0 96px;}
.nt-panel.is-focus .nt-panel-actions{padding:0 max(20px,3vw);}
@media (min-width:900px){.nt-panel.is-focus .dp-side{height:calc(100vh - 80px);}.nt-panel.is-focus .dp-wrap.focus{min-height:calc(100vh - 80px);}}
@media (max-width:899px){.nt-panel.is-focus .dp-wrap.focus{min-height:0;}.nt-panel.is-focus .dp-side{top:0;}}
.nt-panel.is-focus .dp-wrap.focus .dp-main{padding-top:28px;}
.nt-panel.is-focus .ws-toolbar{position:sticky;top:0;z-index:60;border-radius:0;margin-top:0;}

.nt-panel-title-input{width:100%;border:none;background:transparent;font-family:var(--font-heading);font-weight:800;font-size:26px;color:var(--foreground);margin-bottom:8px;padding:0;outline:none;letter-spacing:-0.01em;}
.nt-panel-title-input::placeholder{color:var(--foreground);opacity:0.3;}
.nt-panel-tagrow{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:14px;align-items:center;}
.nt-panel-tag{background:rgba(15,74,66,0.08);color:var(--teal-ink);border-radius:999px;padding:3px 10px;font-size:11px;font-weight:600;display:inline-flex;align-items:center;gap:6px;font-family:var(--font-body);}
.nt-panel-tag button{background:none;border:none;color:var(--teal-ink);font-size:12px;cursor:pointer;padding:0;line-height:1;opacity:0.55;}
.nt-panel-tag button:hover{opacity:1;}
.nt-tag-input{background:transparent;border:1px dashed var(--border);color:var(--foreground);border-radius:999px;padding:3px 10px;font-size:11px;font-weight:600;font-family:var(--font-body);outline:none;width:88px;}
.nt-tag-input:focus{border-color:var(--foreground);border-style:solid;color:var(--foreground);}

.nt-panel-actions{display:flex;gap:16px;margin-top:18px;align-items:center;padding-top:12px;border-top:1px dashed var(--border);}
.nt-panel-link{background:none;border:none;font-family:var(--font-body);font-weight:600;font-size:11.5px;cursor:pointer;padding:0;color:var(--foreground);}
.nt-panel-link:hover{text-decoration:underline;}
.nt-panel-link.del{color:var(--foreground);opacity:0.45;}
.nt-panel-link.del:hover{opacity:0.9;}
.nt-panel-status{font-size:10px;color:var(--muted-foreground);font-weight:600;margin-left:auto;}
.nt-panel-empty{flex:1;display:flex;align-items:center;justify-content:center;color:var(--muted-foreground);font-size:13px;text-align:center;padding:40px;}

/* ── Mobile: single view at a time ──────────────────────────── */
.nt-mode{display:inline-flex;background:var(--card);border:1.5px solid var(--border);border-radius:999px;padding:4px;}
.nt-mode button{border:none;background:transparent;padding:8px 20px;border-radius:999px;font-family:inherit;font-size:14px;font-weight:700;cursor:pointer;color:var(--muted-foreground);}
.nt-mode button.active{background:var(--primary);color:#fff;}
.nt-mode.m{display:none;}
.nt-mobilebar{display:none;}
@media (max-width:900px){
  .nt-wrap{padding:16px 16px 24px;overflow:visible;}
  .nt-eyebrow,.nt-h1,.nt-desc{display:none;}
  .nt-mobilebar{display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;}
  .nt-mobilebar .m-title{font-family:var(--font-heading);font-size:26px;font-weight:900;color:var(--foreground);letter-spacing:-.01em;}
  .nt-mobilebar .m-actions{display:flex;gap:8px;}
  .nt-iconbtn{width:38px;height:38px;border-radius:999px;background:var(--card);border:1px solid var(--border);display:flex;align-items:center;justify-content:center;color:var(--muted-foreground);cursor:pointer;padding:0;}
  .nt-iconbtn.primary{background:var(--primary);color:var(--primary-foreground);border-color:var(--foreground);font-size:20px;font-weight:700;}
  .nt-toolbar{gap:8px;margin-bottom:12px;}
  .nt-toolbar .nt-newbtn{display:none;}
  .nt-toolbar .nt-mode{display:none;}
  .nt-mode.m{display:flex;width:100%;margin-bottom:12px;}
  .nt-mode.m button{flex:1;}
  .nt-wrap.todos .nt-detailcol{display:none !important;}
  .nt-select{font-size:12.5px;padding:9px 30px 9px 14px;}
  .nt-search{max-width:none;margin-left:0;width:100%;}
  .nt-search.hidden{display:none;}
  .nt-chiprow{flex-wrap:nowrap;overflow-x:auto;margin-bottom:14px;padding-bottom:4px;}
  .nt-chip{flex-shrink:0;}
  .nt-rail{padding-bottom:14px;}
  .nt-railcard{flex:0 0 160px;padding:12px 14px;}
  .nt-split{display:block;margin-top:14px;}
  .nt-listcol{width:100%;padding-right:0;overflow:visible;}
  .nt-detailcol{display:none;}
  /* Detail takes over the screen on mobile */
  .nt-wrap.detail .nt-mobilebar,
  .nt-wrap.detail .nt-toolbar,
  .nt-wrap.detail .nt-sectionlabel,
  .nt-wrap.detail .nt-chiprow,
  .nt-wrap.detail .nt-rail,
  .nt-wrap.detail .nt-railempty,
  .nt-wrap.detail .nt-listcol{display:none;}
  .nt-wrap.detail .nt-detailcol{display:block;}
  .nt-detailcard{border:none;border-radius:14px;}
  .nt-panel-header{padding:14px 16px 12px;}
  .nt-panel-body{padding:16px 16px 26px;}
  .nt-backbtn{display:inline-flex;align-items:center;gap:6px;background:none;border:none;font-family:inherit;font-weight:700;font-size:13px;color:var(--foreground);cursor:pointer;padding:6px 0;margin-bottom:6px;}
}

`;

function NotesPage() {
  const { userId, ready } = useAuth();

  if (ready && !userId) {
    return (
      <AppShell current="notes">
        <style dangerouslySetInnerHTML={{ __html: SAVED_CSS }} />
        <div className="sv-shell">
          <h1 className="sv-h1">Notes</h1>
          <p className="sv-sub">Every workspace document you create, in one place.</p>
          <SignGate />
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell current="notes">
      <style dangerouslySetInnerHTML={{ __html: SAVED_CSS }} />
      <style dangerouslySetInnerHTML={{ __html: NOTES_CSS }} />
      {userId ? <NotesLibrary userId={userId} /> : null}
    </AppShell>
  );
}

// ─── The library ────────────────────────────────────────────────────

function NotesLibrary({ userId }: { userId: string }) {
  const qc = useQueryClient();

  const docsQ = useQuery({
    queryKey: ["notes-docs-all", userId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("workspace_items" as any)
        .select("*")
        .eq("user_id", userId).eq("kind", "note")
        .order("updated_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as unknown as Doc[];
    },
  });

  const tagColorsQ = useQuery({
    queryKey: ["user-tag-colors", userId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("user_tag_colors" as any)
        .select("tag,color")
        .eq("user_id", userId);
      if (error) throw error;
      const map: Record<string, string> = {};
      for (const r of (data as any[]) || []) {
        map[normalizeTag(r.tag)] = r.color;
      }
      return map;
    },
  });
  const tagColors = tagColorsQ.data ?? {};
  const colorFor = (t: string) => tagColors[normalizeTag(t)];

  const docs = docsQ.data ?? [];

  // Build canonical tag options: normalized -> display + count.
  const tagOptions = useMemo(() => {
    const map = new Map<string, { display: string; count: number }>();
    for (const d of docs) {
      for (const t of d.tags ?? []) {
        const n = normalizeTag(t);
        if (!n) continue;
        const existing = map.get(n);
        if (existing) existing.count += 1;
        else map.set(n, { display: displayTag(t), count: 1 });
      }
    }
    return Array.from(map.entries())
      .map(([key, v]) => ({ key, display: v.display, count: v.count }))
      .sort((a, b) => a.display.localeCompare(b.display));
  }, [docs]);

  const [tagFilter, setTagFilter] = useState<string>("");
  const [search, setSearch] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [allTagsOpen, setAllTagsOpen] = useState(false);
  const allTagsRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!allTagsOpen) return;
    const onDoc = (e: MouseEvent) => {
      if (!allTagsRef.current?.contains(e.target as Node)) setAllTagsOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, [allTagsOpen]);

  const topTags = useMemo(
    () => [...tagOptions].sort((a, b) => b.count - a.count).slice(0, 6),
    [tagOptions],
  );

  const filteredDocs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return docs.filter((d) => {
      if (tagFilter && !(d.tags ?? []).some((t) => normalizeTag(t) === tagFilter)) return false;
      if (q && !(d.title || "").toLowerCase().includes(q)) return false;
      return true;
    });
  }, [docs, tagFilter, search]);

  // Pinned notes first, then the most recently edited ones (max 4 fillers).
  const railDocs = useMemo(() => {
    const pinned = docs.filter((d) => (d as any).pinned);
    const pinnedIds = new Set(pinned.map((d) => d.id));
    const recent = docs.filter((d) => !pinnedIds.has(d.id)).slice(0, 4);
    return [...pinned, ...recent];
  }, [docs]);

  const [openId, setOpenId] = useState<string | null>(null);

  // Auto-open the requested doc (deep link) on first load.
  const { doc: docParam } = Route.useSearch();
  const bootstrappedRef = useRef(false);
  useEffect(() => {
    if (bootstrappedRef.current) return;
    if (!docsQ.isSuccess) return;
    if (docs.length === 0) { bootstrappedRef.current = true; return; }
    bootstrappedRef.current = true;
    // Only a deep link opens a note; otherwise Notes lands on the list.
    if (docParam && docs.some((d) => d.id === docParam)) setOpenId(docParam);
  }, [docsQ.isSuccess, docs]);

  const openDoc = (id: string) => {
    setOpenId(id);
    if (typeof window !== "undefined" && window.innerWidth <= 900) window.scrollTo({ top: 0 });
  };
  const closePanel = () => setOpenId(null);

  const createDoc = useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase
        .from("workspace_items" as any)
        .insert({
          user_id: userId,
          devotional_entry_id: null,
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
    onSuccess: (created) => {
      qc.invalidateQueries({ queryKey: ["notes-docs-all", userId] });
      qc.invalidateQueries({ queryKey: ["workspace-items", userId] });
      if (created?.id) openDoc(created.id);
    },
  });

  const openDocObj = docs.find((d) => d.id === openId) ?? null;
  const [mode, setMode] = useState<"docs" | "todos">("docs");
  const [todoDetailEl, setTodoDetailEl] = useState<HTMLDivElement | null>(null);
  const todosRef = useRef<TodosViewHandle>(null);
  const isTodos = mode === "todos";
  const modeToggle = (cls: string) => (
    <div className={`nt-mode ${cls}`} role="tablist" aria-label="Docs or to-dos">
      <button type="button" role="tab" aria-selected={!isTodos} className={!isTodos ? "active" : ""} onClick={() => setMode("docs")}>Docs</button>
      <button type="button" role="tab" aria-selected={isTodos} className={isTodos ? "active" : ""} onClick={() => setMode("todos")}>To-dos</button>
    </div>
  );

  return (
    <div className={`nt-wrap ${openId && !isTodos ? "detail" : ""} ${isTodos ? "todos" : ""}`}>
      <div className="nt-mobilebar">
        <div className="m-title">Notes</div>
        <div className="m-actions">
          <button
            type="button"
            className="nt-iconbtn"
            aria-label="Search notes"
            onClick={() => setSearchOpen((v) => !v)}
          >
            <SearchIcon />
          </button>
          <button
            type="button"
            className="nt-iconbtn primary"
            aria-label={isTodos ? "New to-do" : "New note"}
            onClick={() => (isTodos ? todosRef.current?.focusAdd() : createDoc.mutate())}
            disabled={createDoc.isPending}
          >
            +
          </button>
        </div>
      </div>

      {modeToggle("m")}

      <div className="nt-eyebrow">Workspace · Notes</div>
      <h1 className="nt-h1">Notes</h1>
      <p className="nt-desc">
        Every document you've written across the workspace, and every to-do you've written down.
      </p>

      <div className="nt-toolbar">
        {modeToggle("")}
        {!isTodos && (
          <button className="nt-newbtn" onClick={() => createDoc.mutate()} disabled={createDoc.isPending}>
            <span aria-hidden style={{ fontSize: 16, lineHeight: 1 }}>+</span>
            {createDoc.isPending ? "Creating…" : "New note"}
          </button>
        )}
        <div className={`nt-search ${searchOpen ? "" : "hidden"}`}>
          <SearchIcon />
          <input
            placeholder={isTodos ? "Search to-dos…" : "Search by title…"}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      {isTodos ? (
        <div className="nt-split">
          <div className="nt-listcol">
            <TodosView ref={todosRef} userId={userId} search={search} detailTarget={todoDetailEl} />
          </div>
          <div className="nt-detailcol">
            <div className="nt-detailcard" ref={setTodoDetailEl} />
          </div>
        </div>
      ) : (<>
      {topTags.length > 0 && (
        <>
          <div className="nt-sectionlabel">Browse by tag</div>
          <div className="nt-chiprow">
          <div className="nt-alltags" ref={allTagsRef}>
            <button
              type="button"
              className={`nt-chip all ${tagFilter === "" ? "active" : ""} ${allTagsOpen ? "open" : ""}`}
              onClick={() => setAllTagsOpen((v) => !v)}
            >
              All tags <span className="nt-alltags-caret" aria-hidden>▾</span>
            </button>
            {allTagsOpen && (
              <div className="nt-alltags-menu">
                <button
                  type="button"
                  className={`nt-alltags-item ${tagFilter === "" ? "on" : ""}`}
                  onClick={() => { setTagFilter(""); setAllTagsOpen(false); }}
                >
                  <span className="nt-alltags-dot" />
                  All tags ({docs.length})
                </button>
                {tagOptions.map((t) => {
                  const c = tagColors[t.key];
                  return (
                    <button
                      key={t.key}
                      type="button"
                      className={`nt-alltags-item ${tagFilter === t.key ? "on" : ""}`}
                      onClick={() => { setTagFilter(tagFilter === t.key ? "" : t.key); setAllTagsOpen(false); }}
                    >
                      <span className="nt-alltags-dot" style={c ? { background: c } : undefined} />
                      {t.display} ({t.count})
                    </button>
                  );
                })}
              </div>
            )}
          </div>
            {topTags.map((t) => {
              const c = tagColors[t.key];
              return (
                <button
                  key={t.key}
                  type="button"
                  className={`nt-chip ${tagFilter === t.key ? "active" : ""}`}
                  style={c ? { background: c, color: "#181A4D", borderColor: c } : undefined}
                  onClick={() => setTagFilter(tagFilter === t.key ? "" : t.key)}
                >
                  {t.display} ({t.count})
                </button>
              );
            })}
          </div>
        </>
      )}

      <div className="nt-sectionlabel">Pinned &amp; recent</div>
      {railDocs.length === 0 ? (
        <div className="nt-railempty">Nothing pinned or written yet.</div>
      ) : (
        <div className="nt-rail">
          {railDocs.map((d) => {
            const t = (d.tags ?? [])[0];
            const c = t ? colorFor(t) : undefined;
            return (
              <button
                key={`rail-${d.id}`}
                type="button"
                className={`nt-railcard ${(d as any).pinned ? "pinned" : ""}`}
                onClick={() => openDoc(d.id)}
              >
                {t && (
                  <span className="nt-railtag" style={c ? { background: c, color: "#181A4D" } : undefined}>
                    {displayTag(t)}
                  </span>
                )}
                <div className="nt-railtitle">{d.title?.trim() || "Untitled"}</div>
                <div className="nt-raildate">
                  {(d as any).pinned ? "★ Pinned · " : ""}{formatShort(d.updated_at)}
                </div>
              </button>
            );
          })}
        </div>
      )}

      <div className="nt-split">
        <div className="nt-listcol">
          {docsQ.isLoading ? (
            <div className="nt-doc-empty">Loading…</div>
          ) : filteredDocs.length === 0 ? (
            <div className="nt-doc-empty">
              {docs.length === 0
                ? "No notes yet. Tap “New note” to start one."
                : "No notes match this filter."}
            </div>
          ) : (
            filteredDocs.map((d) => {
              const isOpen = openId === d.id;
              const preview = (d.body_text || "").replace(/\s+/g, " ").trim().slice(0, 160);
              return (
                <button
                  key={d.id}
                  className={`nt-card ${isOpen ? "open" : ""}`}
                  onClick={() => openDoc(d.id)}
                >
                  <div className="nt-cardtop">
                    <div className="nt-doc-tags">
                      {(d.tags ?? []).slice(0, 2).map((t, i) => {
                        const c = colorFor(t);
                        return (
                          <span
                            key={`${d.id}-${t}-${i}`}
                            className="nt-doc-tag"
                            style={c ? { background: c, color: "#181A4D" } : undefined}
                          >{displayTag(t)}</span>
                        );
                      })}
                    </div>
                    <span className="nt-doc-date">{formatShort(d.updated_at)}</span>
                  </div>
                  <div className="nt-doc-title">{d.title?.trim() || "Untitled"}</div>
                  {preview && <p className="nt-doc-preview">{preview}</p>}
                </button>
              );
            })
          )}
        </div>

        <div className="nt-detailcol">
          <div className="nt-detailcard">
            {openDocObj ? (
              <DocPanel
                key={openDocObj.id}
                doc={openDocObj}
                userId={userId}
                colorFor={colorFor}
                tagColors={tagColors}
                onClose={closePanel}
              />
            ) : (
              <div className="nt-panel-empty">Choose a note from the list to open it here.</div>
            )}
          </div>
        </div>
      </div>
      </>)}
    </div>
  );
}

function SearchIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.2-3.2" />
    </svg>
  );
}


// ─── Panel: title + tags + editor + save ────────────────────────────

function DocPanel({
  doc,
  userId,
  colorFor,
  tagColors,
  onClose,
}: {
  doc: Doc;
  userId: string;
  colorFor: (t: string) => string | undefined;
  tagColors: Record<string, string>;
  onClose: () => void;
}) {
  const qc = useQueryClient();
  const [title, setTitle] = useState(doc.title);
  const [tags, setTags] = useState<string[]>(doc.tags ?? []);
  const [tagDraft, setTagDraft] = useState("");
  const [savedFlash, setSavedFlash] = useState(false);
  const [hasPending, setHasPending] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState(true);
  // Every note opens straight into the full document view.
  const [focusMode, setFocusMode] = useState(true);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingRef = useRef<Record<string, unknown> | null>(null);
  const inFlightRef = useRef(false);

  useEffect(() => {
    setTitle(doc.title);
    setTags(doc.tags ?? []);
    setEditing(true);
    setFocusMode(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [doc.id]);

  // Escape leaves the document view (back to the list on phones).
  useEffect(() => {
    if (!focusMode) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") exitDoc(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [focusMode]);

  const flushSave = async () => {
    if (timerRef.current) { clearTimeout(timerRef.current); timerRef.current = null; }
    if (!pendingRef.current) return;
    if (inFlightRef.current) return;
    const patch = pendingRef.current;
    pendingRef.current = null;
    setHasPending(false);
    inFlightRef.current = true;
    setSaving(true);
    try {
      const { error } = await supabase.from("workspace_items" as any).update(patch).eq("id", doc.id);
      if (error) throw error;
      qc.setQueryData<Doc[]>(["notes-docs-all", userId], (cur) =>
        (cur ?? []).map((it) =>
          it.id === doc.id ? ({ ...it, ...patch, updated_at: new Date().toISOString() } as Doc) : it,
        ),
      );
      setSavedFlash(true);
      setTimeout(() => setSavedFlash(false), 1400);
      qc.invalidateQueries({ queryKey: ["notes-docs-all", userId], refetchType: "none" });
      qc.invalidateQueries({ queryKey: ["workspace-items", userId] });
    } catch (e) {
      pendingRef.current = { ...(patch as any), ...(pendingRef.current ?? {}) };
      setHasPending(true);
      console.error("notes save failed", e);
    } finally {
      inFlightRef.current = false;
      setSaving(false);
      if (pendingRef.current) void flushSave();
    }
  };

  const exitDoc = () => {
    if (window.matchMedia("(max-width: 900px)").matches) { void flushSave(); onClose(); }
    else setFocusMode(false);
  };

  const schedule = (patch: Record<string, unknown>) => {
    pendingRef.current = { ...(pendingRef.current ?? {}), ...patch };
    setHasPending(true);
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => { void flushSave(); }, 600);
  };

  useEffect(() => {
    const onVis = () => { if (document.visibilityState === "hidden") void flushSave(); };
    const onHide = () => { void flushSave(); };
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("pagehide", onHide);
    return () => {
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("pagehide", onHide);
      if (timerRef.current) clearTimeout(timerRef.current);
      void flushSave();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [doc.id]);

  const removeDoc = useMutation({
    mutationFn: async () => {
      const photos = await galleryPathsOfItem(doc.id);
      const { error } = await supabase.from("workspace_items" as any).delete().eq("id", doc.id);
      if (error) throw error;
      void removeUnusedPhotos(photos);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["notes-docs-all", userId] });
      qc.invalidateQueries({ queryKey: ["workspace-items", userId] });
      onClose();
    },
  });

  const addTag = (t: string) => {
    const clean = normalizeTag(t);
    if (!clean) return;
    if (tags.map(normalizeTag).includes(clean)) return;
    const next = [...tags, clean];
    setTags(next);
    schedule({ tags: next });
  };
  const removeTag = (t: string) => {
    const next = tags.filter((x) => x !== t);
    setTags(next);
    schedule({ tags: next });
  };

  const primaryTagRaw = tags[0] ?? null;
  const primaryTag = primaryTagRaw ? displayTag(primaryTagRaw) : null;
  const primaryColor = primaryTagRaw ? colorFor(primaryTagRaw) : undefined;

  return (
    <div className={`nt-panel ${focusMode ? "is-focus" : ""}`}>
      <header className="nt-panel-header">
        <div className="nt-panel-header-info">
          <button
            type="button"
            className="nt-backbtn"
            onClick={() => { void flushSave(); onClose(); }}
          >
            ← Notes
          </button>

          {primaryTag && !focusMode && (
            <div className="nt-tag-pill" style={primaryColor ? { background: primaryColor, color: "#181A4D" } : undefined}>{primaryTag}</div>
          )}
          {focusMode && editing ? (
            <input
              className="nt-p-title"
              style={{ background: "transparent", border: "none", outline: "none", width: "100%" }}
              placeholder="Untitled"
              value={title}
              onChange={(e) => { setTitle(e.target.value); schedule({ title: e.target.value }); }}
              onBlur={() => { void flushSave(); }}
            />
          ) : (
            <div className="nt-p-title">{title?.trim() || "Untitled"}</div>
          )}
          {focusMode && (
            <div className="nt-panel-tagrow" style={{ marginBottom: 0 }}>
              {tags.map((t) => {
                const c = colorFor(t);
                return (
                  <span key={t} className="nt-panel-tag" style={c ? { background: c, color: "#181A4D" } : undefined}>
                    #{displayTag(t)}
                    {editing && <button onClick={() => removeTag(t)} aria-label="Remove tag" style={c ? { color: "#181A4D" } : undefined}>×</button>}
                  </span>
                );
              })}
              {editing && (
                <TagMultiSelect
                  userId={userId}
                  guest={false}
                  selected={tags}
                  colors={tagColors}
                  onToggle={(t) => (tags.includes(t) ? removeTag(t) : addTag(t))}
                  onCreate={(t) => addTag(t)}
                  onDeleted={(t) => removeTag(t)}
                  draft={tagDraft}
                  setDraft={setTagDraft}
                />
              )}
            </div>
          )}
          <div className="nt-p-date">{formatLong(doc.updated_at)}</div>
        </div>
        <button
          type="button"
          className={`nt-edit-btn ${focusMode ? "active" : ""}`}
          onClick={() => (focusMode ? exitDoc() : setFocusMode(true))}
          title={focusMode ? "Leave focus mode" : "Read and write with the whole screen"}
        >
          {focusMode ? "Exit focus" : "Focus"}
        </button>
        <button
          type="button"
          className="nt-panel-close"
          onClick={() => { void flushSave(); onClose(); }}
          aria-label="Close panel"
        >
          ✕
        </button>
      </header>
      <div className="nt-panel-body ws-doc">
        {!focusMode && (
          <>
            {editing ? (
              <input
                className="nt-panel-title-input"
                placeholder="Untitled"
                value={title}
                onChange={(e) => { setTitle(e.target.value); schedule({ title: e.target.value }); }}
                onBlur={() => { void flushSave(); }}
              />
            ) : (
              <div className="nt-panel-title-input" style={{ cursor: "default" }}>
                {title?.trim() || "Untitled"}
              </div>
            )}

            <div className="nt-panel-tagrow">
              {tags.map((t) => {
                const c = colorFor(t);
                return (
                  <span key={t} className="nt-panel-tag" style={c ? { background: c, color: "#181A4D" } : undefined}>
                    #{displayTag(t)}
                    {editing && <button onClick={() => removeTag(t)} aria-label="Remove tag" style={c ? { color: "#181A4D" } : undefined}>×</button>}
                  </span>
                );
              })}
              {editing && (
                <TagMultiSelect
                  userId={userId}
                  guest={false}
                  selected={tags}
                  colors={tagColors}
                  onToggle={(t) => (tags.includes(t) ? removeTag(t) : addTag(t))}
                  onCreate={(t) => addTag(t)}
                  onDeleted={(t) => removeTag(t)}
                  draft={tagDraft}
                  setDraft={setTagDraft}
                />
              )}
            </div>
          </>
        )}

        <DocPages
          item={doc as any}
          userId={userId}
          focused={focusMode}
          onSave={schedule}
          onBlur={() => { void flushSave(); }}
          ignoreExternalUpdates={hasPending || saving}
        />

        <div className="nt-panel-actions">
          <button
            className="nt-panel-link del"
            onClick={() => setConfirmDelete(true)}
          >
            Delete
          </button>
          <span className="nt-panel-status">
            {saving || hasPending ? "Saving…" : savedFlash ? "Saved" : ""}
          </span>
        </div>

        <DeleteConfirmModal
          open={confirmDelete}
          title="Delete this note?"
          message="This note and everything in it will be permanently removed. This can't be undone."
          busy={removeDoc.isPending}
          onCancel={() => setConfirmDelete(false)}
          onConfirm={() => { removeDoc.mutate(); setConfirmDelete(false); }}
        />
      </div>
    </div>
  );
}
