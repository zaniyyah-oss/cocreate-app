import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { BAR_START, nextBarState } from "@/lib/hide-on-scroll";
import { pinOffset } from "@/lib/pin-offset";

/**
 * The one top bar for every focus view: tabs on the left, close on the right,
 * in a single slim row below the status bar.
 * It slides away on scroll down and returns on any scroll up; the status-bar
 * strip stays covered either way. `--fb-off` (set on the parent) tells sticky
 * neighbours how much of the top is currently taken.
 */
const CSS = `
.fb{position:sticky;top:0;z-index:120;pointer-events:none;}
.fb-probe{position:fixed;top:0;left:0;width:0;height:env(safe-area-inset-top,0px);visibility:hidden;pointer-events:none;}
.fb-safe{position:relative;z-index:1;height:var(--fb-safe,env(safe-area-inset-top,0px));background:color-mix(in srgb,var(--fb-bg,var(--background)) 78%,transparent);backdrop-filter:blur(18px) saturate(150%);}
.fb-row{pointer-events:auto;background:var(--fb-bg,var(--background));padding:16px 16px 10px;transition:transform 180ms ease,visibility 0s;}
.fb-inner{display:flex;align-items:center;justify-content:space-between;gap:12px;max-width:var(--fb-max,none);margin:0 auto;}
.fb.is-hidden .fb-row{transform:translateY(calc(-100% - var(--fb-safe,env(safe-area-inset-top,0px))));visibility:hidden;transition:transform 180ms ease,visibility 0s 180ms;}
.fb-close{flex:none;display:inline-flex;align-items:center;justify-content:center;width:44px;height:44px;border-radius:999px;border:0;background:transparent;color:var(--foreground);text-decoration:none;cursor:pointer;}
.fb-close:hover{background:var(--muted);}
.fb-close:focus-visible{outline:2px solid var(--ring);outline-offset:2px;}
.fb-left{display:flex;align-items:center;justify-content:flex-start;min-width:0;flex:0 1 auto;}
@media (prefers-reduced-motion:reduce){.fb-row,.fb.is-hidden .fb-row{transition:none;}}
`;

function scrollParent(el: HTMLElement): HTMLElement | Window {
  let p = el.parentElement;
  while (p && p !== document.body && p !== document.documentElement) {
    const oy = getComputedStyle(p).overflowY;
    if (oy === "auto" || oy === "scroll") return p;
    p = p.parentElement;
  }
  return window;
}

export function FocusBar({
  close,
  left,
  slotRef,
  pinned = false,
  maxWidth,
}: {
  /** The icon-only close control; give it className="fb-close" and an accessible name. */
  close: ReactNode;
  left?: ReactNode;
  /** Receives the left-hand slot so a child further down can portal its tabs button in. */
  slotRef?: (el: HTMLElement | null) => void;
  /** Keep the bar on screen (e.g. while its menu is open). */
  pinned?: boolean;
  maxWidth?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const safeRef = useRef<HTMLDivElement>(null);
  const probeRef = useRef<HTMLDivElement>(null);
  const [scrolledAway, setScrolledAway] = useState(false);
  const hidden = scrolledAway && !pinned;

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const scroller = scrollParent(el);
    let state = BAR_START;
    // Using the bar can reflow the page (opening the tabs panel); that scroll must not hide it.
    let holdUntil = 0;
    const hold = () => { holdUntil = performance.now() + 400; };
    const onScroll = () => {
      const y = scroller === window ? window.scrollY : (scroller as HTMLElement).scrollTop;
      state = performance.now() < holdUntil ? { hidden: false, anchor: y, last: y } : nextBarState(state, y);
      setScrolledAway(state.hidden);
    };
    scroller.addEventListener("scroll", onScroll, { passive: true });
    el.addEventListener("pointerdown", hold);
    el.addEventListener("keydown", hold);
    return () => {
      scroller.removeEventListener("scroll", onScroll);
      el.removeEventListener("pointerdown", hold);
      el.removeEventListener("keydown", hold);
    };
  }, []);

  // Status-bar strip: only as tall as the part of the page drawn under the status bar.
  useEffect(() => {
    const el = ref.current;
    const probe = probeRef.current;
    if (!el || !probe) return;
    const set = () => el.style.setProperty("--fb-safe", `${pinOffset(probe.offsetHeight, window.screen.height, window.innerHeight)}px`);
    set();
    window.addEventListener("resize", set);
    return () => window.removeEventListener("resize", set);
  }, []);

  // Tell sticky neighbours (toolbar, tabs panel) how much of the top is taken.
  useEffect(() => {
    const el = ref.current;
    const parent = el?.parentElement;
    if (!el || !parent) return;
    const measure = () => {
      const safe = safeRef.current?.offsetHeight ?? 0;
      parent.style.setProperty("--fb-off", `${hidden ? safe : el.offsetHeight}px`);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => { ro.disconnect(); parent.style.removeProperty("--fb-off"); };
  }, [hidden]);

  return (
    <div ref={ref} className={`fb${hidden ? " is-hidden" : ""}`} data-focus-bar>
      <style dangerouslySetInnerHTML={{ __html: CSS }} />
      <div ref={probeRef} className="fb-probe" aria-hidden="true" />
      <div ref={safeRef} className="fb-safe" aria-hidden="true" />
      <div className="fb-row">
        <div className="fb-inner" style={maxWidth ? ({ "--fb-max": `${maxWidth}px` } as CSSProperties) : undefined}>
          <div className="fb-left" ref={slotRef}>{left}</div>
          {close}
        </div>
      </div>
    </div>
  );
}

export function FocusCloseIcon() {
  return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18" /></svg>;
}
