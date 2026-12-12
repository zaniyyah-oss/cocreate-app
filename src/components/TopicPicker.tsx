import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";

export type TopicRow = {
  id: string;
  name: string;
  slug: string;
  display_name: string | null;
  color_key: string | null;
  sort_order?: number | null;
  created_by?: string | null;
};

// Home-page "primary" topics (surfaced first in the picker).
export const PRIMARY_TOPIC_SLUGS = [
  "identity",
  "marriage",
  "parenting",
  "ministry",
  "career",
  "business",
  "church",
];

export function useAllTopics() {
  return useQuery({
    queryKey: ["all-topics"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("topics")
        .select("id,name,slug,display_name,color_key,sort_order,created_by")
        .order("sort_order", { ascending: true })
        .order("name", { ascending: true });
      if (error) throw error;
      return (data ?? []) as TopicRow[];
    },
    staleTime: 5 * 60_000,
  });
}

function slugify(s: string) {
  return s
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

export function TopicPicker({
  value,
  onChange,
  disabled,
  compact,
  placeholder = "+ Add topic",
  iconOnly,
  propertyRow,
}: {
  value: string[];
  onChange: (next: string[]) => void;
  disabled?: boolean;
  compact?: boolean;
  placeholder?: string;
  /** Compact presentation: a single quiet icon button, no chips. */
  iconOnly?: boolean;
  propertyRow?: boolean;
}) {

  const qc = useQueryClient();
  const topicsQ = useAllTopics();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [creating, setCreating] = useState(false);
  const wrapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, [open]);

  const topics = topicsQ.data ?? [];
  const byId = useMemo(() => {
    const m = new Map<string, TopicRow>();
    topics.forEach((t) => m.set(t.id, t));
    return m;
  }, [topics]);

  const sorted = useMemo(() => {
    const primaryRank = new Map(PRIMARY_TOPIC_SLUGS.map((s, i) => [s, i]));
    return [...topics].sort((a, b) => {
      const ap = primaryRank.has(a.slug) ? (primaryRank.get(a.slug) as number) : 999;
      const bp = primaryRank.has(b.slug) ? (primaryRank.get(b.slug) as number) : 999;
      if (ap !== bp) return ap - bp;
      return (a.display_name ?? a.name).localeCompare(b.display_name ?? b.name);
    });
  }, [topics]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return sorted;
    return sorted.filter((t) =>
      (t.display_name ?? t.name).toLowerCase().includes(q) ||
      t.name.toLowerCase().includes(q) ||
      t.slug.includes(q)
    );
  }, [sorted, query]);

  const exactExists = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return sorted.some(
      (t) =>
        (t.display_name ?? t.name).toLowerCase() === q ||
        t.name.toLowerCase() === q
    );
  }, [sorted, query]);

  const toggle = (id: string) => {
    if (disabled) return;
    const next = value.includes(id) ? value.filter((x) => x !== id) : [...value, id];
    onChange(next);
  };

  const createTopic = async () => {
    const name = query.trim();
    if (!name || creating) return;
    setCreating(true);
    try {
      // Try to reuse if a matching topic already exists (case-insensitive).
      const existing = sorted.find(
        (t) => (t.display_name ?? t.name).toLowerCase() === name.toLowerCase()
      );
      if (existing) {
        toggle(existing.id);
        setQuery("");
        return;
      }
      const baseSlug = slugify(name) || `topic-${Date.now()}`;
      // Ensure slug uniqueness by appending a suffix if needed.
      let slug = baseSlug;
      for (let i = 2; sorted.some((t) => t.slug === slug); i++) slug = `${baseSlug}-${i}`;
      const { data: userRes } = await supabase.auth.getUser();
      const { data, error } = await supabase
        .from("topics")
        .insert({
          name,
          slug,
          display_name: name,
          color_key: "amber",
          sort_order: 500,
          created_by: userRes?.user?.id,
        } as any)
        .select("id,name,slug,display_name,color_key,sort_order,created_by")
        .single();
      if (error) throw error;
      qc.setQueryData<TopicRow[]>(["all-topics"], (cur) => [...(cur ?? []), data as TopicRow]);
      qc.invalidateQueries({ queryKey: ["all-topics"] });
      qc.invalidateQueries({ queryKey: ["hp-topics"] });
      onChange([...value, (data as TopicRow).id]);
      setQuery("");
    } catch (e) {
      console.error("createTopic failed", e);
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className={`tp-wrap${iconOnly ? " icon" : ""}`} ref={wrapRef}>
      <style>{`
        .tp-wrap{position:relative;display:flex;flex-wrap:wrap;gap:6px;align-items:center;}
        .tp-chip{display:inline-flex;align-items:center;gap:4px;background:#0F4A42;color:#fff;font-size:11px;font-weight:800;padding:6px 10px;border-radius:999px;letter-spacing:0.12em;text-transform:uppercase;}
        .tp-chip button{background:transparent;border:none;color:inherit;font-size:14px;line-height:1;cursor:pointer;padding:0 0 0 2px;}
        .tp-add{font-size:11px;font-weight:700;padding:5px 10px;border-radius:999px;border:1.5px dashed var(--border);background:transparent;color:var(--muted-foreground);cursor:pointer;font-family:inherit;}
        .tp-add:hover{border-color:var(--accent);color:var(--foreground);}
        .tp-add[disabled]{opacity:.5;cursor:not-allowed;}
        .tp-menu{position:absolute;top:calc(100% + 6px);left:0;z-index:200;background:var(--card);border:1.5px solid var(--border);border-radius:12px;padding:8px;min-width:240px;max-height:300px;overflow:auto;box-shadow:0 8px 24px rgba(0,0,0,.08);}
        .tp-menu input{width:100%;border:1px solid var(--border);border-radius:8px;padding:6px 8px;font-size:13px;margin-bottom:6px;font-family:inherit;}
        .tp-opt{display:flex;align-items:center;justify-content:space-between;gap:8px;width:100%;padding:8px 10px;border-radius:8px;border:none;background:transparent;cursor:pointer;font-family:inherit;font-size:13px;color:var(--foreground);text-align:left;}
        .tp-opt:hover{background:var(--background);}
        .tp-opt.on{background:color-mix(in srgb, #FFF4D6 var(--pastel-mix), var(--card));font-weight:700;}
        .tp-create{display:flex;align-items:center;gap:6px;width:100%;padding:8px 10px;border-radius:8px;border:none;background:color-mix(in srgb, #F2FBF4 var(--pastel-mix), var(--card));color:var(--teal-ink);cursor:pointer;font-family:inherit;font-size:13px;font-weight:700;margin-top:4px;}
        .tp-create:hover{background:color-mix(in srgb, #E1F5E7 var(--pastel-mix), var(--card));}
        .tp-empty{padding:8px 10px;color:var(--muted-foreground);font-size:12px;}
        .tp-icon{display:inline-flex;align-items:center;justify-content:center;width:30px;height:30px;border:none;background:transparent;border-radius:8px;color:color-mix(in srgb, var(--foreground) 45%, transparent);cursor:pointer;padding:0;}
        .tp-icon svg{width:17px;height:17px;}
        .tp-icon:hover{background:color-mix(in srgb, var(--foreground) 6%, transparent);color:var(--foreground);}
        .tp-icon.on{color:var(--foreground);}
        .tp-icon[disabled]{opacity:.4;cursor:not-allowed;}
        .tp-wrap.icon .tp-menu{right:0;left:auto;}
      `}</style>
      {!iconOnly && !propertyRow &&
        value.map((id) => {
          const t = byId.get(id);
          if (!t) return null;
          return (
            <span key={id} className="tp-chip">
              {t.display_name ?? t.name}
              {!disabled && (
                <button
                  type="button"
                  aria-label={`Remove ${t.display_name ?? t.name}`}
                  onClick={() => toggle(id)}
                >
                  ×
                </button>
              )}
            </span>
          );
        })}
      {propertyRow ? (
        <Button type="button" variant="ghost" className="doc-property-add" disabled={disabled} aria-label="Add a topic" onClick={() => setOpen((o) => !o)}>
          + Topic
        </Button>
      ) : iconOnly ? (
        <button
          type="button"
          className={`tp-icon${value.length > 0 ? " on" : ""}`}
          disabled={disabled}
          title="Add a topic"
          aria-label="Add a topic"
          onClick={() => setOpen((o) => !o)}
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="M20.59 13.41 13.42 20.6a2 2 0 0 1-2.83 0L2 12V4a2 2 0 0 1 2-2h8l8.59 8.59a2 2 0 0 1 0 2.82z" />
            <circle cx="7.5" cy="7.5" r="1.2" />
          </svg>
        </button>
      ) : (
        <button
          type="button"
          className="tp-add"
          disabled={disabled}
          onClick={() => setOpen((o) => !o)}
        >
          {placeholder}
        </button>
      )}

      {open && (
        <div className="tp-menu" onClick={(e) => e.stopPropagation()}>
          <input
            autoFocus
            placeholder="Search or create a topic…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && query.trim() && !exactExists) {
                e.preventDefault();
                void createTopic();
              }
            }}
          />
          {filtered.length === 0 && !query.trim() && (
            <div className="tp-empty">No topics yet.</div>
          )}
          {filtered.map((t) => {
            const on = value.includes(t.id);
            return (
              <button
                key={t.id}
                type="button"
                className={`tp-opt ${on ? "on" : ""}`}
                onClick={() => toggle(t.id)}
              >
                <span>{t.display_name ?? t.name}</span>
                {on && <span style={{ color: "var(--teal-ink)" }}>✓</span>}
              </button>
            );
          })}
          {query.trim() && !exactExists && (
            <button type="button" className="tp-create" onClick={() => void createTopic()} disabled={creating}>
              + Create "{query.trim()}"
            </button>
          )}
        </div>
      )}
    </div>
  );
}
