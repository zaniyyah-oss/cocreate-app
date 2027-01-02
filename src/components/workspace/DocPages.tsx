import { collectGalleryPaths } from "@/lib/gallery";
import { schedulePhotoCleanup } from "@/lib/gallery-storage";
import type React from "react";
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { WorkspaceEditor } from "./WorkspaceEditor";
import { DeleteConfirmModal } from "@/components/DeleteConfirmModal";
import { annotationIdsInJSON } from "./annotation-mark";
import { onAnnoJump, takeAnnoJump } from "@/lib/anno-jump";
import { StudyOverview } from "./StudyOverview";
import { studyOverviewPage } from "@/lib/study-overview";
import { addPage, deletePage, mirrorFields, movePage, outlineOf, pagesFromItem, type DocPage } from "@/lib/doc-pages";

const CSS = `
.dp-wrap{position:relative;}
.dp-wrap.focus{display:flex;align-items:flex-start;min-height:100vh;}
.dp-wrap.focus .dp-main{padding:20px clamp(32px,6vw,96px) 160px;max-width:1080px;margin:0 auto;box-sizing:border-box;}
.dp-wrap.focus .ws-editor-content{font-size:17px;line-height:1.75;}
@media (min-width:900px){.dp-wrap.focus .dp-main:has(.ws-editor.has-anno){max-width:1440px;padding-left:clamp(16px,2vw,48px);padding-right:clamp(16px,2vw,48px);}}
.dp-main{flex:1;min-width:0;}
/* compact peek bar */
.dp-peekrow{display:flex;align-items:center;gap:8px;margin:2px 0 6px;position:relative;z-index:80;}
.dp-peek{display:inline-flex;align-items:center;gap:7px;height:28px;padding:0 11px;border-radius:8px;border:1px solid var(--border);background:var(--card);color:var(--foreground);font-family:inherit;font-size:12.5px;font-weight:600;cursor:pointer;max-width:100%;}
.dp-anslot{margin-left:auto;display:inline-flex;align-items:center;min-width:0;}
.dp-peek:hover,.dp-peek.on{border-color:color-mix(in srgb, var(--foreground) 30%, transparent);box-shadow:0 2px 8px rgba(24,26,77,0.08);}
.dp-peek .nm{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:220px;}
.dp-peek .ct{color:color-mix(in srgb, var(--foreground) 50%, transparent);font-weight:500;}
.dp-pop{position:absolute;top:calc(100% + 6px);left:0;z-index:230;width:min(320px,calc(100vw - 32px));max-height:min(420px,60vh);overflow:auto;background:var(--card);border:1px solid var(--border);border-radius:12px;box-shadow:0 12px 32px rgba(24,26,77,0.16);padding:10px;}
@media (max-width:719px){.dp-pop{position:fixed;top:auto;bottom:0;left:0;right:0;width:auto;max-height:70vh;border-radius:16px 16px 0 0;padding:14px 14px 24px;}}
/* shared tree */
.dp-head{font-family:var(--font-heading);display:flex;align-items:center;justify-content:space-between;font-size:10.5px;font-weight:700;letter-spacing:0.12em;text-transform:uppercase;color:var(--muted-foreground);padding:2px 6px 8px;}
.dp-head button{background:none;border:none;color:var(--foreground);font-size:17px;line-height:1;cursor:pointer;padding:0 4px;}
.dp-tab{position:relative;display:flex;align-items:center;gap:6px;border-radius:9px;padding:0 4px 0 8px;}
.dp-tab.sub{margin-left:16px;}
.dp-tab:hover{background:color-mix(in srgb, var(--foreground) 4%, transparent);}
.dp-tab.on{background:var(--card);box-shadow:0 1px 6px rgba(24,26,77,0.10);border:1px solid var(--border);}
.dp-tab .ic{color:color-mix(in srgb, var(--foreground) 50%, transparent);font-size:12px;flex-shrink:0;}
.dp-tab button.dp-name{flex:1;min-width:0;background:none;border:none;font:inherit;font-size:13.5px;font-weight:600;color:var(--foreground);text-align:left;padding:8px 0;cursor:pointer;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
.dp-tab input{flex:1;min-width:0;border:none;outline:none;background:transparent;font:inherit;font-size:13.5px;font-weight:600;color:var(--foreground);padding:8px 0;}
.dp-more{background:none;border:none;color:color-mix(in srgb, var(--foreground) 45%, transparent);cursor:pointer;padding:4px 6px;font-size:14px;line-height:1;border-radius:6px;}
.dp-more:hover{color:var(--foreground);background:color-mix(in srgb, var(--foreground) 6%, transparent);}
.dp-menu{position:absolute;top:calc(100% + 2px);right:0;z-index:240;background:var(--card);border:1px solid var(--border);border-radius:10px;box-shadow:0 8px 24px rgba(24,26,77,0.14);padding:4px;min-width:150px;display:flex;flex-direction:column;}
.dp-menu button{background:none;border:none;text-align:left;font-family:inherit;font-size:13px;color:var(--foreground);padding:7px 10px;border-radius:7px;cursor:pointer;}
.dp-menu button:hover{background:color-mix(in srgb, var(--foreground) 6%, transparent);}
.dp-menu button.del{color:var(--danger);}
.dp-menu button:disabled{opacity:.35;cursor:default;background:none;}
.dp-toc{margin:4px 0 8px 14px;border-left:2px solid var(--border);}
.dp-tab.sub + .dp-toc{margin-left:30px;}
.dp-toc button{display:block;width:100%;background:none;border:none;border-left:2px solid transparent;margin-left:-2px;text-align:left;font-family:inherit;font-size:13px;color:color-mix(in srgb, var(--foreground) 72%, transparent);padding:5px 8px;cursor:pointer;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
.dp-toc button:hover{color:var(--foreground);border-left-color:var(--foreground);}
.dp-addtab{display:block;width:100%;margin-top:10px;background:none;border:1px dashed var(--border);border-radius:9px;font-family:inherit;font-size:13px;color:color-mix(in srgb, var(--foreground) 60%, transparent);padding:8px;cursor:pointer;}
.dp-addtab:hover{color:var(--foreground);border-color:color-mix(in srgb, var(--foreground) 35%, transparent);}
/* focus sidebar */
.dp-side{position:sticky;top:var(--fb-off,0px);width:300px;flex-shrink:0;height:calc(100vh - var(--fb-off,0px));transition:top 180ms ease;overflow:auto;padding:16px 14px 24px;background:color-mix(in srgb, #f7f6f1 var(--pastel-mix), var(--card));border-right:1px solid var(--border);box-sizing:border-box;}
.dp-side.closed{width:auto;background:transparent;border-right:none;padding:16px 10px;}
.dp-collapse{background:none;border:1px solid var(--border);border-radius:7px;color:var(--foreground);cursor:pointer;width:28px;height:28px;display:inline-flex;align-items:center;justify-content:center;font-size:13px;}
.dp-collapse:hover{background:color-mix(in srgb, var(--foreground) 5%, transparent);}
@media (max-width:899px){.dp-wrap.focus{display:block;}.dp-wrap.focus .dp-main{padding:4px 18px 100px;}.dp-side{position:sticky;top:var(--fb-off,0px);z-index:80;width:auto;height:auto;max-height:70vh;border-right:none;border-bottom:1px solid var(--border);margin-bottom:14px;}.dp-side.closed{background:var(--card);padding:10px 14px;}}
@media (max-width:899px){.dp-wrap.focus .ws-editor .ws-toolbar{top:calc(var(--fb-off,0px) + var(--dp-nav-height,49px) + 8px);}}
@media (prefers-reduced-motion:reduce){.dp-side{transition:none;}}
.dp-wrap.focus .ws-editor-content :is(h1,h2,h3){scroll-margin-top:calc(var(--fb-off,0px) + 12px);}
/* pages menu in the focus top bar */
.dp-barmenu{height:40px;border-radius:999px;padding:0 14px;min-width:0;max-width:100%;font-size:13px;}
.dp-barmenu.solo{width:40px;padding:0;justify-content:center;flex:none;}
.dp-barmenu .ic{font-size:15px;line-height:1;flex:none;}
.dp-barmenu .nm{max-width:none;min-width:0;flex:0 1 auto;}
.dp-barmenu .ct{white-space:nowrap;flex:none;}
`;

export function DocPages({
  item,
  userId,
  onSave,
  onTextChange,
  onBlur,
  ignoreExternalUpdates,
  focused = false,
  header,
  annotations = true,
  menuSlot,
  onMenuPin,
  dailyCard = false,
  onAddTabReady,
}: {
  dailyCard?: boolean;
  onAddTabReady?: (add: () => void) => void;
  /** Left-hand slot of the focus top bar; when given, the tabs button lives there. */
  menuSlot?: HTMLElement | null;
  /** Asks the focus bar to stay on screen while the phone tabs panel is open. */
  onMenuPin?: (pin: boolean) => void;
  annotations?: boolean;
  header?: React.ReactNode;
  item: { id: string; body: any; body_text: string; pages?: any; kind?: string };
  userId: string;
  onSave: (patch: Record<string, unknown>) => void;
  onTextChange?: (allText: string) => void;
  onBlur?: () => void;
  ignoreExternalUpdates?: boolean;
  focused?: boolean;
}) {
  const [pages, setPages] = useState<DocPage[]>(() => pagesFromItem(item));
  const isStudy = item.kind === "study";
  const overview = isStudy ? studyOverviewPage(pages) : null;
  const displayPages = overview && !pages.some((p) => p.id === overview.id) ? [overview, ...pages] : pages;
  const [activeId, setActiveId] = useState(() => isStudy ? studyOverviewPage(pages).id : pages[0].id);
  const [menuFor, setMenuFor] = useState<string | null>(null);
  const [renaming, setRenaming] = useState<string | null>(null);
  const [confirmDel, setConfirmDel] = useState<string | null>(null);
  const [peekOpen, setPeekOpen] = useState(false);
  const [sideOpen, setSideOpen] = useState(true);
  const [outlineSection, setOutlineSection] = useState<number | null>(null);
  const [pendingJump, setPendingJump] = useState<number | null>(null);
  const [annotationJump, setAnnotationJump] = useState<string | null>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const sideRef = useRef<HTMLElement>(null);
  // Both sticky surfaces share the same scroll container. Reserve the actual
  // navigator height, including when tabs expand or text wraps on a phone.
  useEffect(() => {
    const side = sideRef.current;
    const wrap = wrapRef.current;
    if (!focused || !wrap) return;
    if (!side) { wrap.style.setProperty("--dp-nav-height", "0px"); return; }
    const measure = () => wrap.style.setProperty("--dp-nav-height", `${side.getBoundingClientRect().height}px`);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(side);
    return () => observer.disconnect();
  }, [focused, sideOpen, menuSlot]);
  const inBar = focused && !!menuSlot;
  useEffect(() => {
    if (!onMenuPin) return;
    onMenuPin(inBar && sideOpen && window.matchMedia("(max-width: 899px)").matches);
    return () => onMenuPin(false);
  }, [inBar, sideOpen]); // eslint-disable-line react-hooks/exhaustive-deps
  // On phones the tabs panel starts tucked away so the page opens on the writing.
  useEffect(() => {
    if (focused && window.matchMedia("(max-width: 899px)").matches) setSideOpen(false);
  }, [focused]);
  useEffect(() => {
    const down = (e: PointerEvent) => { if(!(e.target as Element).closest(".dp-tab")) setMenuFor(null); };
    const key = (e: KeyboardEvent) => { if(e.key === "Escape") {setMenuFor(null);setPeekOpen(false);} };
    document.addEventListener("pointerdown",down);document.addEventListener("keydown",key);
    return () => {document.removeEventListener("pointerdown",down);document.removeEventListener("keydown",key);};
  }, []);
  const pagesRef = useRef(pages);
  pagesRef.current = pages;

  const active = displayPages.find((p) => p.id === activeId) ?? displayPages[0];
  const otherAnnoIds = useMemo(() => {
    const ids = new Set<string>();
    pages.forEach((p) => { if (p.id !== activeId) annotationIdsInJSON(p.body, ids); });
    return ids;
  }, [pages, activeId]);
  const outline = useMemo(() => outlineOf(active.body), [active.body]);

  const commit = (next: DocPage[]) => {
    setPages(next);
    pagesRef.current = next;
    const m = mirrorFields(next);
    onTextChange?.(m.body_text);
    // A single untouched page stays in the classic shape.
    if (next.length === 1 && next[0].id === "main" && next[0].title === "Overview") onSave({ body: m.body, body_text: m.body_text });
    else onSave(m);
  };

  const add = (parentId: string | null) => {
    const r = addPage(pagesRef.current, parentId);
    commit(r.pages);
    setActiveId(r.id);
    setRenaming(r.id);
    setMenuFor(null);
  };

  useEffect(() => { onAddTabReady?.(() => add(null)); }, [onAddTabReady]);

  const rename = (id: string, title: string) =>
    commit(pagesRef.current.map((p) => (p.id === id ? { ...p, title: title.trim() || "Untitled page" } : p)));

  const scrollToHeading = (index: number) => {
    const hs = wrapRef.current?.querySelectorAll(".ws-editor-content h1, .ws-editor-content h2, .ws-editor-content h3");
    (hs?.[index] as HTMLElement | undefined)?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  // After switching tabs from the navigator, jump once the new page has rendered.
  useEffect(() => {
    if (pendingJump == null) return;
    const t = setTimeout(() => { scrollToHeading(pendingJump); setPendingJump(null); }, 60);
    return () => clearTimeout(t);
  }, [pendingJump, activeId]);

  const pickPage = (id: string) => { setActiveId(id); setMenuFor(null); if (!focused) setPeekOpen(false); };

  useEffect(() => {
    if (!annotationJump) return;
    let attempts = 0;
    let highlightTimer: ReturnType<typeof setTimeout> | undefined;
    const timer = setInterval(() => {
      const el = wrapRef.current?.querySelector<HTMLElement>(`[data-anno-id="${window.CSS.escape(annotationJump)}"]`);
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "center" });
        el.classList.add("study-log-target");
        highlightTimer = setTimeout(() => el.classList.remove("study-log-target"), 2400);
        clearInterval(timer);
      } else if (++attempts > 30) { clearInterval(timer); setAnnotationJump(null); }
    }, 50);
    return () => { clearInterval(timer); if (highlightTimer) clearTimeout(highlightTimer); };
  }, [annotationJump, activeId]);

  // Jump requests from the word bank ("Open →").
  useEffect(() => {
    const run = (id: string) => {
      if (id !== item.id) return;
      const anno = takeAnnoJump(item.id); if (!anno) return;
      const page = pagesRef.current.find((p) => { const ids = new Set<string>(); annotationIdsInJSON(p.body, ids); return ids.has(anno); });
      setAnnotationJump(null);
      if (page) pickPage(page.id);
      requestAnimationFrame(() => setAnnotationJump(anno));
    };
    run(item.id);
    return onAnnoJump(run);
  }, [item.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const topLevel = outline.length ? Math.min(...outline.map(h => h.level)) : 1;
  const topHeadings = outline.filter(h => h.level === topLevel);
  const selectedSection = topHeadings.some(h => h.index === outlineSection) ? outlineSection : topHeadings[0]?.index;
  const dailyOutline = <div className="dp-daily-outline"><div className="dp-head">Outline</div><div className="dp-toc">{outline.map(h => {
    const parent = [...topHeadings].reverse().find(top => top.index <= h.index)?.index;
    if (h.level > topLevel && parent !== selectedSection) return null;
    return <button key={h.index} type="button" style={{paddingLeft:8 + (h.level-topLevel)*10}} aria-expanded={h.level === topLevel ? h.index === selectedSection : undefined} onClick={() => {if(h.level === topLevel) setOutlineSection(h.index);scrollToHeading(h.index);}}>{h.level === topLevel ? (h.index === selectedSection ? "▾ " : "▸ ") : ""}{h.text}</button>;
  })}</div></div>;
  const tree = (
    <>
      <div className="dp-head">
        <span>{dailyCard ? `${displayPages.length} tabs` : `Tabs ${displayPages.length}`}</span>
        <div className="dp-head-actions">
          <button type="button" aria-label="Add tab" title="Add tab" onClick={() => add(null)}>+</button>
          {dailyCard && (
            <button
              type="button"
              className="dp-side-toggle"
              aria-label="Hide tabs and outline"
              title="Hide tabs and outline"
              aria-expanded={sideOpen}
              onClick={() => setSideOpen(false)}
            >
              <PanelLeftClose size={15} strokeWidth={1.6} aria-hidden="true" />
            </button>
          )}
        </div>
      </div>
      {displayPages.map((p) => {
        const isRoot = !p.parentId;
        const sibs = pages.filter((x) => (x.parentId ?? null) === (p.parentId ?? null));
        const idx = sibs.findIndex((x) => x.id === p.id);
        const isOn = p.id === active.id;
        return (
          <div key={p.id}>
            <div className={`dp-tab${isRoot ? "" : " sub"}${isOn ? " on" : ""}`}>
              {(!dailyCard || !isRoot) && <span className="ic">{isRoot ? "▤" : "↳"}</span>}
              {renaming === p.id ? (
                <input
                  autoFocus
                  defaultValue={p.title}
                  onFocus={(e) => e.currentTarget.select()}
                  onBlur={(e) => { rename(p.id, e.currentTarget.value); setRenaming(null); }}
                  onKeyDown={(e) => { if (e.key === "Enter" || e.key === "Escape") e.currentTarget.blur(); }}
                />
              ) : (
                <button type="button" className="dp-name" onClick={() => pickPage(p.id)} onDoubleClick={() => setRenaming(p.id)} title={p.title}>{p.title}</button>
              )}
              {pages.some((saved) => saved.id === p.id) && <button type="button" className="dp-more" aria-label="Tab options" onClick={(e) => { e.stopPropagation(); setMenuFor(menuFor === p.id ? null : p.id); }}>⋯</button>}
              {menuFor === p.id && (
                <div className="dp-menu" onClick={(e) => e.stopPropagation()}>
                  <button type="button" onClick={() => { setRenaming(p.id); setMenuFor(null); }}>Rename</button>
                  {isRoot && <button type="button" onClick={() => add(p.id)}>Add sub-page</button>}
                  <button type="button" disabled={idx <= 0} onClick={() => { commit(movePage(pagesRef.current, p.id, -1)); setMenuFor(null); }}>Move up</button>
                  <button type="button" disabled={idx >= sibs.length - 1} onClick={() => { commit(movePage(pagesRef.current, p.id, 1)); setMenuFor(null); }}>Move down</button>
                  <button type="button" className="del" disabled={pages.length <= 1} onClick={() => { setConfirmDel(p.id); setMenuFor(null); }}>Delete tab</button>
                </div>
              )}
            </div>
            {!dailyCard && isOn && outline.length > 0 && (
              <div className="dp-toc">
                {outline.map((h) => (
                  <button
                    key={h.index}
                    type="button"
                    style={{ paddingLeft: 8 + (h.level - 1) * 12 }}
                    onClick={() => { scrollToHeading(h.index); if (!focused) setPeekOpen(false); }}
                    title={h.text}
                  >{h.text}</button>
                ))}
              </div>
            )}
          </div>
        );
      })}
      {dailyCard && outline.length > 0 && dailyOutline}
      <button type="button" className="dp-addtab" onClick={() => add(null)}>+ Add tab</button>
    </>
  );

  return (
    <div
      ref={wrapRef}
      className={`dp-wrap${focused ? " focus" : ""}${dailyCard ? " daily-pages" : ""}`}
      onClick={(e) => {
        const t = e.target as HTMLElement;
        if (!t.closest(".dp-tab")) setMenuFor(null);
        if (!focused && peekOpen && !t.closest(".dp-pop") && !t.closest(".dp-peek")) setPeekOpen(false);
      }}
    >
      <style>{CSS}</style>

      {dailyCard && (
        <aside className={`dp-daily-side${sideOpen ? "" : " closed"}`} aria-label="Tabs and outline">
          {sideOpen ? tree : (
            <button
              type="button"
              className="dp-side-toggle"
              aria-label="Show tabs and outline"
              title="Show tabs and outline"
              aria-expanded={false}
              onClick={() => setSideOpen(true)}
            >
              <PanelLeftOpen size={16} strokeWidth={1.6} aria-hidden="true" />
            </button>
          )}
        </aside>
      )}
      {inBar && menuSlot && createPortal(
        <button
          type="button"
          className={`dp-peek dp-barmenu${sideOpen ? " on" : ""}${displayPages.length > 1 ? "" : " solo"}`}
          aria-label={sideOpen ? "Hide tabs panel" : "Show tabs panel"}
          aria-expanded={sideOpen}
          title={displayPages.length > 1 ? `${active.title} · ${displayPages.length} tabs` : "Tabs and outline"}
          onClick={() => setSideOpen((v) => !v)}
        >
          <span className="ic" aria-hidden="true">≡</span>
          {displayPages.length > 1 && (
            <>
              <span className="nm">{active.title}</span>
              <span className="ct">· {displayPages.length} tabs</span>
              <span className="ct" aria-hidden="true">▾</span>
            </>
          )}
        </button>,
        menuSlot,
      )}
      {inBar && sideOpen && (
        <aside ref={sideRef} className="dp-side">{tree}</aside>
      )}
      {focused && !inBar && (
        <aside ref={sideRef} className={`dp-side${sideOpen ? "" : " closed"}`}>
          <button type="button" className="dp-collapse" aria-label={sideOpen ? "Hide tabs panel" : "Show tabs panel"} onClick={() => setSideOpen((v) => !v)} style={{ marginBottom: sideOpen ? 8 : 0 }}>{sideOpen ? "⇤" : "☰"}</button>
          {sideOpen && tree}
        </aside>
      )}

      <div className="dp-main">
        {header}
        {dailyCard && <div className="dp-mobile-tabs">
          {sideOpen ? (
            <div className="dp-mobile-tree">{tree}</div>
          ) : (
            <button type="button" className="dp-mobile-reopen" aria-expanded={false} onClick={() => setSideOpen(true)}>
              <span>{displayPages.length} {displayPages.length === 1 ? "tab" : "tabs"} & outline</span>
              <PanelLeftOpen size={15} strokeWidth={1.6} aria-hidden="true" />
            </button>
          )}
        </div>}
        {!focused && !dailyCard && (
          <div className="dp-peekrow">
            <button type="button" className={`dp-peek${peekOpen ? " on" : ""}`} onClick={() => setPeekOpen((v) => !v)} aria-label="Tabs and outline">
              <span>☰</span>
              <span className="nm">{active.title}</span>
              {(displayPages.length > 1 || outline.length > 0) && <span className="ct">· {displayPages.length} {displayPages.length === 1 ? "tab" : "tabs"}</span>}
              <span className="ct">▾</span>
            </button>
            {peekOpen && <div className="dp-pop">{tree}</div>}
            <span className="dp-anslot" />
          </div>
        )}

        <WorkspaceEditor
          dailyCard={dailyCard}
          key={active.id}
          userId={userId}
          initialJSON={active.body}
          onChange={(json, text) => {
            const existing = pagesRef.current.some((p) => p.id === active.id);
            if (!existing && JSON.stringify(json) === JSON.stringify(active.body)) return;
            commit(existing ? pagesRef.current.map((p) => (p.id === active.id ? { ...p, body: json, text } : p)) : [{ ...active, body: json, text }, ...pagesRef.current]);
          }}
          onBlur={onBlur}
          ignoreExternalUpdates={ignoreExternalUpdates}
          annotationItemId={annotations ? item.id : undefined}
          otherPageAnnotationIds={otherAnnoIds}
        />
        {isStudy && annotations && active.id === overview?.id && <StudyOverview itemId={item.id} pages={pages} onJump={(pageId, id) => { setAnnotationJump(null); pickPage(pageId); requestAnimationFrame(() => setAnnotationJump(id)); }} />}
      </div>

      <DeleteConfirmModal
        open={!!confirmDel}
        title="Delete this tab?"
        message="This tab, its sub-pages, and everything written on them will be removed. This can't be undone."
        onCancel={() => setConfirmDel(null)}
        onConfirm={() => {
          const id = confirmDel;
          if (!id) return;
          const next = deletePage(pagesRef.current, id);
          // Gallery photos on the removed tab(s) lose their files once the save has landed and nothing else uses them.
          const kept = new Set(next.map((p) => p.id));
          schedulePhotoCleanup(collectGalleryPaths(pagesRef.current.filter((p) => !kept.has(p.id))), () => false);
          commit(next);
          if (!next.find((p) => p.id === activeId)) setActiveId(next[0].id);
          setConfirmDel(null);
        }}
      />
    </div>
  );
}
