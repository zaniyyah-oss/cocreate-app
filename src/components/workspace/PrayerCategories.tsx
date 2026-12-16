import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { normalizePrayerCategories, type SavedPrayer } from "@/lib/saved-prayers";
import { savedPrayersKey, updatePrayerCategories } from "@/lib/saved-prayers-data";

const CSS = `
.p-cat{margin-top:12px;min-width:0;font-family:var(--font-body);}
.p-cat-toggle{border:0;background:transparent;padding:4px 0;color:var(--muted-foreground);font:inherit;font-size:12px;text-align:left;cursor:pointer;overflow-wrap:anywhere;}
.p-cat-form{padding:12px;border:1px solid var(--border);border-radius:12px;background:var(--background);}
.p-cat-label{font-family:var(--font-heading);font-size:10px;font-weight:700;letter-spacing:.12em;text-transform:uppercase;color:var(--muted-foreground);margin-bottom:8px;}
.p-cat-options{display:flex;flex-wrap:wrap;gap:6px;}
.p-cat-chip{border:1px solid var(--border);border-radius:99px;background:var(--card);color:var(--foreground);font:inherit;font-size:12px;padding:6px 10px;cursor:pointer;max-width:100%;overflow-wrap:anywhere;}
.p-cat-chip[aria-pressed=true]{background:var(--sec-pray);color:var(--accent-foreground);}
.p-cat-new{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:8px;margin-top:10px;}
.p-cat-new input{width:100%;min-width:0;border:1px solid var(--border);border-radius:8px;background:var(--card);color:var(--foreground);padding:8px;font:inherit;font-size:13px;}
.p-cat-actions{display:flex;justify-content:flex-end;gap:8px;margin-top:10px;}
.p-cat-form button:disabled{opacity:.5;cursor:default;}
.p-cat-error{color:var(--foreground);font-size:12px;margin-top:8px;}
`;

/** One category editor shared by daily prayer details and the saved-prayer list. */
export function PrayerCategories({ prayer, userId, choices }: { prayer: SavedPrayer; userId: string; choices: string[] }) {
  const qc = useQueryClient();
  const [editing, setEditing] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const [custom, setCustom] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const options = normalizePrayerCategories([...choices, ...selected]);
  const addCustom = () => {
    const label = custom.trim().replace(/\s+/g, " ");
    if (!label) return;
    const existing = options.find((option) => option.toLocaleLowerCase() === label.toLocaleLowerCase());
    setSelected(normalizePrayerCategories([...selected, existing ?? label]));
    setCustom("");
  };
  const save = async () => {
    setBusy(true); setError("");
    try {
      const label = custom.trim().replace(/\s+/g, " ");
      const existing = options.find((option) => option.toLocaleLowerCase() === label.toLocaleLowerCase());
      const row = await updatePrayerCategories(prayer.id, [...selected, existing ?? label]);
      qc.setQueryData<SavedPrayer[]>(savedPrayersKey(userId), (cur) => cur?.map((item) => item.id === row.id ? row : item));
      await qc.invalidateQueries({ queryKey: savedPrayersKey(userId) });
      setEditing(false);
    } catch { setError("Couldn't save categories. Your prayer is unchanged — please try again."); }
    finally { setBusy(false); }
  };
  return <div className="p-cat">
    <style dangerouslySetInnerHTML={{ __html: CSS }} />
    {!editing ? <button type="button" className="p-cat-toggle" aria-label={`Edit categories for ${prayer.title}`} onClick={() => { setSelected(prayer.categories ?? []); setCustom(""); setError(""); setEditing(true); }}>
      {(prayer.categories ?? []).length ? `Categories · ${prayer.categories.join(" · ")}` : "+ Categories"}
    </button> : <div className="p-cat-form" role="group" aria-label={`Categories for ${prayer.title}`}>
      <div className="p-cat-label">Categories</div>
      <div className="p-cat-options">{options.map((option) => <button type="button" className="p-cat-chip" key={option} disabled={busy} aria-pressed={selected.includes(option)} onClick={() => setSelected(selected.includes(option) ? selected.filter((value) => value !== option) : [...selected, option])}>{option}</button>)}</div>
      <div className="p-cat-new"><input aria-label="New prayer category" placeholder="Your own category…" value={custom} disabled={busy} onChange={(e) => setCustom(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addCustom(); } }} /><button type="button" className="p-cat-chip" disabled={busy || !custom.trim()} onClick={addCustom}>Add</button></div>
      {error && <div className="p-cat-error" role="alert">{error}</div>}
      <div className="p-cat-actions"><button type="button" className="p-cat-chip" disabled={busy} onClick={() => setEditing(false)}>Cancel</button><button type="button" className="p-cat-chip" disabled={busy} onClick={() => { void save(); }}>{busy ? "Saving…" : "Save categories"}</button></div>
    </div>}
  </div>;
}