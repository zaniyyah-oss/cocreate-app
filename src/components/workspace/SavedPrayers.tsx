import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { DeleteConfirmModal } from "@/components/DeleteConfirmModal";
import { prayerNotesHtml, type PrayerItem } from "@/lib/prayer-list";
import { isOnDay, prayerCategoryChoices, prayerFromSaved, type SavedPrayer } from "@/lib/saved-prayers";
import { deleteSavedPrayer, savedPrayersKey, useSavedPrayers } from "@/lib/saved-prayers-data";
import { PrayerCategories } from "@/components/workspace/PrayerCategories";
import { stripHtml } from "@/components/RichTextField";

const CSS = `
.sp-btn{background:transparent;border:1px solid var(--border);color:var(--foreground);font-family:var(--font-body);font-weight:600;font-size:10.5px;letter-spacing:0.12em;text-transform:uppercase;padding:4px 9px;border-radius:99px;cursor:pointer;display:inline-flex;align-items:center;gap:6px;white-space:nowrap;flex:none;}
.sp-btn svg{width:12px;height:12px;flex:none;}
.sp-btn:hover{background:var(--muted);}
/* Heart only on phones, and wherever the Pray column is too narrow for a label beside Focus. */
@media (max-width:1439px){
  .sp-btn{width:28px;height:28px;padding:0;border:none;border-radius:8px;justify-content:center;color:var(--muted-foreground);flex:none;}
  .sp-btn .sp-lbl{display:none;}
  .sp-btn svg{width:15px;height:15px;}
  .sp-btn:hover{color:var(--foreground);}
}
@media (min-width:900px) and (max-width:1199px){.sp-btn{width:24px;margin-right:-4px;}}
.sp-ov{position:fixed;inset:0;background:rgba(24,26,77,0.4);z-index:700;}
.sp-panel{position:fixed;left:0;right:0;bottom:0;max-height:90vh;height:78vh;background:var(--card);color:var(--foreground);border-radius:20px 20px 0 0;box-shadow:0 -10px 40px rgba(0,0,0,0.2);display:flex;flex-direction:column;font-family:var(--font-body);z-index:701;}
.sp-grab{width:40px;height:5px;border-radius:99px;background:color-mix(in srgb, var(--foreground) 18%, transparent);margin:10px auto 0;flex-shrink:0;}
@media (min-width:1024px){
  .sp-panel{left:auto;top:0;bottom:0;right:0;width:480px;height:auto;max-height:none;border-radius:0;box-shadow:-10px 0 40px rgba(0,0,0,0.18);}
  .sp-grab{display:none;}
}
.sp-head{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:14px 20px 6px;flex-shrink:0;}
.sp-badge{display:inline-block;background:var(--sec-pray);color:var(--accent-foreground);font-family:var(--font-heading);font-size:10px;font-weight:700;letter-spacing:0.12em;text-transform:uppercase;padding:4px 10px;border-radius:6px;}
.sp-done{border:none;background:transparent;color:var(--foreground);font-family:var(--font-body);font-size:15px;font-weight:600;cursor:pointer;min-height:40px;padding:0 4px;}
.sp-hint{padding:0 20px 8px;font-size:12.5px;color:var(--muted-foreground);line-height:1.45;flex-shrink:0;}
.sp-filter{display:flex;align-items:center;gap:12px;padding:4px 20px 12px;font-size:12px;color:var(--muted-foreground);}
.sp-filter select{flex:1;min-width:0;background:var(--background);color:var(--foreground);border:1px solid var(--border);border-radius:9px;padding:9px;font:inherit;}
.sp-item>.p-cat{grid-column:1 / -1;margin-top:4px;}
.sp-body{flex:1;min-height:0;overflow-y:auto;padding:4px 20px calc(18px + env(safe-area-inset-bottom));}
.sp-item{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:4px 12px;align-items:start;padding:13px 0;border-bottom:1px solid var(--border);}
.sp-item:last-child{border-bottom:none;}
.sp-title{font-family:var(--font-heading);font-size:15px;font-weight:600;line-height:1.35;color:var(--foreground);overflow-wrap:anywhere;}
.sp-notes{grid-column:1;font-size:13px;line-height:1.5;color:var(--muted-foreground);white-space:pre-wrap;overflow-wrap:anywhere;max-height:4.5em;overflow:hidden;}
.sp-side{grid-row:1 / span 2;grid-column:2;display:flex;flex-direction:column;align-items:flex-end;gap:2px;}
.sp-add{border:none;border-radius:99px;background:var(--sec-pray);color:var(--accent-foreground);font-family:var(--font-body);font-size:13px;font-weight:600;padding:7px 14px;min-height:34px;cursor:pointer;white-space:nowrap;}
.sp-add[disabled]{background:transparent;color:var(--muted-foreground);cursor:default;padding-right:2px;}
.sp-rm{border:none;background:transparent;color:var(--muted-foreground);font-family:var(--font-body);font-size:12px;cursor:pointer;padding:6px 2px;min-height:30px;}
.sp-rm:hover{color:var(--foreground);text-decoration:underline;}
.sp-empty{padding:34px 8px;text-align:center;color:var(--muted-foreground);font-size:14px;line-height:1.55;}
.sp-empty svg{width:22px;height:22px;display:block;margin:0 auto 10px;opacity:0.7;}
`;

/** Outline or filled heart, shared by the Pray header button and the prayer point sheet. */
export function HeartIcon({ filled = false }: { filled?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" fill={filled ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 20.5s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.6a4.3 4.3 0 0 1 7.5 2.7c0 5.6-7.5 10.2-7.5 10.2z" />
    </svg>
  );
}

/**
 * The heart in the Pray header (beside Focus): opens the user's saved prayers
 * so one can be added to the day being viewed. Heart only on phones.
 */
export function SavedPrayersButton({ userId, items, date, onAdd, onGuestGate }: {
  userId: string;
  /** Prayer points already on the day. */
  items: PrayerItem[];
  date: string;
  onAdd: (item: PrayerItem) => void;
  onGuestGate?: () => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: CSS }} />
      <button
        type="button"
        className="sp-btn"
        aria-label="Saved prayers"
        aria-haspopup="dialog"
        onClick={() => { if (!userId) { onGuestGate?.(); return; } setOpen(true); }}
      >
        <HeartIcon />
        <span className="sp-lbl">Saved</span>
      </button>
      {open && <SavedPrayersSheet userId={userId} items={items} date={date} onAdd={onAdd} onClose={() => setOpen(false)} />}
    </>
  );
}

function SavedPrayersSheet({ userId, items, date, onAdd, onClose }: {
  userId: string;
  items: PrayerItem[];
  date: string;
  onAdd: (item: PrayerItem) => void;
  onClose: () => void;
}) {
  const qc = useQueryClient();
  const q = useSavedPrayers(userId);
  const [category, setCategory] = useState("");
  const filteredQ = useSavedPrayers(userId, category || undefined);
  const [removing, setRemoving] = useState<SavedPrayer | null>(null);
  const [busy, setBusy] = useState(false);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !document.querySelector("[data-delete-confirm-open]")) closeRef.current();
    };
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => { window.removeEventListener("keydown", onKey); document.body.style.overflow = prev; };
  }, []);

  const confirmRemove = async () => {
    if (!removing) return;
    setBusy(true);
    try {
      await deleteSavedPrayer(removing.id);
      qc.setQueryData<SavedPrayer[]>(savedPrayersKey(userId), (cur) => (cur ?? []).filter((s) => s.id !== removing.id));
      await qc.invalidateQueries({ queryKey: savedPrayersKey(userId) });
      setRemoving(null);
    } catch {
      toast.error("Couldn't remove that saved prayer. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  if (typeof document === "undefined") return null;
  const list = q.data ?? [];
  const choices = prayerCategoryChoices(list);
  const visibleList = filteredQ.data ?? [];

  return createPortal(
    <>
      <div className="sp-ov" onClick={onClose} />
      <div className="sp-panel" role="dialog" aria-label="Saved prayers">
        <div className="sp-grab" />
        <div className="sp-head">
          <span className="sp-badge">Saved prayers</span>
          <button type="button" className="sp-done" onClick={onClose}>Done</button>
        </div>
        {list.length > 0 && <div className="sp-hint">Add one to this day to pray it again.</div>}
        {list.length > 0 && <label className="sp-filter">Category<select aria-label="Filter saved prayers by category" value={category} onChange={(e) => setCategory(e.target.value)}><option value="">All prayers</option>{choices.map((choice) => <option key={choice} value={choice}>{choice}</option>)}</select></label>}
        <div className="sp-body">
          {q.isLoading || filteredQ.isLoading ? (
            <div className="sp-empty">Loading…</div>
          ) : q.isError || filteredQ.isError ? (
            <div className="sp-empty">Couldn't load your saved prayers. Close this and try again.</div>
          ) : list.length === 0 ? (
            <div className="sp-empty">
              <HeartIcon />
              Nothing saved yet. Open a prayer point and tap the heart to keep it here.
            </div>
          ) : visibleList.length === 0 ? (
            <div className="sp-empty">No saved prayers in {category} yet. Choose All prayers to add categories to your saved prayers.</div>
          ) : (
            visibleList.map((s) => {
              const on = isOnDay(s.id, items);
              return (
                <div key={s.id} className="sp-item" data-saved-id={s.id}>
                  <div className="sp-title">{s.title}</div>
                  {s.notes && <div className="sp-notes">{stripHtml(prayerNotesHtml(s.notes))}</div>}
                  <div className="sp-side">
                    <button
                      type="button"
                      className="sp-add"
                      disabled={on}
                      aria-label={on ? `${s.title} is already on this day` : `Add ${s.title} to this day`}
                      onClick={() => onAdd(prayerFromSaved(s, date, crypto.randomUUID()))}
                    >
                      {on ? "✓ Added" : "+ Add"}
                    </button>
                    <button type="button" className="sp-rm" aria-label={`Remove ${s.title} from saved prayers`} onClick={() => setRemoving(s)}>Remove</button>
                  </div>
                  <PrayerCategories prayer={s} userId={userId} choices={choices} />
                </div>
              );
            })
          )}
        </div>
      </div>
      <DeleteConfirmModal
        open={!!removing}
        title="Remove this saved prayer?"
        itemName={removing?.title ?? null}
        message="It will leave your saved prayers. Prayer points already on your days stay where they are."
        confirmLabel="Remove"
        busy={busy}
        onCancel={() => setRemoving(null)}
        onConfirm={confirmRemove}
      />
    </>,
    document.body,
  );
}
