import { useRef, useState } from "react";

const CSS = `
.gh-row{display:flex;align-items:flex-start;gap:10px;width:100%;padding:6px 2px;border:none;background:transparent;text-align:left;cursor:text;border-radius:8px;font-family:var(--font-body);font-size:14px;line-height:1.45;}
.gh-box{flex-shrink:0;width:18px;height:18px;margin-top:2px;box-sizing:border-box;border:1.5px dashed var(--muted-foreground);border-radius:5px;opacity:0.7;}
.gh-text{flex:1;min-width:0;color:var(--muted-foreground);font-style:italic;overflow-wrap:anywhere;}
.gh-row.on .gh-box{border-style:solid;opacity:1;}
.gh-input{flex:1;min-width:0;border:none;background:transparent;outline:none;padding:0;font-family:var(--font-body);font-size:14px;line-height:1.45;color:var(--foreground);}
.gh-input::placeholder{color:var(--muted-foreground);font-style:italic;opacity:1;}
`;

/**
 * A list's "add" row drawn as a faded list item: dashed checkbox + italic hint.
 * Tapping it turns it into a real input in place. Enter adds the item and keeps
 * a fresh row ready; Escape, or leaving it empty, puts the ghost back.
 */
export function GhostRow({ label, ariaLabel, onAdd }: {
  label: string;
  ariaLabel: string;
  onAdd: (text: string) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const cancelled = useRef(false);

  const commit = () => {
    const t = draft.trim();
    if (!t) return false;
    onAdd(t);
    setDraft("");
    return true;
  };

  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: CSS }} />
      {editing ? (
        <div className="gh-row on">
          <span className="gh-box" aria-hidden="true" />
          <input
            className="gh-input"
            autoFocus
            aria-label={ariaLabel}
            placeholder={label}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") { e.preventDefault(); commit(); }
              else if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); cancelled.current = true; setDraft(""); setEditing(false); }
            }}
            onBlur={() => {
              if (cancelled.current) { cancelled.current = false; return; }
              commit();
              setEditing(false);
            }}
          />
        </div>
      ) : (
        <button type="button" className="gh-row" aria-label={ariaLabel} onClick={() => setEditing(true)}>
          <span className="gh-box" aria-hidden="true" />
          <span className="gh-text">{label}</span>
        </button>
      )}
    </>
  );
}
