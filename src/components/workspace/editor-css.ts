/**
 * One source of truth for how a workspace note *looks* — used by every surface
 * that renders `WorkspaceEditor`:
 *
 *  - the workspace page (Read/Pray/To-Do → workspace notes, incl. focus mode)
 *  - the Notes page detail panel
 *  - the Read page full-screen study view
 *
 * `WorkspaceEditor` injects this once into <head>, so any new surface picks up
 * the identical typography, toolbar, tables, callouts, and link cards without
 * copying rules around. Page-level <style> blocks can still layer layout
 * tweaks on top (they render later in the document).
 */
export const WORKSPACE_EDITOR_CSS = `
.ws-editor{border:none;background:transparent;position:relative;scroll-margin-top:110px;min-width:0;max-width:100%;}
.ws-toolbar{display:flex;flex-wrap:wrap;align-items:center;gap:2px;padding:6px;border:1px solid var(--border);border-radius:12px;background:var(--card);margin:0 0 12px;box-shadow:0 1px 2px rgba(32,32,28,0.04);position:relative;}
.ws-tbgroup{display:flex;align-items:center;gap:2px;position:relative;}
.ws-tbdiv{width:1px;height:20px;background:color-mix(in srgb, var(--foreground) 12%, transparent);margin:0 6px;flex-shrink:0;}
.ws-tb-btn{width:32px;height:32px;display:inline-flex;align-items:center;justify-content:center;border:none;border-radius:8px;background:transparent;color:color-mix(in srgb, var(--foreground) 60%, transparent);cursor:pointer;position:relative;transition:background .12s ease,color .12s ease;padding:0;}
.ws-tb-btn:hover{background:rgba(138,150,224,0.12);color:var(--foreground);}
.ws-tb-btn.on{background:rgba(138,150,224,0.22);color:var(--foreground);}
.ws-tb-btn svg{width:17px;height:17px;stroke:currentColor;fill:none;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round;}
.ws-tb-dd{display:inline-flex;align-items:center;gap:3px;height:32px;padding:0 8px 0 10px;border:none;border-radius:8px;background:transparent;color:color-mix(in srgb, var(--foreground) 60%, transparent);cursor:pointer;font-family:var(--font-body);font-size:13px;font-weight:500;white-space:nowrap;transition:background .12s ease,color .12s ease;}
.ws-tb-dd:hover{background:rgba(138,150,224,0.12);color:var(--foreground);}
.ws-tb-dd.on{background:rgba(138,150,224,0.22);color:var(--foreground);}
.ws-tb-dd svg{width:13px;height:13px;stroke:currentColor;fill:none;stroke-width:2;stroke-linecap:round;stroke-linejoin:round;}
.ws-mtb{position:fixed;left:0;right:auto;top:0;bottom:auto;z-index:1850;display:flex;align-items:center;gap:1px;padding:5px 8px;background:var(--card);border-top:1px solid var(--border);box-shadow:0 -6px 18px rgba(13,15,46,0.10);font-family:var(--font-body);box-sizing:border-box;}
.ws-mtb.at-edge{padding-bottom:calc(5px + env(safe-area-inset-bottom,0px));}
.ws-mtb .ws-tb-btn{width:clamp(30px,8.5vw,38px);height:36px;flex:0 1 38px;min-width:26px;color:var(--foreground);}
.ws-selection-menu.phone-bar-active{display:none!important;}
@media(max-width:899px){html:has(.ws-mtb[data-active="true"]) .app-bottomnav{display:none;} .ws-editor-content{font-size:16px;} .ws-editor-content h3{font-size:16px;} .ws-editor-content:focus{scroll-margin-bottom:72px;} }
.ws-mtb-hint{font-size:13px;color:var(--muted-foreground);margin:4px 2px 8px;}
.ws-mtb .ws-popbtn:disabled{opacity:.5;cursor:default;}
.ws-mtb-gap{flex:1;min-width:2px;}
.ws-mtb-dd{display:inline-flex;align-items:center;gap:3px;height:36px;padding:0 6px;flex:none;border:none;border-radius:8px;background:transparent;color:var(--foreground);font-family:inherit;font-size:13.5px;font-weight:700;cursor:pointer;}
.ws-mtb-dd.on{background:rgba(138,150,224,0.22);}
.ws-mtb-dd svg{width:13px;height:13px;stroke:currentColor;fill:none;stroke-width:2;stroke-linecap:round;stroke-linejoin:round;}
.ws-mtb-panel{position:absolute;left:8px;right:8px;bottom:calc(100% + 6px);max-height:min(250px,42vh);overflow-y:auto;overscroll-behavior:contain;background:var(--card);border:1px solid var(--border);border-radius:14px;box-shadow:0 -8px 28px rgba(13,15,46,0.18);padding:8px 10px 10px;}
.ws-mtb-sec{font-family:var(--font-heading);margin:8px 2px 5px;font-size:10px;font-weight:700;letter-spacing:0.12em;text-transform:uppercase;color:var(--muted-foreground);}
.ws-mtb-sec:first-child{margin-top:2px;}
.ws-mtb-row{display:flex;flex-wrap:wrap;align-items:center;gap:5px;}
.ws-mtb-row.sw{gap:9px;padding:2px;}
.ws-mtb-row.sw .ws-swatch{width:27px;height:27px;border-color:var(--border);}
.ws-mtb-col{display:flex;flex-direction:column;}
.ws-mtb-col .ws-kbd{display:none;}
.ws-mtb-chip{height:32px;padding:0 11px;border:1px solid var(--border);border-radius:8px;background:transparent;color:var(--foreground);font-family:inherit;font-size:12.5px;font-weight:600;cursor:pointer;}
.ws-mtb-chip.on{background:rgba(138,150,224,0.22);border-color:transparent;}
.ws-tb-swatchbar{position:absolute;bottom:5px;left:8px;right:8px;height:2.5px;border-radius:2px;}
.ws-popover{position:absolute;top:calc(100% + 6px);left:0;background:var(--card);border:1px solid var(--border);border-radius:10px;padding:6px;box-shadow:0 8px 24px rgba(24,26,77,0.14);display:flex;flex-wrap:wrap;gap:6px;z-index:80;min-width:220px;width:max-content;max-width:340px;}
.ws-popover-col{flex-direction:column;flex-wrap:nowrap;min-width:220px;}
.ws-popover-label{font-size:11px;color:color-mix(in srgb, var(--foreground) 35%, transparent);font-weight:600;margin:0 0 6px;width:100%;font-family:var(--font-body);}
.ws-swatch{width:22px;height:22px;border-radius:50%;cursor:pointer;padding:0;display:inline-flex;align-items:center;justify-content:center;font-size:12px;color:var(--foreground);border:2px solid transparent;}
.ws-swatch:hover{border-color:var(--border);}
.ws-quote-colors{display:flex;flex-wrap:wrap;align-items:center;gap:8px;padding:2px 4px 6px;}
.ws-color-custom{display:inline-flex;align-items:center;gap:6px;color:var(--foreground);font-family:var(--font-body);font-size:12px;font-weight:600;cursor:pointer;}
.ws-color-custom input[type="color"]{width:30px;height:28px;padding:1px;border:1px solid var(--border);border-radius:7px;background:var(--card);cursor:pointer;}
.ws-color-custom input[type="color"]:focus-visible{outline:2px solid var(--foreground);outline-offset:2px;}
.ws-popbtn{background:transparent;border:none;text-align:left;display:flex;align-items:center;gap:10px;font-family:var(--font-body);font-size:13px;font-weight:500;color:var(--foreground);padding:8px 10px;border-radius:7px;cursor:pointer;white-space:nowrap;width:100%;}
.ws-popbtn:hover{background:rgba(138,150,224,0.12);}
.ws-popbtn svg{width:16px;height:16px;stroke:currentColor;fill:none;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round;flex-shrink:0;}
.ws-popbtn .ws-poptag{font-family:var(--font-body);font-weight:700;font-size:11px;color:color-mix(in srgb, var(--foreground) 35%, transparent);margin-left:auto;}
.ws-popdiv{height:1px;background:color-mix(in srgb, var(--foreground) 10%, transparent);margin:5px 2px;}

.ws-selection-menu{z-index:1900;max-width:calc(100vw - 24px);}
.ws-bubble{display:flex;flex-wrap:wrap;max-width:calc(100vw - 24px);gap:2px;background:var(--primary);color:#fff;border-radius:8px;padding:4px;box-shadow:0 8px 24px rgba(0,0,0,0.18);}
@media (hover:none),(max-width:768px){.ws-bubble{flex-wrap:wrap;max-width:calc(100vw - 24px);}}
.ws-bb-sep{width:1px;align-self:stretch;margin:4px 3px;background:rgba(255,255,255,0.22);}
.ws-bb-anno{display:inline-flex;align-items:center;gap:6px;white-space:nowrap;}
.ws-bb-dot{width:8px;height:8px;border-radius:50%;display:inline-block;}
.ws-bb-anno .sm{display:none;}
@media (max-width:419px){.ws-bb-anno .sm{display:inline;}.ws-bb-anno .lg{display:none;}.ws-bb-btn{padding:6px 7px;}}
.ws-editor-content .ws-anno{border-radius:2px;transition:background .15s,box-shadow .15s;}
.ws-editor-content .ws-anno-note{background:color-mix(in srgb, #F2F4C7 var(--pastel-mix), var(--card));border-bottom:2px solid var(--olive);}
.ws-editor-content .ws-anno-question{background:color-mix(in srgb, #FBE3E9 var(--pastel-mix), var(--card));border-bottom:2px solid #E990A2;}
.ws-editor-content .ws-anno-word{border-bottom:2px dotted #E08F00;}
.ws-editor-content .ws-anno.is-hot{box-shadow:0 0 0 2px rgba(24,26,77,0.18);}
.ws-editor-content .ws-anno-num{display:inline-flex;align-items:center;justify-content:center;width:16px;height:16px;border-radius:50%;font-size:9.5px;font-weight:700;color:var(--foreground);line-height:1;vertical-align:super;margin:0 1px 0 2px;user-select:none;font-style:normal;text-decoration:none;}
.ws-editor-content .ws-anno-strip-host{display:block;white-space:normal;}
.ws-bb-btn{background:transparent;border:none;color:#fff;font-family:var(--font-body);font-weight:600;font-size:12.5px;padding:6px 9px;border-radius:5px;cursor:pointer;}
.ws-bb-btn:hover{background:rgba(255,255,255,0.14);}
.ws-bb-btn.on{background:var(--olive);color:var(--foreground);}

.ws-editor-content{padding:14px 0 4px;min-height:56px;outline:none;font-family:var(--font-body);font-size:14px;color:var(--foreground);line-height:1.55;scroll-margin-top:110px;}
.ws-editor-content p{margin:0 0 8px;}
.ws-editor-content p:last-child{margin-bottom:0;}
.ws-editor-content strong{font-weight:700;color:inherit;}
.ws-editor-content em{font-style:italic;}
.ws-editor-content h1{font-family:var(--font-heading);font-size:20px;font-weight:700;color:var(--foreground);margin:14px 0 6px;letter-spacing:-0.005em;}
.ws-editor-content h2{font-family:var(--font-heading);font-size:17px;font-weight:700;color:var(--foreground);margin:12px 0 6px;letter-spacing:-0.005em;}
.ws-editor-content h3{font-family:var(--font-heading);font-size:14.5px;font-weight:700;color:var(--foreground);margin:10px 0 5px;}
.ws-editor-content ul{list-style:disc outside;padding-left:18px;margin:0 0 6px;}
.ws-editor-content ol{list-style:decimal outside;padding-left:20px;margin:0 0 6px;}
.ws-editor-content ul ul,.ws-editor-content ol ul,.ws-editor-content ul ol,.ws-editor-content ol ol{padding-left:18px;margin:2px 0 2px;}
.ws-editor-content li{margin-bottom:2px;padding-left:2px;}
.ws-editor-content li::marker{color:var(--foreground);}
.ws-editor-content li > p{margin:0;}
.ws-editor-content blockquote{border-left:3px solid var(--accent);padding:2px 0 2px 12px;margin:8px 0;color:var(--muted-foreground);font-style:italic;}
.ws-editor-content mark{padding:0 2px;border-radius:3px;}
.ws-editor-content a,.ws-editor-content a.ws-link{color:var(--foreground);text-decoration:underline;}
.ws-editor-content img,.ws-editor-content img.ws-img{max-width:100%;height:auto;border-radius:8px;margin:8px 0;display:block;}
.ws-editor-content code{background:color-mix(in srgb, var(--foreground) 6%, transparent);border-radius:4px;padding:1px 5px;font-family:var(--font-body);font-size:12.5px;color:var(--foreground);}
.ws-editor-content pre{background:var(--primary);color:var(--primary-foreground);border-radius:8px;padding:12px 14px;margin:10px 0;overflow-x:auto;font-family:var(--font-body);font-size:12.5px;line-height:1.55;}
.ws-editor-content pre code{background:transparent;padding:0;color:inherit;}
.ws-editor-content p.is-editor-empty:first-child::before{content:attr(data-placeholder);color:var(--foreground);opacity:0.35;float:left;height:0;pointer-events:none;}
.ws-editor-content .ws-linkcard{display:flex;gap:12px;border:1px solid var(--border);background:var(--background);border-radius:10px;overflow:hidden;text-decoration:none;color:inherit;margin:8px 0;max-width:520px;}
.ws-editor-content .ws-linkcard:hover{background:var(--muted);}
.ws-editor-content .ws-linkcard-img{flex:0 0 96px;background-size:cover;background-position:center;background-color:var(--tint);}
.ws-editor-content .ws-linkcard-body{flex:1;padding:10px 12px;display:flex;flex-direction:column;gap:4px;min-width:0;}
.ws-editor-content .ws-linkcard-domain{font-family:var(--font-heading);font-size:10.5px;font-weight:700;letter-spacing:0.12em;text-transform:uppercase;color:var(--foreground);}
.ws-editor-content .ws-linkcard-title{font-family:var(--font-heading);font-size:13px;font-weight:700;color:var(--foreground);line-height:1.35;}
.ws-editor-content .ws-linkcard-desc{font-size:12px;color:var(--muted-foreground);line-height:1.5;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;}
.ws-editor-content .tableWrapper{width:100%;max-width:100%;min-width:0;contain:inline-size;overflow-x:auto;overscroll-behavior-x:contain;-webkit-overflow-scrolling:touch;touch-action:pan-x pan-y;}
.ws-editor-content table,.ws-editor-content .ws-table{border-collapse:collapse;margin:10px 0;width:100%;table-layout:fixed;overflow:hidden;}
.ws-editor-content table td,.ws-editor-content table th{border:1px solid color-mix(in srgb, var(--foreground) 28%, transparent);padding:6px 8px;vertical-align:top;min-width:60px;position:relative;}
.ws-editor-content table th{background:var(--muted);font-weight:700;color:var(--foreground);text-align:left;}
.ws-editor-content table .selectedCell{background:rgba(202,195,7,0.22);}
.ws-editor-content table p{margin:0;}
.ws-editor-content hr{border:none;border-top:1px solid color-mix(in srgb, var(--foreground) 25%, transparent);margin:14px 0;}
.ws-editor-content hr.ProseMirror-selectednode{border-top-color:var(--foreground);}
.ws-editor-content .ws-callout{--callout-line:var(--accent-ink);display:flex;gap:10px;background:color-mix(in srgb, #FFF4D6 var(--pastel-mix), var(--card));border:1px solid rgba(255,174,0,0.35);border-left:4px solid var(--accent);border-radius:8px;padding:10px 12px;margin:10px 0;}
.ws-editor-content .ws-callout[data-tone="teal"]{--callout-line:var(--teal-ink);background:color-mix(in srgb, #E4F1EE var(--pastel-mix), var(--card));border-color:rgba(15,74,66,0.25);border-left-color:var(--teal-ink);}
.ws-editor-content .ws-callout[data-tone="blush"]{--callout-line:var(--blush-ink);background:color-mix(in srgb, #FBE3E9 var(--pastel-mix), var(--card));border-color:rgba(233,144,162,0.35);border-left-color:#E990A2;}
.ws-editor-content .ws-callout[data-tone="lime"]{--callout-line:var(--olive-ink);background:color-mix(in srgb, #F2F4C7 var(--pastel-mix), var(--card));border-color:rgba(202,195,7,0.4);border-left-color:var(--olive);}
.ws-editor-content .ws-callout[data-tone="neutral"]{--callout-line:var(--neutral-ink);background:color-mix(in srgb, var(--muted) var(--pastel-mix), var(--card));border-color:color-mix(in srgb, var(--neutral-ink) 32%, transparent);border-left-color:var(--neutral-ink);}
.ws-editor-content .ws-callout[data-callout-style="outline"]{background:transparent;border:2px solid var(--callout-line);}
.ws-editor-content .ws-callout-emoji{font-size:18px;line-height:1.4;user-select:none;flex-shrink:0;}
.ws-editor-content .ws-callout-body{flex:1;min-width:0;}
.ws-editor-content .ws-callout-body > *:last-child{margin-bottom:0;}
.ws-editor-content .ws-toggle{display:grid;grid-template-columns:24px minmax(0,1fr);align-items:start;margin:8px 0;padding:2px 0;}
.ws-editor-content .ws-toggle-trigger{grid-column:1;width:24px;height:28px;display:flex;align-items:center;justify-content:center;border:0;border-radius:5px;background:transparent;color:var(--foreground);cursor:pointer;padding:0;}
.ws-editor-content .ws-toggle-trigger:hover{background:color-mix(in srgb, var(--foreground) 7%, transparent);}
.ws-editor-content .ws-toggle-chevron{font-family:Arial,sans-serif;font-size:23px;line-height:1;transform:rotate(90deg);transition:transform .14s ease;transform-origin:center;}
.ws-editor-content .ws-toggle[data-open="false"] .ws-toggle-chevron{transform:rotate(0deg);}
.ws-editor-content .ws-toggle-content{grid-column:2;min-width:0;}
.ws-editor-content .ws-toggle-content > :first-child{min-height:28px;margin-bottom:4px;font-weight:600;}
.ws-editor-content .ws-toggle-content > :first-child:empty::before{content:'Toggle';color:var(--foreground);opacity:.35;}
.ws-editor-content .ws-toggle[data-open="false"] .ws-toggle-content > :not(:first-child){display:none;}
.ws-editor-content .ws-toggle-content > :not(:first-child){margin-left:0;}
.ws-editor-content .ws-toggle .ws-toggle{margin-left:0;}

/* ── Document mode ────────────────────────────────────────────────────
   The reading/writing surface used whenever a note gets the whole screen:
   workspace focus mode, the Notes page panel, and the Read page study view.
   Same rhythm everywhere, just roomier than the 3-column workspace card. */
.ws-doc .ws-editor-content,
.ws-root.is-full .ws-editor-content{font-size:16px;line-height:1.75;padding-top:18px;}
.ws-doc .ws-editor-content p,
.ws-root.is-full .ws-editor-content p{margin:0 0 12px;}
.ws-doc .ws-editor-content h1,
.ws-root.is-full .ws-editor-content h1{font-family:var(--font-heading);font-size:27px;margin:24px 0 10px;}
.ws-doc .ws-editor-content h2,
.ws-root.is-full .ws-editor-content h2{font-family:var(--font-heading);font-size:22px;margin:22px 0 9px;}
.ws-doc .ws-editor-content h3,
.ws-root.is-full .ws-editor-content h3{font-family:var(--font-heading);font-size:18px;margin:18px 0 8px;}
.ws-doc .ws-editor-content ul,.ws-doc .ws-editor-content ol,
.ws-root.is-full .ws-editor-content ul,.ws-root.is-full .ws-editor-content ol{margin:0 0 12px;padding-left:24px;}
.ws-doc .ws-editor-content li,
.ws-root.is-full .ws-editor-content li{margin-bottom:5px;}
.ws-doc .ws-editor-content blockquote,
.ws-root.is-full .ws-editor-content blockquote{margin:14px 0;padding-left:16px;}
.ws-doc .ws-editor-content table th,
.ws-root.is-full .ws-editor-content table th{padding:10px 12px;}
.ws-doc .ws-editor-content table td,
.ws-root.is-full .ws-editor-content table td{padding:10px 12px;}
.ws-doc .ws-toolbar{position:sticky;top:0;z-index:60;}
.ws-popover-col:has(.ws-kbd){min-width:250px;}
.ws-popover-col:has(.ws-kbd) .ws-popover-label{white-space:normal;}
.ws-kbd{margin-left:auto;padding-left:12px;font-size:11px;color:color-mix(in srgb, var(--foreground) 42%, transparent);font-weight:500;}
.ws-editor-content ul[data-type="taskList"]{list-style:none;padding-left:2px;margin:4px 0;}
.ws-editor-content ul[data-type="taskList"] li{display:flex;align-items:flex-start;gap:8px;margin:2px 0;}
.ws-editor-content ul[data-type="taskList"] li>label{flex:0 0 auto;margin-top:0.3em;user-select:none;}
.ws-editor-content ul[data-type="taskList"] li>label input{width:16px;height:16px;accent-color:var(--foreground);cursor:pointer;margin:0;}
.ws-editor-content ul[data-type="taskList"] li>div{flex:1 1 auto;min-width:0;}
.ws-editor-content ul[data-type="taskList"] li>div>p{margin:0;}
.ws-editor-content ul[data-type="taskList"] li[data-checked="true"]>div>p{text-decoration:line-through;color:color-mix(in srgb, var(--foreground) 45%, transparent);}
.ws-editor-content ul[data-type="taskList"] ul[data-type="taskList"]{padding-left:22px;}

/* ---- Photo gallery block ---- */
.ws-editor-content .pg{margin:14px 0;position:relative;max-width:100%;min-width:0;font-family:var(--font-body);user-select:none;}
.ws-editor-content .pg.empty:not(.edit){display:none;}
.pg-box{position:relative;}
.pg.sel .pg-box{outline:2px solid color-mix(in srgb, var(--foreground) 35%, transparent);outline-offset:3px;border-radius:12px;}
.pg-track{display:grid;gap:6px;height:260px;grid-template-columns:minmax(0,1fr);grid-auto-rows:minmax(0,1fr);}
.pg.n1 .pg-track{height:280px;}
.pg.n2 .pg-track{grid-template-columns:repeat(2,minmax(0,1fr));}
.pg.n3 .pg-track{grid-template-columns:minmax(0,1.6fr) minmax(0,1fr);grid-template-rows:repeat(2,minmax(0,1fr));}
.pg.n4 .pg-track{grid-template-columns:repeat(2,minmax(0,1fr));grid-template-rows:repeat(2,minmax(0,1fr));height:280px;}
.pg.n5 .pg-track{grid-template-columns:minmax(0,2fr) minmax(0,1fr) minmax(0,1fr);grid-template-rows:repeat(2,minmax(0,1fr));height:280px;}
.pg.n3 .pg-tile:first-child,.pg.n5 .pg-tile:first-child{grid-row:span 2;}
.pg-tile{position:relative;display:block;min-width:0;min-height:0;padding:0;margin:0;border:none;border-radius:10px;overflow:hidden;background:var(--muted);cursor:zoom-in;font-family:inherit;}
.pg-tile.pend{cursor:default;}
.pg-tile:focus-visible{outline:2px solid var(--foreground);outline-offset:2px;}
.ws-editor-content .pg .pg-tile img,.pg-thumb img,.pg-capthumb img{width:100%;height:100%;max-width:none;object-fit:cover;margin:0;border-radius:0;display:block;}
.pg-load{display:block;width:100%;height:100%;background:var(--muted);}
.pg-gone{display:flex;align-items:center;justify-content:center;width:100%;height:100%;box-sizing:border-box;padding:6px;text-align:center;font-size:12px;font-weight:500;color:var(--muted-foreground);}
.pg-more{position:absolute;right:8px;bottom:8px;height:26px;padding:0 10px;display:inline-flex;align-items:center;gap:3px;border:none;border-radius:999px;background:rgba(255,255,255,0.9);box-shadow:0 1px 4px rgba(13,15,46,0.28);cursor:pointer;}
.pg-more::after{content:"";position:absolute;inset:-9px;}
.pg-more i{width:4px;height:4px;border-radius:50%;background:#181A4D;display:block;}
.pg-more:focus-visible{outline:2px solid #181A4D;outline-offset:2px;}
.pg-dots{display:none;justify-content:center;align-items:center;gap:5px;margin-top:8px;}
.pg-dots span,.pgv-dots span{width:6px;height:6px;border-radius:999px;background:color-mix(in srgb, var(--foreground) 24%, transparent);transition:width 160ms ease;}
.pg-dots span.on{width:16px;background:var(--foreground);}
.ws-editor-content .pg .pg-cap{margin:7px 2px 0;font-size:12.5px;line-height:1.4;font-style:italic;color:var(--muted-foreground);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
.ws-editor-content .pg .pg-cap.row{display:none;}
.pg-up{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;background:rgba(13,15,46,0.5);color:#fff;font-size:12px;font-weight:600;}
.pg-bar{display:block;width:62%;max-width:140px;height:4px;border-radius:999px;background:rgba(255,255,255,0.35);overflow:hidden;}
.pg-bar span{display:block;height:100%;background:#fff;border-radius:999px;transition:width 160ms linear;}
.pg-retry,.pg-skip{border:none;border-radius:999px;padding:5px 12px;font-family:inherit;font-size:12px;font-weight:700;cursor:pointer;}
.pg-retry{background:#fff;color:#181A4D;}
.pg-skip{background:transparent;color:#fff;text-decoration:underline;padding:2px 6px;font-weight:500;}
.pg-emptyrow{display:flex;align-items:center;gap:8px;}
.pg-addfirst{flex:1;height:64px;border:1.5px dashed var(--border);border-radius:10px;background:transparent;color:var(--muted-foreground);font-family:inherit;font-size:13px;font-weight:600;cursor:pointer;}
.pg-addfirst:hover{color:var(--foreground);border-color:var(--foreground);}
.pg-x{width:32px;height:32px;flex:none;border:none;border-radius:50%;background:var(--muted);color:var(--foreground);font-size:13px;cursor:pointer;}
@media (max-width:899px){
  .pg:not(.as-grid) .pg-track{display:flex;gap:7px;height:auto;overflow-x:auto;overflow-y:hidden;scroll-snap-type:x mandatory;scrollbar-width:none;overscroll-behavior-x:contain;}
  .pg:not(.as-grid) .pg-track::-webkit-scrollbar{display:none;}
  .pg:not(.as-grid) .pg-tile{flex:0 0 78%;height:clamp(150px,50vw,220px);scroll-snap-align:start;}
  .pg.n1:not(.as-grid) .pg-tile{flex-basis:100%;}
  .pg:not(.as-grid) .pg-dots{display:flex;}
  .ws-editor-content .pg:not(.as-grid) .pg-cap.row{display:block;}
  .ws-editor-content .pg:not(.as-grid) .pg-cap.all{display:none;}
  .pg.as-grid .pg-track{height:210px;}
  .pg.as-grid.n4 .pg-track,.pg.as-grid.n5 .pg-track{height:230px;}
}
.pgv{position:fixed;inset:0;z-index:3000;background:#0B0C1E;color:#fff;display:flex;flex-direction:column;font-family:var(--font-body);}
.pgv-top{position:relative;display:flex;align-items:center;justify-content:center;flex:none;min-height:52px;box-sizing:content-box;padding:calc(env(safe-area-inset-top,0px) + 6px) 12px 6px;}
.pgv-count{font-size:13px;font-weight:600;letter-spacing:0.02em;color:rgba(255,255,255,0.86);}
.pgv-x{position:absolute;right:10px;bottom:6px;width:40px;height:40px;border:none;border-radius:50%;background:rgba(255,255,255,0.14);color:#fff;font-size:16px;cursor:pointer;}
.pgv-x:focus-visible,.pgv-nav:focus-visible{outline:2px solid #fff;outline-offset:2px;}
.pgv-track{flex:1;min-height:0;display:flex;overflow-x:auto;overflow-y:hidden;scroll-snap-type:x mandatory;scrollbar-width:none;overscroll-behavior:contain;}
.pgv-track::-webkit-scrollbar{display:none;}
.pgv-slide{flex:0 0 100%;min-width:0;height:100%;display:flex;align-items:center;justify-content:center;scroll-snap-align:center;scroll-snap-stop:always;padding:0 8px;box-sizing:border-box;}
.pgv-slide img{max-width:100%;max-height:100%;object-fit:contain;border-radius:6px;display:block;}
.pgv-slide .pg-gone{color:rgba(255,255,255,0.7);}
.pgv-slide .pg-load{width:64px;height:64px;border-radius:12px;background:rgba(255,255,255,0.1);}
.pgv-foot{flex:none;padding:10px 16px calc(env(safe-area-inset-bottom,0px) + 14px);text-align:center;}
.pgv-cap{margin:0 0 10px;min-height:20px;font-size:14px;line-height:1.4;color:rgba(255,255,255,0.9);}
.pgv-dots{display:flex;justify-content:center;gap:5px;}
.pgv-dots span{background:rgba(255,255,255,0.35);}
.pgv-dots span.on{width:16px;background:#fff;}
.pgv-nav{position:absolute;top:50%;transform:translateY(-50%);width:44px;height:44px;border:none;border-radius:50%;background:rgba(255,255,255,0.14);color:#fff;font-size:24px;line-height:1;cursor:pointer;display:none;}
.pgv-nav.prev{left:14px;}
.pgv-nav.next{right:14px;}
.pgv-nav:disabled{opacity:0.3;cursor:default;}
@media (hover:hover) and (min-width:900px){.pgv-nav{display:block;}}
.pg-sheet-bg{position:fixed;inset:0;z-index:2000;background:color-mix(in srgb, #0D0F2E 35%, transparent);}
.pg-sheet-bg.pop{background:transparent;}
.pg-sheet{position:fixed;left:0;right:0;bottom:0;z-index:2001;box-sizing:border-box;background:var(--card);color:var(--foreground);border-radius:18px 18px 0 0;max-height:80vh;overflow-y:auto;overscroll-behavior:contain;padding:0 14px calc(env(safe-area-inset-bottom,0px) + 14px);box-shadow:0 -10px 30px rgba(13,15,46,0.18);font-family:var(--font-body);}
.pg-sheet.pop{left:auto;bottom:auto;width:340px;max-height:min(420px,calc(100vh - 24px));border:1px solid var(--border);border-radius:14px;padding:0 12px 12px;box-shadow:0 14px 36px rgba(13,15,46,0.18);}
.pg-sheet-head{position:sticky;top:0;z-index:2;display:flex;align-items:center;justify-content:space-between;gap:10px;margin:0;padding:14px 2px 10px;background:var(--card);}
.pg-sheet.pop .pg-sheet-head{padding-top:12px;}
.pg-sheet-head h3{font-family:var(--font-heading);margin:0;font-size:14px;font-weight:700;color:var(--foreground);}
.pg-sheet-x{width:32px;height:32px;flex:none;border:none;border-radius:50%;background:var(--muted);color:var(--foreground);font-size:15px;cursor:pointer;}
.pg-thumbs{display:flex;flex-wrap:wrap;gap:10px;margin:6px 2px 6px;}
.pg-thumb{position:relative;width:54px;height:54px;flex:none;padding:0;border:none;border-radius:9px;background:var(--muted);touch-action:none;cursor:grab;transition:transform 120ms ease;}
.pg-thumb>img,.pg-thumb>.pg-load,.pg-thumb>.pg-gone{border-radius:9px;font-size:9px;}
.pg-thumb.drag{opacity:0.65;transform:scale(1.07);cursor:grabbing;}
.pg-thumb:focus-visible{outline:2px solid var(--foreground);outline-offset:2px;}
.pg-thumb .pg-tile{width:100%;height:100%;border-radius:9px;}
.pg-thumb .pg-retry{padding:3px 7px;font-size:10px;}
.pg-thumb-x{position:absolute;top:-7px;right:-7px;width:22px;height:22px;padding:0;border:2px solid var(--card);border-radius:50%;background:var(--foreground);color:var(--card);font-size:9px;line-height:1;cursor:pointer;}
.pg-thumb-x::after{content:"";position:absolute;inset:-8px;}
.pg-thumb.add{border:1.5px dashed var(--border);background:transparent;color:var(--muted-foreground);font-size:22px;line-height:1;cursor:pointer;touch-action:auto;font-family:inherit;}
.pg-thumb.add:hover{color:var(--foreground);border-color:var(--foreground);}
.pg-hint{margin:0 4px 8px;font-size:11.5px;color:var(--muted-foreground);}
.pg-row{display:flex;align-items:center;gap:10px;width:100%;min-height:44px;padding:0 6px;border:none;border-radius:10px;background:none;color:var(--foreground);font-family:inherit;font-size:14px;font-weight:600;text-align:left;cursor:pointer;}
.pg-row:hover{background:var(--muted);}
.pg-row .t{flex:1;min-width:0;}
.pg-row .sub{flex:none;font-size:11.5px;font-weight:500;color:var(--muted-foreground);}
.pg-row.del{color:var(--danger);}
.pg-caps{margin:2px 0 6px;}
.pg-capline{display:flex;align-items:center;gap:8px;margin:0 6px 6px;}
.pg-capthumb,.pg-capkey{width:36px;height:36px;flex:none;border-radius:8px;overflow:hidden;background:var(--muted);}
.pg-capkey{display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:700;color:var(--muted-foreground);}
.pg-capline input{flex:1;min-width:0;height:38px;box-sizing:border-box;padding:0 10px;border:1px solid var(--border);border-radius:9px;background:var(--card);color:var(--foreground);font-family:inherit;font-size:14px;outline:none;}
.pg-capline input:focus{border-color:var(--foreground);}
.pg-capline input::placeholder{color:var(--muted-foreground);}
@media (max-width:899px){.pg-capline input{font-size:16px;}}
.pg-flash{position:fixed;left:50%;bottom:calc(env(safe-area-inset-bottom,0px) + 84px);transform:translateX(-50%);z-index:3100;max-width:min(92vw,420px);box-sizing:border-box;padding:10px 14px;border-radius:12px;background:var(--foreground);color:var(--background);font-family:var(--font-body);font-size:13px;font-weight:500;line-height:1.35;text-align:center;box-shadow:0 8px 24px rgba(13,15,46,0.25);}
@media (prefers-reduced-motion:reduce){.pg-dots span,.pgv-dots span,.pg-bar span,.pg-thumb{transition:none;}}
`;
