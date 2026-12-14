import { useEffect, useState } from "react";
import { useHydrated } from "@tanstack/react-router";

function readStored<T extends string>(key: string, allowed: readonly T[]): T | null {
  try {
    const value = localStorage.getItem(key) as T | null;
    return value && allowed.includes(value) ? value : null;
  } catch {
    return null;
  }
}

/** A per-device preference; every mounted reader of the same key stays in step. */
export function useStored<T extends string>(key: string, fallback: T, allowed: readonly T[]) {
  const hydrated = useHydrated();
  // Later client-side mounts can read immediately without an open/closed flash;
  // SSR and hydration still share the fallback until useHydrated turns true.
  const [v, setV] = useState<T>(() => hydrated ? (readStored(key, allowed) ?? fallback) : fallback);
  useEffect(() => {
    const stored = readStored(key, allowed);
    if (stored) setV(stored);
    const onSet = (e: Event) => {
      const d = (e as CustomEvent<{ key: string; value: T }>).detail;
      if (d?.key === key && allowed.includes(d.value)) setV(d.value);
    };
    window.addEventListener("cc:stored", onSet);
    return () => window.removeEventListener("cc:stored", onSet);
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  const set = (n: T) => {
    setV(n);
    try { localStorage.setItem(key, n); } catch { /* ignore */ }
    window.dispatchEvent(new CustomEvent("cc:stored", { detail: { key, value: n } }));
  };
  return [v, set] as const;
}
