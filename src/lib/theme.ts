import { useEffect, useSyncExternalStore } from "react";
import { supabase } from "@/integrations/supabase/client";

/** What the person picked. "system" follows the device (light → White, dark → Night). */
export type ThemePref = "white" | "offwhite" | "night" | "system";
/** What is actually painted. */
export type ThemeMode = "white" | "offwhite" | "night";

/** Skins are token sets in src/styles.css keyed by data-skin + data-mode. Add a skin here and its blocks there. */
export const SKINS = {
  default: { label: "Default", modes: ["white", "offwhite", "night"] as ThemeMode[] },
} as const;
export type SkinKey = keyof typeof SKINS;

export const DEFAULT_PREF: ThemePref = "white";
export const THEME_STORAGE_KEY = "cocreate:theme";

export const THEME_OPTIONS: { key: ThemePref; label: string; bg: string; card: string; ink: string }[] = [
  { key: "white", label: "White", bg: "#F7F8FA", card: "#FFFFFF", ink: "#181A4D" },
  { key: "offwhite", label: "Off-white", bg: "#F6F4EF", card: "#FFFFFF", ink: "#181A4D" },
  { key: "night", label: "Night", bg: "#0D0F2E", card: "#181A4D", ink: "#EEF0F8" },
];

export function isThemePref(v: unknown): v is ThemePref {
  return v === "white" || v === "offwhite" || v === "night" || v === "system";
}

export function resolveMode(pref: ThemePref | null | undefined, systemDark: boolean): ThemeMode {
  if (pref === "system") return systemDark ? "night" : "white";
  if (pref === "offwhite" || pref === "night") return pref;
  return "white";
}

/** Runs before first paint so a saved Night choice never flashes white. */
export const THEME_BOOT_SCRIPT = `(function(){try{var p=localStorage.getItem(${JSON.stringify(THEME_STORAGE_KEY)});var d=window.matchMedia&&window.matchMedia("(prefers-color-scheme: dark)").matches;var m=p==="system"?(d?"night":"white"):(p==="offwhite"||p==="night"?p:"white");var h=document.documentElement;h.setAttribute("data-skin","default");h.setAttribute("data-mode",m);}catch(e){}})();`;

let current: ThemePref = DEFAULT_PREF;
/** Bumped on every local choice so a slower profile read can't undo it. */
let choiceVersion = 0;
const listeners = new Set<() => void>();

function systemDark(): boolean {
  return typeof window !== "undefined" && !!window.matchMedia?.("(prefers-color-scheme: dark)").matches;
}

function paint(pref: ThemePref, skin: SkinKey = "default") {
  if (typeof document === "undefined") return;
  const h = document.documentElement;
  h.setAttribute("data-skin", skin);
  h.setAttribute("data-mode", resolveMode(pref, systemDark()));
}

function setLocal(pref: ThemePref, persist: boolean) {
  current = pref;
  paint(pref);
  try {
    if (persist) localStorage.setItem(THEME_STORAGE_KEY, pref);
    else localStorage.removeItem(THEME_STORAGE_KEY);
  } catch { /* storage unavailable */ }
  listeners.forEach((l) => l());
}

/** Save the choice to the signed-in person's profile and repaint immediately. */
export async function saveThemePref(userId: string, pref: ThemePref): Promise<void> {
  const prev = current;
  choiceVersion += 1;
  setLocal(pref, true);
  const { error } = await supabase.from("profiles").update({ theme_mode: pref }).eq("id", userId);
  if (error) { setLocal(prev, true); throw error; }
}

export function useThemePref(): ThemePref {
  return useSyncExternalStore(
    (cb) => { listeners.add(cb); return () => { listeners.delete(cb); }; },
    () => current,
    () => DEFAULT_PREF,
  );
}

/** Mounted once at the root: keeps the painted theme in step with the signed-in profile and the device. */
export function useThemeSync() {
  useEffect(() => {
    try {
      const stored = localStorage.getItem(THEME_STORAGE_KEY);
      if (isThemePref(stored)) { current = stored; paint(stored); listeners.forEach((l) => l()); }
    } catch { /* ignore */ }

    let cancelled = false;
    const load = async (userId: string | null) => {
      if (!userId) { setLocal(DEFAULT_PREF, false); return; }
      const startedAt = choiceVersion;
      const { data } = await supabase.from("profiles").select("theme_mode").eq("id", userId).maybeSingle();
      if (cancelled || startedAt !== choiceVersion) return;
      const pref = isThemePref(data?.theme_mode) ? data.theme_mode : DEFAULT_PREF;
      setLocal(pref, true);
    };
    void supabase.auth.getSession().then(({ data }) => load(data.session?.user.id ?? null));
    const { data: sub } = supabase.auth.onAuthStateChange((event, s) => {
      if (event === "SIGNED_IN" || event === "SIGNED_OUT" || event === "USER_UPDATED") void load(s?.user.id ?? null);
    });

    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const onSystem = () => { if (current === "system") paint(current); };
    mq.addEventListener("change", onSystem);
    return () => { cancelled = true; sub.subscription.unsubscribe(); mq.removeEventListener("change", onSystem); };
  }, []);
}
