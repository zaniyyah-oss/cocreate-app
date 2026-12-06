import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Plus, Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { DeleteConfirmModal } from "@/components/DeleteConfirmModal";
import { activeTags, normalizeTag } from "@/lib/tags";

export function TagMultiSelect({ userId, guest, selected, colors, onToggle, onCreate, onDeleted, draft, setDraft }: {
  userId: string;
  guest: boolean;
  selected: string[];
  colors: Record<string, string>;
  onToggle: (t: string) => void;
  onCreate: (t: string) => void;
  onDeleted: (t: string) => void;
  draft: string;
  setDraft: (v: string) => void;
}) {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [confirmTag, setConfirmTag] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [removed, setRemoved] = useState<string[]>([]);
  const [error, setError] = useState("");
  const allQ = useQuery({
    queryKey: ["workspace-all-tags", userId],
    enabled: !guest && !!userId && open,
    queryFn: async () => {
      const tags: string[] = [];
      // Read every document, including filed notes and studies; no 500-row cutoff.
      for (let offset = 0; ; offset += 500) {
        const { data, error } = await supabase.from("workspace_items")
          .select("tags").eq("user_id", userId).order("id").range(offset, offset + 499);
        if (error) throw error;
        for (const row of data ?? []) tags.push(...(row.tags ?? []));
        if ((data?.length ?? 0) < 500) break;
      }
      return tags;
    },
  });
  const allTags = useMemo(() => activeTags(allQ.data ?? [], selected, removed), [allQ.data, selected, removed]);
  const cleanDraft = normalizeTag(draft);
  const options = allTags.filter((tag) => tag.includes(cleanDraft));
  const canCreate = !!cleanDraft && !allTags.includes(cleanDraft);
  const create = () => {
    if (!cleanDraft) return;
    setRemoved((previous) => previous.filter((tag) => tag !== cleanDraft));
    if (canCreate) onCreate(cleanDraft);
    else if (!selected.includes(cleanDraft)) onToggle(cleanDraft);
    qc.setQueryData<string[]>(["workspace-all-tags", userId], (previous) => activeTags(previous ?? [], [cleanDraft]));
    setDraft("");
    setError("");
  };

  const deleteTagEverywhere = async () => {
    if (!confirmTag || deleting) return;
    const tag = confirmTag;
    setDeleting(true);
    setError("");
    try {
      if (!guest) {
        const { data, error } = await supabase.from("workspace_items").select("id,tags")
          .eq("user_id", userId).contains("tags", [tag]);
        if (error) throw error;
        for (const row of data ?? []) {
          const { error: updateError } = await supabase.from("workspace_items")
            .update({ tags: (row.tags ?? []).filter((value) => value !== tag) })
            .eq("user_id", userId).eq("id", row.id);
          if (updateError) throw updateError;
        }
        const { error: colorError } = await supabase.from("user_tag_colors")
          .delete().eq("user_id", userId).eq("tag", tag);
        if (colorError) throw colorError;
      }
      setRemoved((previous) => [...previous, tag]);
      qc.setQueryData<string[]>(["workspace-all-tags", userId], (previous) => (previous ?? []).filter((value) => normalizeTag(value) !== tag));
      onDeleted(tag);
      for (const key of ["workspace-items", "workspace-all-tags", "user-tag-colors", "notes-docs-all"]) {
        void qc.invalidateQueries({ queryKey: [key, userId] });
      }
      setConfirmTag(null);
    } catch {
      setError("Couldn't remove this tag. Please try again.");
      setConfirmTag(null);
      setOpen(true);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <>
      <Popover open={open} onOpenChange={(value) => { setOpen(value); if (!value) setDraft(""); }}>
        <span className="ws-tagms">
          <PopoverTrigger asChild>
            <Button type="button" variant="outline" size="sm" className="ws-tagms-btn"><Plus className="size-3" />Tag</Button>
          </PopoverTrigger>
        </span>
        <PopoverContent align="start" collisionPadding={12} className="ws-tagms-menu z-[1950] flex bg-card text-foreground w-80 max-w-[calc(100vw-24px)] flex-col gap-2 p-3" onClick={(event) => event.stopPropagation()}>
          <div className="text-sm font-semibold">Tags</div>
          <input aria-label="Search or create a tag" placeholder="Search or create a tag…" value={draft}
            className="w-full min-w-0 rounded-md border border-input bg-card px-3 py-2 text-sm text-foreground outline-none focus:ring-2 focus:ring-ring"
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => { if (event.key === "Enter" && cleanDraft) { event.preventDefault(); create(); } }} />
          {canCreate && <Button type="button" size="sm" className="h-auto min-h-9 justify-start whitespace-normal break-all text-left" onClick={create}><Plus className="size-4 shrink-0" />Create “{cleanDraft}”</Button>}
          {(error || allQ.isError) && <p role="alert" className="text-xs text-foreground">{error || "Couldn't load tags. Close and reopen to try again."}</p>}
          <div className="ws-tagms-list flex min-h-0 flex-col overflow-y-auto overscroll-contain">
            {allQ.isLoading && <p className="p-2 text-xs text-muted-foreground">Loading tags…</p>}
            {options.length === 0 && !allQ.isLoading && <p className="p-2 text-xs text-muted-foreground">{cleanDraft ? "No matching tags." : "No tags yet."}</p>}
            {options.map((tag) => (
              <div key={tag} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-1 rounded-md hover:bg-muted">
                <Button type="button" variant="ghost" aria-pressed={selected.includes(tag)} className="h-auto min-h-10 min-w-0 justify-start whitespace-normal px-2 text-left text-sm" onClick={() => onToggle(tag)}>
                  <span className="size-2.5 shrink-0 rounded-full border border-border bg-muted" style={colors[tag] ? { backgroundColor: colors[tag] } : undefined} />
                  <span className="min-w-0 flex-1 break-words">#{tag}</span>
                  {selected.includes(tag) && <Check className="size-4 shrink-0" />}
                </Button>
                <Button type="button" variant="ghost" size="icon" className="size-9 shrink-0 text-muted-foreground" title={`Delete or retire #${tag}`} aria-label={`Delete tag ${tag}`} disabled={deleting} onClick={() => { setConfirmTag(tag); setOpen(false); }}><Trash2 className="size-4" /></Button>
              </div>
            ))}
          </div>
        </PopoverContent>
      </Popover>
      <DeleteConfirmModal open={!!confirmTag} title="Remove this tag everywhere?" itemName={confirmTag ? `#${confirmTag}` : null} message="This removes the tag from your notes, studies, and tag list. Your documents and their contents stay untouched." confirmLabel="Remove tag" busy={deleting} onCancel={() => { setConfirmTag(null); setOpen(true); }} onConfirm={() => void deleteTagEverywhere()} />
    </>
  );
}
