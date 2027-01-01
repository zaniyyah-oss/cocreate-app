import { useState } from "react";
import { Moon, Sun } from "lucide-react";
import { saveThemePref, useThemePref } from "@/lib/theme";

/** Quick choices reuse the profile's existing White and Night preferences. */
export function AccountThemePicker({ userId }: { userId: string }) {
  const pref = useThemePref();
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const dark = pref === "night" || (pref === "system" && typeof window !== "undefined" && window.matchMedia("(prefers-color-scheme: dark)").matches);

  async function choose(next: "white" | "night") {
    setSaving(true);
    setFailed(false);
    try { await saveThemePref(userId, next); }
    catch { setFailed(true); }
    finally { setSaving(false); }
  }

  return (
    <div className="account-theme-picker">
      <style>{`
        .account-theme-picker{padding:8px 10px;border-bottom:1px solid var(--border);margin-bottom:4px;}
        .account-theme-picker .account-theme-row{display:flex;align-items:center;justify-content:space-between;gap:12px;}
        .account-theme-label{font:500 12px var(--font-body);color:var(--muted-foreground);}
        .account-theme-picker .account-theme-options{display:flex;gap:4px;}
        .account-theme-picker .account-theme-options button{display:inline-flex;align-items:center;justify-content:center;width:40px;min-width:40px;height:40px;min-height:40px;padding:0;border:1px solid transparent;border-radius:10px;background:transparent;color:var(--muted-foreground);cursor:pointer;}
        .account-theme-picker .account-theme-options button[aria-pressed="true"]{background:var(--muted);border-color:var(--border);color:var(--foreground);}
        .account-theme-picker .account-theme-options button:hover{background:var(--muted);color:var(--foreground);}
        .account-theme-picker .account-theme-options button:focus-visible{outline:2px solid var(--ring);outline-offset:2px;}
        .account-theme-picker .account-theme-options button:disabled{cursor:wait;opacity:.6;}
        .account-theme-picker .account-theme-options svg{width:19px;height:19px;stroke:currentColor;fill:none;stroke-width:1.8;}
        .account-theme-error{display:block;font:400 11px var(--font-body);color:var(--foreground);margin-top:6px;}
      `}</style>
      <div className="account-theme-row">
        <span className="account-theme-label">Appearance</span>
        <div className="account-theme-options" role="group" aria-label="Appearance">
          <button type="button" aria-label="Light mode" title="Light mode" aria-pressed={!dark} disabled={saving} onClick={() => void choose("white")}><Sun aria-hidden="true" /></button>
          <button type="button" aria-label="Dark mode" title="Dark mode" aria-pressed={dark} disabled={saving} onClick={() => void choose("night")}><Moon aria-hidden="true" /></button>
        </div>
      </div>
      {failed && <span className="account-theme-error" role="alert">Couldn’t save your choice. Please try again.</span>}
    </div>
  );
}