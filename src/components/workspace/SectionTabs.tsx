import { useEffect, useRef, useState, type CSSProperties } from "react";
import { pinOffset } from "@/lib/pin-offset";
import { sectionAtReadingEdge } from "@/lib/section-position";

/** Mobile-only section tabs for the Workspace page: sticky, scroll-spied, tap to jump. */

const TABS = [
  { id: "sec-read", label: "Read", line: "var(--accent)", icon: <><path d="M12 6.5C10 5 6.5 4.6 3.5 5.6v12.6c3-1 6.5-.6 8.5.9" /><path d="M12 6.5c2-1.5 5.5-1.9 8.5-.9v12.6c-3-1-6.5-.6-8.5.9z" /></> },
  { id: "sec-pray", label: "Pray", line: "var(--sec-pray)", icon: <path d="M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7a4.3 4.3 0 0 1 7.5 2.8C19.5 15.4 12 20 12 20z" /> },
  { id: "sec-todo", label: "To-do", line: "var(--sec-todo)", icon: <><rect x="4" y="4" width="16" height="16" rx="3.5" /><path d="M8.5 12.2l2.5 2.5 4.6-5.2" /></> },
  { id: "sec-workspace", label: "Workspace", line: "var(--foreground)", icon: <><rect x="4" y="4" width="6.5" height="6.5" rx="1.5" /><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5" /><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5" /><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5" /></> },
] as const;

const CSS = `
.de-tabs,.de-tabs-mark{display:none;}
@media (max-width:899px){
  .de-tabs-mark{display:block;height:1px;margin-bottom:-1px;}
  .de-tabs{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));position:sticky;top:var(--de-tabs-top,env(safe-area-inset-top,0px));z-index:100;margin:0 -16px 14px;background:var(--background);border-bottom:1px solid var(--border);}
  .de-tabs.stuck::before{content:"";position:absolute;left:0;right:0;bottom:100%;height:var(--de-tabs-top,env(safe-area-inset-top,0px));background:var(--background);}
  .de-tabs-probe{position:fixed;top:0;left:0;width:0;height:env(safe-area-inset-top,0px);visibility:hidden;pointer-events:none;}
  .de-tabs a{position:relative;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;min-height:48px;padding:7px 2px 8px;color:var(--muted-foreground);text-decoration:none;font-family:inherit;font-size:9px;font-weight:700;line-height:1;letter-spacing:0;-webkit-tap-highlight-color:transparent;}
  .de-tabs a svg{width:15px;height:15px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round;overflow:visible;}
  .de-tabs a svg *{vector-effect:non-scaling-stroke;}
  .de-tabs a.active{color:var(--foreground);}
  .de-tabs a.active::after{content:"";position:absolute;left:0;right:0;bottom:-1px;height:2.5px;background:var(--tab-line,var(--foreground));}
  .de-tabs a:focus-visible{outline:2px solid var(--ring);outline-offset:-2px;}
}
`;

export function SectionTabs() {
  const navRef = useRef<HTMLElement | null>(null);
  const markRef = useRef<HTMLDivElement | null>(null);
  const probeRef = useRef<HTMLDivElement | null>(null);
  const [active, setActive] = useState<string>(TABS[0].id);
  const [stuck, setStuck] = useState(false);

  // Pinned state: the marker sits just above the bar and leaves the screen when the bar pins.
  useEffect(() => {
    const mark = markRef.current;
    if (!mark) return;
    const io = new IntersectionObserver(([e]) => { if (e) setStuck(!e.isIntersecting && e.boundingClientRect.top < 60); });
    io.observe(mark);
    return () => io.disconnect();
  }, []);

  // Where the bar pins. A phone that already keeps the page below its status bar
  // must not get the safe-area inset a second time (that left a tall empty strip).
  useEffect(() => {
    const nav = navRef.current;
    const probe = probeRef.current;
    if (!nav || !probe) return;
    const measure = () => {
      nav.style.setProperty("--de-tabs-top", `${pinOffset(probe.offsetHeight, window.screen.height, window.innerHeight)}px`);
    };
    measure();
    window.addEventListener("resize", measure);
    window.addEventListener("orientationchange", measure);
    return () => { window.removeEventListener("resize", measure); window.removeEventListener("orientationchange", measure); };
  }, []);

  // Track the actual reading edge, not the first intersection in a broad band.
  useEffect(() => {
    const nav = navRef.current;
    if (!nav) return;
    let frame = 0;
    const measure = () => {
      frame = 0;
      if (!nav.offsetHeight) return; // hidden on desktop
      const edge = nav.getBoundingClientRect().bottom + 12;
      const sections = TABS.flatMap((tab) => {
        const el = document.getElementById(tab.id);
        return el ? [{ id: tab.id, bottom: el.getBoundingClientRect().bottom }] : [];
      });
      const next = sectionAtReadingEdge(sections, edge);
      if (next) setActive(next);
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(measure); };
    schedule();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    const ro = new ResizeObserver(schedule);
    ro.observe(nav);
    const content = nav.closest(".de-shell-inner");
    if (content) ro.observe(content);
    for (const tab of TABS) {
      const el = document.getElementById(tab.id);
      if (el) ro.observe(el);
    }
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      ro.disconnect();
    };
  }, []);

  const jump = (id: string) => {
    const el = document.getElementById(id);
    const nav = navRef.current;
    if (!el || !nav) return;
    setActive(id);
    const safe = parseFloat(getComputedStyle(nav).top) || 0;
    const y = el.getBoundingClientRect().top + window.scrollY - nav.offsetHeight - safe - 10;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top: Math.max(0, y), behavior: calm ? "auto" : "smooth" });
  };

  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: CSS }} />
      <div ref={markRef} className="de-tabs-mark" aria-hidden="true" />
      <div ref={probeRef} className="de-tabs-probe" aria-hidden="true" />
      <nav ref={navRef} className={`de-tabs${stuck ? " stuck" : ""}`} aria-label="Workspace sections">
        {TABS.map((t) => (
          <a
            key={t.id}
            href={`#${t.id}`}
            className={active === t.id ? "active" : ""}
            aria-current={active === t.id ? "true" : undefined}
            style={{ "--tab-line": t.line } as CSSProperties}
            onClick={(e) => { e.preventDefault(); jump(t.id); }}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">{t.icon}</svg>
            {t.label}
          </a>
        ))}
      </nav>
    </>
  );
}
