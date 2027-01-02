import { canCloseWorkspaceTab, nextWorkspaceTab } from "@/lib/workspace-tabs";
import { DAILY_WORKSPACE_CSS } from "./daily-workspace-css";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { galleryPathsOfItem, removeUnusedPhotos } from "@/lib/gallery-storage";
import { useEffect, useMemo, useRef, useState, type MutableRefObject, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useQuery, useQueryClient, useMutation } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { isPickableColor } from "@/lib/brand-palette";
import { supabase } from "@/integrations/supabase/client";
import { DeleteConfirmModal } from "@/components/DeleteConfirmModal";
import { WorkspaceEditor } from "./WorkspaceEditor";
import { DocPages } from "./DocPages";
import { FocusBar, FocusCloseIcon } from "@/components/FocusBar";
import { ExpandIcon } from "./ExpandIcon";
import { useStored } from "./DocAnnotations";
import { TagMultiSelect } from "@/components/TagMultiSelect";
import { useBibleBooks, BookTagger } from "@/components/BookTagger";
import { TopicPicker, useAllTopics } from "@/components/TopicPicker";
import { Button } from "@/components/ui/button";
import { useStudyFolders } from "./ReadStudyLog";
import { isEmptyStudy, markStudyContinued } from "@/lib/study-log";
import { syncStudyTitle } from "@/lib/study-title-cache";
import { MoveToFolderButton } from "./StudyFolders";
import { byManualOrder, saveReorder } from "@/lib/manual-order";

export type WorkspaceItem = {
  id: string;
  user_id: string;
  devotional_entry_id: string | null;
  title: string;
  body: any;
  body_text: string;
  tags: string[];
  status: "open" | "closed";
  pinned?: boolean;
  closed_at?: string | null;
  hidden_from_recent_at?: string | null;
  created_at: string;
  updated_at: string;
  kind?: "note" | "study";
  folder_id?: string | null;
  books_of_bible?: string[] | null;
  manual_order?: number | null;
};

const CSS = `
.ws-root{background:var(--card);border:1px solid var(--border);border-radius:14px;padding:20px 22px;margin-top:16px;font-family:var(--font-body);position:relative;}
.ws-head{display:flex;justify-content:space-between;align-items:flex-start;gap:14px;margin-bottom:12px;}
.ws-badge{font-family:var(--font-heading);display:inline-block;font-weight:600;font-size:11px;letter-spacing:0.12em;text-transform:uppercase;padding:5px 12px;border-radius:6px;background:var(--primary);color:var(--primary-foreground);margin-bottom:6px;}
.ws-desc{font-size:13px;color:var(--foreground);opacity:0.6;max-width:460px;margin-top:2px;line-height:1.5;}
.ws-newbtn{background:var(--primary);color:var(--primary-foreground);border:none;border-radius:999px;padding:8px 16px;font-family:var(--font-body);font-weight:600;font-size:12px;cursor:pointer;white-space:nowrap;}
.ws-newbtn:hover{background:#0F4A42;color:#F7F8FA;}

.ws-notetabs{display:flex;gap:16px;margin:4px 0 14px;border-bottom:1px solid var(--border);flex-wrap:wrap;}
.ws-notetab{background:none;border:none;padding:0 0 9px;font-family:var(--font-body);font-size:12.5px;font-weight:600;color:var(--foreground);opacity:0.5;cursor:pointer;border-bottom:2px solid transparent;margin-bottom:-1px;}
.ws-notetab:hover{opacity:0.85;}
.ws-notetab.active{opacity:1;border-bottom-color:var(--olive);}
.ws-notetab[draggable="true"]{cursor:grab;}
.ws-notetab.dragover{box-shadow:inset 2px 0 0 var(--olive);opacity:1;}

.ws-note-body{}
.ws-note-title{width:100%;border:none;background:transparent;font-family:var(--font-heading);font-weight:600;font-size:14.5px;color:var(--foreground);margin-bottom:8px;padding:0;outline:none;}
.ws-note-title::placeholder{color:var(--foreground);opacity:0.35;}
.ws-tagrow{display:flex;gap:6px;flex-wrap:wrap;align-items:center;padding:6px 22px 8px;margin:0 -22px 0;background:var(--card);position:sticky;top:58px;z-index:46;overflow:visible;}
@media (min-width:720px){.ws-tagrow{padding-right:28px;}}
@media (max-width:719px){.ws-tagrow{position:static;top:auto;padding:0 4px 8px;margin:0 0 4px;}}
.ws-root.is-full .ws-tagrow{display:none;}
.ws-tag{background:rgba(15,74,66,0.08);color:var(--teal-ink);border-radius:999px;padding:4px 11px;font-size:11px;font-weight:600;display:inline-flex;align-items:center;gap:6px;font-family:var(--font-body);position:relative;}
.ws-tag .label{cursor:pointer;user-select:none;}
.ws-tag button{background:none;border:none;color:inherit;font-size:12px;cursor:pointer;padding:0;line-height:1;opacity:0.55;}
.ws-tag button:hover{opacity:1;}
.ws-tag-pop{position:absolute;top:calc(100% + 6px);left:0;background:var(--card);border:1px solid var(--border);border-radius:12px;padding:8px;display:grid;grid-template-columns:repeat(5,20px);gap:6px;box-shadow:0 8px 24px rgba(24,26,77,0.15);z-index:80;}
.ws-tag-sw{width:20px;height:20px;border-radius:50%;border:1px solid var(--border);cursor:pointer;padding:0;}
.ws-tag-sw.reset{background:repeating-linear-gradient(45deg,var(--card),var(--card) 3px,var(--muted) 3px,var(--muted) 6px);}
.ws-tag-sw.on{outline:2px solid var(--foreground);outline-offset:1px;}
.ws-tag-input{background:transparent;border:1px dashed var(--border);color:var(--foreground);border-radius:999px;padding:4px 11px;font-size:11px;font-weight:600;font-family:var(--font-body);outline:none;width:88px;}
.ws-tag-input:focus{border-color:var(--foreground);border-style:solid;color:var(--foreground);}
.ws-tag-input::placeholder{color:var(--foreground);opacity:0.5;}

.ws-editor{border:none;background:transparent;position:relative;scroll-margin-top:110px;}
.ws-toolbar{position:sticky;top:98px;z-index:45;margin:0 0 12px;}
.ws-root.is-full .ws-toolbar{position:sticky;top:0;margin:0 0 12px;z-index:60;border-radius:0;}
@media (max-width:719px){
  .ws-toolbar{position:static;top:auto;bottom:auto;margin:0 0 14px;}
  .ws-root.is-full .ws-toolbar{position:sticky;top:0;bottom:auto;margin:0 0 14px;}
  .ws-editor-content{padding-top:12px;}
}
@media (min-width:720px) and (max-width:1180px), (hover:none), (pointer:coarse){
  .ws-toolbar{position:static;top:auto;margin:0 0 16px;}
  .ws-root.is-full .ws-toolbar{position:sticky;top:0;margin:0 0 16px;}
  .ws-editor-content{padding-top:12px;scroll-margin-top:130px;}
}

.ws-bubble{display:flex;gap:2px;background:var(--primary);color:#fff;border-radius:8px;padding:4px;box-shadow:0 8px 24px rgba(0,0,0,0.18);}
@media (hover:none),(max-width:768px){.ws-bubble{flex-wrap:wrap;max-width:calc(100vw - 24px);}}
.ws-bb-btn{background:transparent;border:none;color:#fff;font-family:var(--font-body);font-weight:600;font-size:12.5px;padding:6px 9px;border-radius:5px;cursor:pointer;}
.ws-bb-btn:hover{background:rgba(255,255,255,0.14);}
.ws-bb-btn.on{background:var(--olive);color:var(--foreground);}
.ws-editor-content{padding:14px 0 4px;min-height:56px;outline:none;font-family:var(--font-body);font-size:14px;color:var(--foreground);line-height:1.55;scroll-margin-top:110px;}
.ws-editor-content p{margin:0 0 8px;}
.ws-editor-content p:last-child{margin-bottom:0;}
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
.ws-editor-content a.ws-link{color:var(--foreground);text-decoration:underline;}
.ws-editor-content img.ws-img{max-width:100%;height:auto;border-radius:8px;margin:8px 0;display:block;}
.ws-editor-content p.is-editor-empty:first-child::before{content:attr(data-placeholder);color:var(--foreground);opacity:0.35;float:left;height:0;pointer-events:none;}
.ws-editor-content .ws-linkcard{display:flex;gap:12px;border:1px solid var(--border);background:var(--background);border-radius:10px;overflow:hidden;text-decoration:none;color:inherit;margin:8px 0;max-width:520px;}
.ws-editor-content .ws-linkcard:hover{background:var(--muted);}
.ws-editor-content .ws-linkcard-img{flex:0 0 96px;background-size:cover;background-position:center;background-color:var(--tint);}
.ws-editor-content .ws-linkcard-body{flex:1;padding:10px 12px;display:flex;flex-direction:column;gap:4px;min-width:0;}
.ws-editor-content .ws-linkcard-domain{font-family:var(--font-heading);font-size:10.5px;font-weight:700;letter-spacing:0.12em;text-transform:uppercase;color:var(--foreground);}
.ws-editor-content .ws-linkcard-title{font-family:var(--font-heading);font-size:13px;font-weight:700;color:var(--foreground);line-height:1.35;}
.ws-editor-content .ws-linkcard-desc{font-size:12px;color:var(--muted-foreground);line-height:1.5;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;}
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


.ws-note-actions{display:flex;gap:16px;margin-top:12px;align-items:center;}
.ws-linkaction{background:none;border:none;font-family:var(--font-body);font-weight:600;font-size:12px;cursor:pointer;padding:0;color:var(--foreground);}
.ws-linkaction:hover{text-decoration:underline;}
.ws-linkaction.del{color:var(--foreground);opacity:0.45;}
.ws-linkaction.del:hover{opacity:0.9;}
.ws-savestatus{font-size:10.5px;color:var(--muted-foreground);font-weight:600;margin-left:auto;}

.ws-empty-body{padding:22px 0;color:var(--muted-foreground);font-size:13px;text-align:center;}

.ws-library-strip{margin-top:16px;padding-top:14px;border-top:1px dashed var(--border);}
.ws-library-head{display:flex;justify-content:space-between;align-items:baseline;margin-bottom:10px;gap:12px;}
.ws-library-head span.lbl{font-family:var(--font-heading);font-size:11px;font-weight:600;letter-spacing:0.12em;text-transform:uppercase;color:var(--foreground);opacity:0.4;}
.ws-library-head a{font-size:12px;color:var(--foreground);font-weight:600;text-decoration:none;font-family:var(--font-body);}
.ws-library-head a:hover{text-decoration:underline;}
.ws-libgrid{display:flex;gap:20px 24px;flex-wrap:wrap;}
.ws-libitem{font-size:12.5px;color:var(--foreground);opacity:0.8;background:none;border:none;padding:0;font-family:var(--font-body);cursor:pointer;text-align:left;}
.ws-libitem:hover{opacity:1;text-decoration:underline;}
.ws-libitem b{font-weight:600;opacity:1;}
.ws-libitem .tg{opacity:0.7;font-weight:500;}
.ws-libempty{font-size:12.5px;color:var(--muted-foreground);opacity:0.7;}

/* focus mode passthrough */
.ws-root.is-full{position:fixed;inset:0;z-index:400;background:var(--card);margin:0;border:none;border-radius:0;overflow-y:auto;padding:64px 20px 80px;}
.ws-root.is-full{padding:0;}
.ws-root.is-full > .ws-note-body{max-width:none !important;width:100% !important;margin:0 !important;}
.ws-root.is-full .ws-head,.ws-root.is-full .ws-recent,.ws-root.is-full .ws-notetabs,.ws-root.is-full .ws-opencount,.ws-root.is-full .ws-studyhead,.ws-root.is-full .ws-note-actions,.ws-root.is-full .ws-library,.ws-root.is-full .ws-library-strip{display:none !important;}
.ws-root.is-full{--fb-bg:var(--card);}
.ws-root.is-full .ws-props{border-bottom:none;padding:0;margin:0 0 18px;}
.ws-root.is-full .ws-toolbar{position:sticky;top:calc(var(--fb-off,0px) + 12px);transition:top 180ms ease;z-index:60;width:fit-content;max-width:100%;margin:0 auto 22px;background:var(--card);border:1px solid var(--border);border-radius:14px;box-shadow:0 6px 20px rgba(24,26,77,0.10);padding:4px 8px;}
.bt-pop{z-index:500 !important;}
.ws-focus-btn{background:transparent;border:1px solid var(--border);color:var(--foreground);font-family:var(--font-body);font-weight:600;font-size:10.5px;letter-spacing:0.12em;text-transform:uppercase;padding:4px 9px;border-radius:99px;cursor:pointer;display:inline-flex;align-items:center;gap:6px;}
.ws-focus-btn:hover{background:var(--primary);color:#fff;border-color:var(--foreground);}

/* ---- Pinned & recent-today strip ---- */
.ws-recent{margin:2px 0 16px;}
.ws-recent-head{display:flex;align-items:baseline;justify-content:space-between;margin-bottom:8px;gap:12px;}
.ws-recent-title{font-family:var(--font-heading);font-size:11px;font-weight:700;letter-spacing:0.12em;text-transform:uppercase;color:var(--foreground);display:inline-flex;align-items:center;gap:6px;}
.ws-recent-title .dot{width:6px;height:6px;border-radius:50%;background:#E990A2;display:inline-block;}
.ws-recent-sub{font-size:11.5px;color:var(--muted-foreground);}
.ws-recent-scroll{display:flex;gap:10px;overflow-x:auto;padding-bottom:6px;scrollbar-width:thin;}
.ws-recent-scroll::-webkit-scrollbar{height:6px;}
.ws-recent-scroll::-webkit-scrollbar-thumb{background:color-mix(in srgb, var(--foreground) 15%, transparent);border-radius:4px;}
.ws-rc{flex:0 0 220px;background:var(--background);border:1px solid var(--border);border-radius:12px;padding:11px 12px;cursor:pointer;transition:transform .15s ease,box-shadow .15s ease,border-color .15s ease;text-align:left;font-family:var(--font-body);}
.ws-rc:hover{transform:translateY(-2px);box-shadow:0 6px 16px rgba(24,26,77,0.08);border-color:var(--foreground);}
.ws-rc.pinned{border-color:var(--foreground);}
.ws-rc-top{display:flex;align-items:center;gap:6px;margin-bottom:6px;min-height:20px;}
.ws-rc-tag{font-size:10px;font-weight:700;padding:3px 9px;border-radius:999px;background:var(--tint);color:var(--foreground);white-space:nowrap;}
.ws-rc-flag{font-size:10px;font-weight:600;color:#9A6B00;white-space:nowrap;}
.ws-rc-pin{margin-left:auto;background:none;border:none;cursor:pointer;padding:2px;color:var(--muted-foreground);font-size:14px;line-height:1;}
.ws-rc-pin.active{color:var(--foreground);}
.ws-rc-hide{background:none;border:none;cursor:pointer;padding:2px 4px;color:var(--muted-foreground);font-family:var(--font-body);font-size:10px;font-weight:600;letter-spacing:0.02em;line-height:1;opacity:0;transition:opacity .15s ease;border-radius:6px;}
.ws-rc:hover .ws-rc-hide,.ws-rc:focus-within .ws-rc-hide{opacity:0.75;}
.ws-rc-hide:hover{opacity:1 !important;color:var(--foreground);background:color-mix(in srgb, var(--foreground) 7%, transparent);}
@media (hover:none){.ws-rc-hide{opacity:0.6;}}
.ws-rc-title{font-family:var(--font-heading);font-size:13px;font-weight:700;color:var(--foreground);margin:0 0 4px;line-height:1.3;}
.ws-rc-snippet{font-size:11.5px;color:#5B5B54;line-height:1.4;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;}
.ws-rc-status{font-size:10px;color:var(--muted-foreground);font-weight:500;margin-top:6px;}
.ws-rc-empty{font-size:12px;color:var(--muted-foreground);padding:6px 2px;}

/* ---- Preview overlay ---- */
.ws-ov{position:fixed;inset:0;background:rgba(24,26,77,0.35);display:flex;align-items:flex-start;justify-content:center;padding:60px 20px;z-index:500;}
.ws-ov-panel{background:var(--card);border-radius:16px;max-width:560px;width:100%;max-height:80vh;overflow-y:auto;box-shadow:0 20px 60px rgba(0,0,0,0.25);font-family:var(--font-body);}
.ws-ov-head{display:flex;align-items:center;justify-content:space-between;padding:16px 20px;border-bottom:1px solid var(--border);gap:8px;flex-wrap:wrap;}
.ws-ov-mode{font-family:var(--font-heading);font-size:11px;font-weight:700;letter-spacing:0.12em;text-transform:uppercase;color:var(--muted-foreground);}
.ws-ov-actions{display:flex;gap:8px;}
.ws-ov-btn{background:none;border:1px solid var(--border);color:var(--foreground);font-family:var(--font-body);font-size:12px;font-weight:600;padding:6px 12px;border-radius:999px;cursor:pointer;}
.ws-ov-btn.primary{background:var(--primary);color:var(--primary-foreground);border-color:var(--foreground);}
.ws-ov-btn.pin.active{color:var(--foreground);border-color:var(--foreground);}
.ws-ov-body{padding:18px 22px 24px;}
.ws-ov-body h3{font-family:var(--font-heading);color:var(--foreground);font-size:17px;margin:0 0 8px;}
.ws-ov-body .body{font-size:13.5px;line-height:1.6;color:#3A3A34;white-space:pre-wrap;}
.ws-sdot{display:inline-block;width:7px;height:7px;border-radius:50%;background:var(--accent);margin-right:6px;vertical-align:middle;position:relative;top:-1px;}
.ws-props{position:relative;z-index:70;display:flex;flex-wrap:wrap;align-items:center;gap:6px;padding:0 0 10px;margin:0 0 10px;border-bottom:1px solid var(--border);}
.ws-props>.ws-chiprow,.ws-props>.ws-tagrow,.ws-root.is-full .ws-props>.ws-tagrow{display:contents;}
.ws-props>div>*:not(style){box-sizing:border-box;min-height:26px;display:inline-flex;align-items:center;}
.ws-props .ws-chip,.ws-props .ws-tag{font-size:11.5px;padding:0 10px;border-radius:7px;}
.ws-root.is-full .ws-note-title{font-family:var(--font-heading);font-size:34px;font-weight:700;line-height:1.2;margin:0 0 10px;}
.ws-props .bt-select,.ws-props .tp-wrap>button,.ws-props .ws-tag-input{height:26px !important;min-height:26px;padding:0 10px !important;font-size:11.5px !important;border-radius:7px !important;border-style:solid !important;border-width:1px !important;}
.ws-chiprow{position:relative;z-index:70;display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin:0 0 8px;}
.ws-chip{font-size:11px;font-weight:600;padding:4px 11px;border-radius:999px;background:rgba(15,74,66,0.08);color:var(--teal-ink);font-family:var(--font-body);}
.ws-chip.study,.ws-rc-tag.study{background:color-mix(in srgb, #FFE3A3 var(--pastel-mix), var(--card));color:var(--accent-ink);}
.ws-badge.study{background:var(--accent);color:var(--accent-foreground);}
.ws-desc .d-lg{display:none;}
@media (min-width:1024px){.ws-desc.study .d-sm{display:none;}.ws-desc.study .d-lg{display:inline;}.ws-root.studies:not(.is-full) .ws-headfocus{display:none;}}
.ws-studyhead{display:none;align-items:center;gap:10px;margin:0 0 10px;flex-wrap:wrap;}
@media (min-width:1024px){.ws-studyhead{display:flex;}.ws-root.studies .ws-chip.study.dup{display:none;}}
.ws-studydate{font-size:12px;color:var(--muted-foreground);}
.ws-studyhead .acts{margin-left:auto;display:flex;gap:6px;}
.ws-ov-meta{font-size:11px;color:var(--muted-foreground);margin-top:14px;padding-top:12px;border-top:1px solid var(--border);}
/* ---- Mobile Workspace (<=899px): compact header, tiles, open-notes row, menus ---- */
.ws-focus-btn .ico,.ws-d-sm,.ws-rt-sm,.ws-info,.ws-rc-more,.ws-rc-star,.ws-rc-status .sm,.ws-opencount,.ws-more,.ws-libchips{display:none;}
.ws-titlerow{display:flex;align-items:flex-start;gap:8px;position:relative;}
.ws-props .ws-addwrap,.ws-props .ws-addwrap .ws-adders{display:contents;}
.ws-props .ws-addwrap .ws-addchip{display:none;}
.ws-props .ws-adders>div>*:not(style){box-sizing:border-box;min-height:26px;display:inline-flex;align-items:center;}
.ws-sheet-bg{position:fixed;inset:0;z-index:2000;background:color-mix(in srgb, #0D0F2E 35%, transparent);}
.ws-sheet{position:fixed;left:0;right:0;bottom:0;z-index:2001;background:var(--card);color:var(--foreground);border-radius:18px 18px 0 0;max-height:74vh;overflow-y:auto;overscroll-behavior:contain;padding:14px 14px calc(env(safe-area-inset-bottom,0px) + 18px);box-shadow:0 -10px 30px rgba(13,15,46,0.22);font-family:var(--font-body);}
.ws-sheet-head{display:flex;align-items:center;justify-content:space-between;gap:10px;margin:0 2px 8px;}
.ws-sheet-head h3{font-family:var(--font-heading);margin:0;font-size:14px;font-weight:700;color:var(--foreground);min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
.ws-sheet-x{width:32px;height:32px;flex:none;border:none;border-radius:50%;background:var(--muted);color:var(--foreground);font-size:15px;cursor:pointer;}
.ws-sheet-row{display:flex;align-items:center;gap:10px;width:100%;min-height:44px;padding:0 6px;border:none;border-radius:10px;background:none;color:var(--foreground);font-family:inherit;font-size:14px;font-weight:600;text-align:left;cursor:pointer;}
.ws-sheet-row:hover,.ws-sheet-row.on{background:var(--muted);}
.ws-sheet-row .t{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
.ws-sheet-row .sub{font-size:11.5px;font-weight:500;color:var(--muted-foreground);flex:none;}
.ws-sheet-row.add{color:var(--muted-foreground);border-top:1px solid var(--border);border-radius:0;margin-top:6px;padding-top:4px;}
.ws-sheet-row.del{color:var(--danger);}
.ws-sheet-line{display:flex;align-items:center;gap:2px;}
.ws-sheet-line .ws-sheet-row{flex:1;min-width:0;}
.ws-sheet-dot{width:9px;height:9px;border-radius:50%;flex:none;background:var(--border);}
.ws-sheet-close{width:40px;height:40px;flex:none;border:none;background:none;color:var(--muted-foreground);font-size:19px;line-height:1;cursor:pointer;border-radius:10px;}
.ws-sheet-close:hover{background:var(--muted);color:var(--foreground);}
.ws-sheet-search{width:100%;box-sizing:border-box;margin:2px 0 8px;padding:10px 12px;border:1px solid var(--border);border-radius:10px;background:var(--card);color:var(--foreground);font-family:inherit;font-size:16px;outline:none;}
.ws-sheet-search:focus{border-color:var(--foreground);}
.ws-sheet-empty{padding:10px 6px;font-size:13px;color:var(--muted-foreground);}
.ws-nmenu{position:absolute;right:0;top:calc(100% + 2px);z-index:95;min-width:206px;background:var(--card);border:1px solid var(--border);border-radius:12px;box-shadow:0 10px 28px rgba(13,15,46,0.18);padding:5px;display:flex;flex-direction:column;}
.ws-nmenu button{display:flex;align-items:center;justify-content:space-between;gap:12px;min-height:40px;padding:0 10px;border:none;border-radius:8px;background:none;color:var(--foreground);font-family:inherit;font-size:13.5px;font-weight:600;text-align:left;cursor:pointer;}
.ws-nmenu button:hover{background:var(--muted);}
.ws-nmenu button.del{color:var(--danger);}
.ws-nmenu .state{font-size:11.5px;font-weight:700;color:var(--muted-foreground);}
.ws-infopop{position:absolute;right:0;top:calc(100% + 6px);z-index:60;max-width:230px;background:var(--card);border:1px solid var(--border);border-radius:10px;box-shadow:0 8px 24px rgba(13,15,46,0.16);padding:9px 11px;font-size:12px;line-height:1.45;font-weight:500;letter-spacing:0;text-transform:none;color:var(--foreground);}
/* Desktop: open notes are one row that never wraps; tabs that don't fit hide behind an "N open" pill. */
@media (min-width:900px){
  .ws-root:not(.is-full) .ws-tabsrow{display:flex;align-items:center;gap:10px;margin:4px 0 14px;border-bottom:1px solid var(--border);}
  .ws-root:not(.is-full) .ws-notetabs{flex:1;min-width:0;flex-wrap:nowrap;overflow:hidden;margin:0;border-bottom:none;}
  .ws-notetab{flex:none;max-width:200px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;margin-bottom:0;}
  .ws-notetab[data-clip]{visibility:hidden;}
  .ws-tabsrow.over .ws-opencount{display:inline-flex;align-items:center;gap:4px;flex:none;height:26px;padding:0 11px;margin:0 0 6px auto;border:1px solid var(--border);border-radius:999px;background:var(--card);color:var(--foreground);font-family:var(--font-body);font-size:11.5px;font-weight:600;cursor:pointer;white-space:nowrap;}
  .ws-tabsrow.over .ws-opencount:hover,.ws-tabsrow.over .ws-opencount[aria-expanded="true"]{background:var(--muted);}
  .ws-sheet-bg.pop{background:transparent;}
  .ws-sheet.pop{left:auto;bottom:auto;width:320px;max-width:calc(100vw - 24px);max-height:min(60vh,460px);border-radius:14px;border:1px solid var(--border);padding:12px;box-shadow:0 14px 36px rgba(13,15,46,0.18);}
  .ws-sheet.pop .ws-sheet-row{min-height:38px;font-size:13px;}
  .ws-sheet.pop .ws-sheet-close{width:32px;height:32px;}
}
@media (max-width:899px){
  .ws-root:not(.is-full){padding:14px 14px 16px;}
  .ws-root:not(.is-full):not(.studies) .ws-head{flex-wrap:wrap;align-items:center;gap:6px 8px;margin-bottom:10px;}
  .ws-root:not(.is-full):not(.studies) .ws-head>div:first-child{display:contents;}
  .ws-root:not(.studies) .ws-badge{margin-bottom:0;padding:4px 10px;}
  .ws-root:not(.is-full):not(.studies) .ws-head>div:last-child{margin-left:auto;gap:6px !important;}
  .ws-root:not(.studies) .ws-desc{order:3;flex:0 0 100%;max-width:none;margin:0;font-size:14px;line-height:1.5;opacity:0.7;}
  .ws-d-lg{display:none;}
  .ws-d-sm{display:inline;}
  .ws-newbtn{padding:6px 12px;font-size:11.5px;}
  .ws-focus-btn.ws-headfocus .ico{flex:none;}

  .ws-recent{margin:0 0 12px;}
  .ws-recent-head{align-items:center;position:relative;margin-bottom:6px;}
  .ws-recent-title{font-family:var(--font-heading);font-size:10.5px;color:var(--muted-foreground);}
  .ws-recent-title .dot,.ws-recent-sub,.ws-rt-lg{display:none;}
  .ws-rt-sm{display:inline;}
  .ws-info{display:inline-flex;align-items:center;justify-content:center;width:26px;height:26px;margin:-4px -4px -4px 0;border:none;border-radius:50%;background:none;color:var(--muted-foreground);font-size:14px;line-height:1;cursor:pointer;font-family:inherit;}
  .ws-info:hover,.ws-info[aria-expanded="true"]{background:var(--muted);color:var(--foreground);}
  .ws-recent-scroll{gap:8px;scrollbar-width:none;padding-bottom:2px;}
  .ws-recent-scroll::-webkit-scrollbar{display:none;}
  .ws-rc,.ws-rc.pinned{flex:0 0 158px;width:158px;min-width:0;box-sizing:border-box;overflow:hidden;position:relative;display:flex;flex-direction:column;padding:8px 10px 7px;border:1px solid var(--border);border-radius:10px;background:var(--soft-hero);-webkit-touch-callout:none;user-select:none;}
  .ws-rc:hover{transform:none;box-shadow:none;border-color:var(--border);}
  .ws-rc-top{min-height:0;margin-bottom:2px;padding-right:14px;}
  .ws-rc-top:empty{display:none;}
  .ws-rc-tag,.ws-rc-tag.study{background:none !important;color:var(--muted-foreground) !important;padding:0;font-size:10px;font-weight:600;border-radius:0;overflow:hidden;text-overflow:ellipsis;}
  .ws-rc-flag,.ws-rc-hide,.ws-rc-pin{display:none;}
  .ws-rc-star{display:block;position:absolute;top:7px;right:8px;font-size:11px;line-height:1;color:var(--soft-hero-foreground);}
  .ws-rc-title{font-family:var(--font-heading);order:-1;font-size:12.5px;margin:0 0 2px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;padding-right:12px;}
  .ws-rc-snippet{font-size:11px;color:var(--muted-foreground);display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
  .ws-rc-status{margin-top:auto;padding-top:4px;padding-right:26px;min-height:16px;display:flex;align-items:center;}
  .ws-rc-status .lg{display:none;}
  .ws-rc-status .sm{display:inline;}
  .ws-rc-more{display:inline-flex;align-items:center;justify-content:center;position:absolute;right:2px;bottom:1px;width:30px;height:26px;border:none;border-radius:8px;background:none;color:var(--muted-foreground);font-size:15px;line-height:1;letter-spacing:1px;cursor:pointer;font-family:inherit;}
  .ws-rc-more:hover{background:var(--muted);color:var(--foreground);}

  .ws-root:not(.is-full) .ws-tabsrow{display:flex;align-items:center;gap:8px;margin:2px 0 10px;border-bottom:1px solid var(--border);}
  .ws-root:not(.is-full) .ws-notetabs{flex:1;min-width:0;flex-wrap:nowrap;overflow-x:auto;gap:14px;margin:0;border-bottom:none;scrollbar-width:none;}
  .ws-notetabs::-webkit-scrollbar{display:none;}
  .ws-notetab{flex:none;max-width:90px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;padding:8px 0 8px;margin-bottom:0;font-size:12px;}
  .ws-tabsrow.one .ws-notetab{display:none;}
  .ws-opencount{display:inline-flex;align-items:center;gap:4px;flex:none;height:26px;padding:0 10px;margin:0 0 5px auto;border:1px solid var(--border);border-radius:999px;background:var(--card);color:var(--foreground);font-family:inherit;font-size:11px;font-weight:700;cursor:pointer;white-space:nowrap;}
  .ws-opencount:hover{background:var(--muted);}

  .ws-root:not(.is-full) .ws-note-title{font-family:var(--font-heading);font-size:17px;font-weight:700;margin-bottom:6px;line-height:1.3;}
  .ws-root:not(.is-full) .ws-more{display:inline-flex;align-items:center;justify-content:center;flex:none;width:30px;height:28px;margin-top:-2px;border:none;border-radius:8px;background:none;color:var(--muted-foreground);font-size:17px;line-height:1;letter-spacing:1px;cursor:pointer;font-family:inherit;}
  .ws-root:not(.is-full) .ws-more:hover,.ws-more[aria-expanded="true"]{background:var(--muted);color:var(--foreground);}
  .ws-root:not(.is-full) .an-bar:not(.wide){display:none;}

  .ws-root:not(.is-full) .ws-props{padding-bottom:8px;margin-bottom:8px;}
  .ws-root:not(.is-full) .ws-props.add-open{z-index:96;}
  .ws-root:not(.is-full) .ws-props .ws-addwrap{display:inline-flex;}
  .ws-root:not(.is-full) .ws-props .ws-addwrap .ws-addchip{display:inline-flex;align-items:center;height:28px;padding:0 10px;border:1px dashed color-mix(in srgb, var(--foreground) 35%, transparent);border-radius:6px;background:none;color:var(--muted-foreground);font-family:inherit;font-size:11.5px;font-weight:600;cursor:pointer;white-space:nowrap;}
  .ws-root:not(.is-full) .ws-props .ws-addwrap .ws-addchip[aria-expanded="true"]{border-style:solid;color:var(--foreground);}
  .ws-root:not(.is-full) .ws-props .ws-addwrap .ws-adders{display:none;}
  .ws-root:not(.is-full) .ws-props.add-open .ws-addwrap .ws-adders{display:flex;flex-direction:column;align-items:stretch;position:absolute;left:0;top:calc(100% - 4px);z-index:90;min-width:150px;padding:5px;background:var(--card);border:1px solid var(--border);border-radius:12px;box-shadow:0 10px 28px rgba(13,15,46,0.18);}
  .ws-root:not(.is-full) .ws-props .ws-adders>div,.ws-root:not(.is-full) .ws-props .ws-adders>span{display:flex;width:100%;}
  .ws-root:not(.is-full) .ws-props .ws-adders .doc-property-add,.ws-root:not(.is-full) .ws-props .ws-adders .ws-tagms-btn{width:100%;height:38px !important;justify-content:flex-start;border-color:transparent !important;background:none;color:var(--foreground);font-size:13.5px !important;border-radius:8px !important;}
  .ws-root:not(.is-full) .ws-props .ws-adders .ws-tagms-btn svg{display:none;}
  .ws-root:not(.is-full) .ws-props .ws-adders .ws-tagms-btn::before{content:"+";}
  .ws-root:not(.is-full) .ws-props .ws-adders .doc-property-add,.ws-root:not(.is-full) .ws-props .ws-adders .ws-tagms-btn{gap:4px;padding:0 10px !important;box-shadow:none;}

  .ws-root:not(.is-full) .ws-note-actions{margin-top:10px;gap:14px;flex-wrap:wrap;}
  .ws-root:not(.is-full) .ws-linkaction.file{height:32px;padding:0 14px;border:1.2px solid color-mix(in srgb, var(--foreground) 45%, transparent);border-radius:999px;}
  .ws-root:not(.is-full) .ws-linkaction.file:hover{text-decoration:none;background:var(--muted);}
  .ws-root:not(.is-full) .ws-linkaction.del{color:var(--muted-foreground);opacity:1;font-weight:500;}

  .ws-library-strip{margin-top:12px;padding-top:10px;}
  .ws-library-head{margin-bottom:6px;}
  .ws-libgrid,.ws-libempty{display:none;}
  .ws-libchips{display:flex;align-items:center;gap:6px;overflow:hidden;}
  .ws-libchip{flex:0 1 auto;min-width:0;max-width:118px;height:26px;padding:0 10px;border:1px solid var(--border);border-radius:999px;background:var(--card);color:var(--foreground);font-family:inherit;font-size:11.5px;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;cursor:pointer;}
  .ws-libchip.more{flex:none;color:var(--muted-foreground);text-decoration:none;display:inline-flex;align-items:center;}
}
`;


function toPreview(text: string): string {
  return (text || "").replace(/\s+/g, " ").trim().slice(0, 140);
}

const TAG_PALETTE: { name: string; value: string }[] = [
  { name: "Teal", value: "#B7DDD3" },
  { name: "Sky", value: "#C7D8F5" },
  { name: "Peach", value: "#FFD3B6" },
  { name: "Blush", value: "#F4C2CD" },
  { name: "Yellow", value: "#FDE68A" },
  { name: "Lime", value: "#DCE07A" },
  { name: "Lilac", value: "#D6CDF0" },
  { name: "Mint", value: "#C6EAD8" },
  { name: "Sand", value: "#E8DEC5" },
];

function useTagColors(userId: string, guest: boolean) {
  const qc = useQueryClient();
  const query = useQuery({
    queryKey: ["user-tag-colors", userId],
    enabled: !guest && !!userId,
    queryFn: async () => {
      const { data, error } = await supabase.from("user_tag_colors" as any).select("tag,color").eq("user_id", userId);
      if (error) throw error;
      const map: Record<string, string> = {};
      for (const r of (data as any[]) || []) map[r.tag] = r.color;
      return map;
    },
  });
  const [guestMap, setGuestMap] = useState<Record<string, string>>({});
  const colors = guest ? guestMap : (query.data ?? {});

  const setColor = async (tag: string, color: string | null) => {
    if (guest) {
      setGuestMap((m) => {
        const n = { ...m };
        if (color) n[tag] = color; else delete n[tag];
        return n;
      });
      return;
    }
    if (!color) {
      await supabase.from("user_tag_colors" as any).delete().eq("user_id", userId).eq("tag", tag);
    } else {
      await supabase.from("user_tag_colors" as any)
        .upsert({ user_id: userId, tag, color }, { onConflict: "user_id,tag" });
    }
    qc.invalidateQueries({ queryKey: ["user-tag-colors", userId] });
  };
  return { colors, setColor };
}


export function WorkspaceSection({
  userId,
  ensureEntry,
  isFocused,
  onToggleFocus,
  focusItemId,
  guest = false,
  onGuestGate,
  historyEntryId = null,
  openRequest = null,
  logDate,
  mode = "workspace",
  libraryDesign = false,
  onLibraryClose,
  dailyCard = false,
}: {
  userId: string;
  ensureEntry: () => Promise<string | null>;
  currentEntryId: string | null;
  isFocused?: boolean;
  onToggleFocus?: () => void;
  focusItemId?: string;
  guest?: boolean;
  onGuestGate?: (kind: "type" | "save") => void;
  /** When set, show notes tied to this past devotional entry (all statuses) instead of the live open-notes list. */
  historyEntryId?: string | null;
  /** Open (and scroll to) this item as a tab. `n` changes per request. */
  openRequest?: { id: string; n: number } | null;
  /** Date studies are logged against when edited. */
  logDate?: string;
  /** "studies" = Read page study workspace: open studies only, no notes. */
  mode?: "workspace" | "studies";
  dailyCard?: boolean;
  libraryDesign?: boolean;
  onLibraryClose?: (id:string)=>void;
}) {
  const daily = dailyCard && !isFocused;
  const studiesOnly = mode === "studies";
  const isHistory = !!historyEntryId;
  const qc = useQueryClient();
  const [guestItems, setGuestItems] = useState<WorkspaceItem[]>([]);
  const itemsQ = useQuery({
    queryKey: ["workspace-items", userId],
    enabled: !guest && !!userId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("workspace_items" as any)
        .select("*")
        .eq("user_id", userId)
        .order("updated_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as unknown as WorkspaceItem[];
    },
  });

  const allItems = guest ? guestItems : (itemsQ.data ?? []);
  const items = useMemo(() => (studiesOnly ? allItems.filter((i) => i.kind === "study") : allItems), [allItems, studiesOnly]);
  const { colors: parentTagColors } = useTagColors(userId, guest);
  const booksQ = useBibleBooks();
  const bookName = (abbr: string) => booksQ.data?.find((b) => b.abbreviation === abbr)?.full_name ?? abbr;
  const folderNames = useStudyFolders(userId, !guest).data ?? {};
  const [dismissedIds, setDismissedIds] = useState<string[]>([]);
  const [forcedIds, setForcedIds] = useState<string[]>([]);

  const dragTabRef = useRef<string | null>(null);
  const [dragOverTab, setDragOverTab] = useState<string | null>(null);
  const openNotes = useMemo(
    () => {
      if (isHistory) {
        return items
          .filter((i) => (!daily || !dismissedIds.includes(i.id)) && (i.devotional_entry_id === historyEntryId || forcedIds.includes(i.id) || (daily && i.pinned)))
          .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());
      }
      return items
        .filter((i) => i.status === "open" || (daily && i.pinned))
        .sort(byManualOrder((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime()));
    },
    [items, isHistory, historyEntryId, forcedIds, dailyCard, daily, dismissedIds]
  );

  const orderedNotes = daily ? [...openNotes].sort((a,b) => Number(!!b.pinned)-Number(!!a.pinned)) : openNotes;
  const pinnedNotes = items.filter((i) => i.pinned);
  const [allNotesOpen, setAllNotesOpen] = useState(false);
  const [allNotesSearch, setAllNotesSearch] = useState("");

  const libraryItems = useMemo(
    () =>
      isHistory
        ? []
        : items
            .filter((i) => i.status === "closed")
            .sort((a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime())
            .slice(0, 3),
    [items, isHistory]
  );

  const [activeId, setActiveId] = useState<string | null>(null);
  // Keep an active tab selected when possible.
  useEffect(() => {
    if (openNotes.length === 0) {
      if (activeId !== null) setActiveId(null);
      return;
    }
    if (!activeId || !openNotes.find((n) => n.id === activeId)) {
      setActiveId(openNotes[0].id);
    }
  }, [openNotes, activeId]);

  const createItem = useMutation({
    mutationFn: async () => {
      if (guest) {
        const now = new Date().toISOString();
        const created: WorkspaceItem = {
          id: `guest-${crypto.randomUUID()}`,
          user_id: "guest",
          devotional_entry_id: null,
          title: "",
          body: {},
          body_text: "",
          tags: [],
          status: "open",
          created_at: now,
          updated_at: now,
        };
        setGuestItems((cur) => [...cur, created]);
        return created;
      }
      const entryId = await ensureEntry();
      if (!entryId) throw new Error("Could not create today's entry");
      const { data, error } = await supabase
        .from("workspace_items" as any)
        .insert({
          user_id: userId,
          devotional_entry_id: entryId,
          title: "",
          body: {},
          body_text: "",
          tags: [],
          status: "open",
        })
        .select()
        .single();
      if (error) throw error;
      return data as unknown as WorkspaceItem;
    },
    onSuccess: (created) => {
      if (!guest) qc.invalidateQueries({ queryKey: ["workspace-items", userId] });
      if (created?.id) setActiveId(created.id);
    },
  });

  const reopen = useMutation({
    mutationFn: async (id: string) => {
      if (guest) {
        setGuestItems((cur) => cur.map((i) => (i.id === id ? { ...i, status: "open" as const } : i)));
        return;
      }
      const { error } = await supabase.from("workspace_items" as any).update({ status: "open" }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: (_r, id) => {
      if (!guest) {
        if (daily) qc.setQueryData<WorkspaceItem[]>(["workspace-items", userId], cur => (cur ?? []).map(i => i.id === id ? {...i,status:"open"} : i));
        qc.invalidateQueries({ queryKey: ["workspace-items", userId] });
      }
      setActiveId(id);
    },
  });

  const togglePin = useMutation({
    mutationFn: async (it: WorkspaceItem) => {
      const next = !it.pinned;
      if (guest) {
        setGuestItems((cur) => cur.map((i) => (i.id === it.id ? { ...i, pinned: next, ...(daily ? {status:"open" as const} : {}) } : i)));
        return next;
      }
      const { error } = await supabase.from("workspace_items" as any).update({ pinned: next, ...(daily ? {status:"open"} : {}) }).eq("id", it.id);
      if (error) throw error;
      return next;
    },
    onSuccess: (next, it) => {
      if (!guest) {
        if(daily) qc.setQueryData<WorkspaceItem[]>(["workspace-items", userId], (cur) => (cur ?? []).map(i => i.id === it.id ? {...i, pinned: next, status:"open"} : i));
        qc.invalidateQueries({ queryKey: ["workspace-items", userId] });
      }
    },
  });

  const hideFromRecent = useMutation({
    mutationFn: async (it: WorkspaceItem) => {
      const stamp = new Date().toISOString();
      if (guest) {
        setGuestItems((cur) => cur.map((i) => (i.id === it.id ? { ...i, hidden_from_recent_at: stamp } : i)));
        return stamp;
      }
      const { error } = await supabase.from("workspace_items" as any).update({ hidden_from_recent_at: stamp }).eq("id", it.id);
      if (error) throw error;
      return stamp;
    },
    onSuccess: () => {
      if (!guest) qc.invalidateQueries({ queryKey: ["workspace-items", userId] });
    },
  });

  /** The open note's own actions, so the tab sheet can file it away after flushing its save. */
  const noteApiRef = useRef<{ fileAway: () => Promise<void>; flush: () => Promise<void> } | null>(null);
  const closeNote = async (n: WorkspaceItem) => {
    if (daily) {
      if (!canCloseWorkspaceTab(n, orderedNotes)) return;
      if (n.id === activeId) await noteApiRef.current?.flush();
      const next = nextWorkspaceTab(orderedNotes, n.id);
      if (guest) setGuestItems(cur => cur.map(i => i.id === n.id ? {...i, status: "closed"} : i));
      else {
        const { error } = await supabase.from("workspace_items" as any).update({ status: "closed" }).eq("id", n.id);
        if (error) { console.error("close note failed", error); return; }
        qc.setQueryData<WorkspaceItem[]>(["workspace-items", userId], cur => (cur ?? []).map(i => i.id === n.id ? {...i, status: "closed"} : i));
        qc.invalidateQueries({ queryKey: ["workspace-items", userId] });
      }
      setDismissedIds(cur => [...cur, n.id]);
      setForcedIds(cur => cur.filter(id => id !== n.id));
      if (n.id === activeId) setActiveId(next);
      return;
    }
    if (guest) { onGuestGate?.("save"); return; }
    if(libraryDesign){
      if(n.id===activeId)await noteApiRef.current?.flush();
      const {error}=await supabase.from("workspace_items" as any).update({status:"closed",closed_at:new Date().toISOString()}).eq("id",n.id);
      if(error){console.error("close study failed",error);return;}
      onLibraryClose?.(n.id);qc.invalidateQueries({queryKey:["workspace-items",userId]});return;
    }
    if (n.id === activeId && noteApiRef.current) { await noteApiRef.current.fileAway(); return; }
    const empty = n.kind === "study" && isEmptyStudy(n.title, n.body_text);
    const q = supabase.from("workspace_items" as any);
    const { error } = empty ? await q.delete().eq("id", n.id) : await q.update({ status: "closed" }).eq("id", n.id);
    if (error) { console.error("close note failed", error); return; }
    if (empty) qc.invalidateQueries({ queryKey: ["study-links"] });
    qc.invalidateQueries({ queryKey: ["workspace-items", userId] });
  };
  const [openSheet, setOpenSheet] = useState<null | "list" | "pick">(null);
  // Desktop: where the "N open" popover hangs (under the pill); null on phones, where it is a bottom sheet.
  const [sheetAnchor, setSheetAnchor] = useState<{ top: number; right: number } | null>(null);
  const [tabsOver, setTabsOver] = useState(false);
  const [pickQ, setPickQ] = useState("");
  const [tileMenuId, setTileMenuId] = useState<string | null>(null);
  const tileMenuItem = items.find((i) => i.id === tileMenuId) ?? null;
  const [infoOpen, setInfoOpen] = useState(false);
  const pressRef = useRef<{ timer: ReturnType<typeof setTimeout> | null; fired: boolean }>({ timer: null, fired: false });
  const tabsRef = useRef<HTMLDivElement>(null);
  const noun = studiesOnly ? "study" : "note";
  const nounPlural = studiesOnly ? "studies" : "notes";

  const [previewId, setPreviewId] = useState<string | null>(null);
  const previewItem = items.find((i) => i.id === previewId) ?? null;

  const isToday = (iso: string | null | undefined) => {
    if (!iso) return false;
    const d = new Date(iso);
    const now = new Date();
    return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth() && d.getDate() === now.getDate();
  };

  const recentItems = useMemo(() => {
    if (isHistory) return [];
    const pinned = items.filter((i) => i.pinned && !i.hidden_from_recent_at);
    const pinnedIds = new Set(pinned.map((i) => i.id));
    const todayItems = items.filter(
      (i) => !pinnedIds.has(i.id) && !i.hidden_from_recent_at && (isToday(i.created_at) || (i.status === "closed" && isToday(i.closed_at ?? i.updated_at))),
    );
    const sortDesc = (arr: WorkspaceItem[]) =>
      arr.sort((a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime());
    return [...sortDesc(pinned), ...sortDesc(todayItems)];
  }, [items, isHistory]);

  const activeNote = openNotes.find((n) => n.id === activeId) ?? null;

  const libraryTotal = useMemo(() => (isHistory ? 0 : items.filter((i) => i.status === "closed").length), [items, isHistory]);
  const pickable = useMemo(() => {
    if (openSheet !== "pick") return [];
    const term = pickQ.trim().toLowerCase();
    return items
      .filter((i) => i.status === "closed" && (!term || (i.title ?? "").toLowerCase().includes(term) || (i.body_text ?? "").toLowerCase().includes(term)))
      .sort((a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime())
      .slice(0, 40);
  }, [items, openSheet, pickQ]);

  // Keep the active tab in view inside the swipeable row.
  useEffect(() => {
    const row = tabsRef.current;
    const tab = row?.querySelector<HTMLElement>(".ws-notetab.active");
    if (!row || !tab || row.scrollWidth <= row.clientWidth) return;
    const left = tab.offsetLeft - row.offsetLeft;
    if (left < row.scrollLeft || left + tab.offsetWidth > row.scrollLeft + row.clientWidth) row.scrollTo({ left: Math.max(0, left - 24), behavior: "smooth" });
  }, [activeId, openNotes.length]);


  // Desktop: mark the tabs that don't fully fit (hidden, still measured) and show the "N open" pill.
  const openKey = openNotes.map((n) => `${n.id}:${n.title ?? ""}`).join("|");
  useEffect(() => {
    const row = tabsRef.current;
    if (!row) { setTabsOver(false); return; }
    const measure = () => {
      const desktop = window.matchMedia("(min-width: 900px)").matches;
      const box = row.getBoundingClientRect();
      row.querySelectorAll<HTMLElement>(".ws-notetab").forEach((t) => {
        const r = t.getBoundingClientRect();
        t.toggleAttribute("data-clip", desktop && (r.left < box.left - 1 || r.right > box.right + 1));
      });
      setTabsOver(desktop && row.scrollWidth > row.clientWidth + 1);
    };
    measure();
    // The note being edited always keeps its tab on screen.
    const act = row.querySelector<HTMLElement>(".ws-notetab.active");
    if (act?.hasAttribute("data-clip")) { row.scrollLeft = Math.max(0, act.offsetLeft - row.offsetLeft - 24); measure(); }
    const ro = new ResizeObserver(measure);
    ro.observe(row);
    row.addEventListener("scroll", measure, { passive: true });
    return () => { ro.disconnect(); row.removeEventListener("scroll", measure); };
  }, [openKey, activeId, tabsOver]);

  const lastFocusRef = useRef<string | null>(null);
  useEffect(() => {
    if (!focusItemId) return;
    if (lastFocusRef.current === focusItemId) return;
    const target = items.find((i) => i.id === focusItemId);
    if (!target) return;
    lastFocusRef.current = focusItemId;
    if (target.status === "closed") {
      reopen.mutate(focusItemId);
    } else {
      setActiveId(focusItemId);
    }
    if (typeof window !== "undefined") {
      setTimeout(() => {
        document.querySelector(".ws-root")?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 50);
    }
  }, [focusItemId, items]); // eslint-disable-line react-hooks/exhaustive-deps


  const lastReqRef = useRef<number | null>(null);
  useEffect(() => {
    if (!openRequest || lastReqRef.current === openRequest.n) return;
    const target = items.find((i) => i.id === openRequest.id);
    if (!target) {
      if (!guest) qc.invalidateQueries({ queryKey: ["workspace-items", userId] });
      return;
    }
    lastReqRef.current = openRequest.n;
    setForcedIds((cur) => (cur.includes(target.id) ? cur : [...cur, target.id]));
    if (target.status === "closed") reopen.mutate(target.id);
    else setActiveId(target.id);
    setTimeout(() => {
      document.getElementById("sec-workspace")?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 80);
  }, [openRequest, items]); // eslint-disable-line react-hooks/exhaustive-deps

  const openDailyNote = async (it: WorkspaceItem) => {
    if (it.id !== activeId) await noteApiRef.current?.flush();
    setDismissedIds(cur => cur.filter(id => id !== it.id));
    setForcedIds(cur => cur.includes(it.id) ? cur : [...cur, it.id]);
    if (it.status === "closed") reopen.mutate(it.id); else setActiveId(it.id);
    setAllNotesOpen(false);
  };
  const allNotesPicker = (
    <Popover open={allNotesOpen} onOpenChange={setAllNotesOpen}>
      <PopoverTrigger asChild><button type="button" className="dw-all">All notes ▾</button></PopoverTrigger>
      <PopoverContent align="end" className="dw-picker" style={{zIndex: 2500}}>
        <input aria-label="Search all notes" className="ws-sheet-search" placeholder="Search notes…" value={allNotesSearch} onChange={e => setAllNotesSearch(e.target.value)} />
        {([true, false] as const).map(pin => {
          const matches = items.filter(i => !!i.pinned === pin && `${i.title} ${i.body_text}`.toLowerCase().includes(allNotesSearch.toLowerCase()));
          return matches.length > 0 && <div key={String(pin)}><h4>{pin ? "Pinned" : "Recent"}</h4>{matches.map(it => <div className="dw-pickrow" key={it.id}>
            <button type="button" onClick={() => void openDailyNote(it)}><strong>{it.title.trim() || "Untitled"}</strong><span>{toPreview(it.body_text) || "No writing yet"}</span></button>
            <button type="button" className="dw-star" aria-label={`${it.pinned ? "Unpin" : "Pin"} ${it.title.trim() || "Untitled"}`} aria-pressed={!!it.pinned} onClick={() => togglePin.mutate(it)}>{it.pinned ? "★" : "☆"}</button>
          </div>)}</div>;
        })}
        {!items.some(i => `${i.title} ${i.body_text}`.toLowerCase().includes(allNotesSearch.toLowerCase())) && <p>No notes match that search.</p>}
      </PopoverContent>
    </Popover>
  );
  return (
    <div className={`ws-root ${isFocused ? "is-full" : ""}${studiesOnly ? " studies" : ""}${daily ? " daily-workspace" : ""}`}>
      <style dangerouslySetInnerHTML={{ __html: CSS }} />
      {daily && <style>{DAILY_WORKSPACE_CSS}</style>}

      <div className="ws-head">
        <div>
          {studiesOnly ? (
            <>
              <span className="ws-badge study">study workspace</span>
              <div className="ws-desc study">
                <span className="d-sm">The studies you have open. File one away to close it.</span>
                <span className="d-lg">{openNotes.length} open · file one away to close it</span>
              </div>
            </>
          ) : (
            <>
              <span className="ws-badge">workspace</span>
              {!daily && <div className="ws-desc"><span className="ws-d-lg">Where you work things out with him — quotes, links, half-formed thoughts.</span><span className="ws-d-sm">Quotes, links, half-formed thoughts.</span></div>}
            </>
          )}
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 8, flexShrink: 0 }}>
          {onToggleFocus && (
            <button
              type="button"
              className={`ws-focus-btn ws-headfocus${isFocused ? " on" : ""}`}
              onClick={onToggleFocus}
              aria-label={isFocused ? "Exit focus" : "Focus"}
            >
              {!isFocused && <ExpandIcon />}
              <span className="lbl">{isFocused ? "✕ Exit focus" : "⛶ Focus"}</span>
            </button>
          )}
          {!isHistory && !studiesOnly && (
            <button className="ws-newbtn" onClick={() => createItem.mutate()} disabled={createItem.isPending}>
              {createItem.isPending ? "Opening…" : "+ New note"}
            </button>
          )}
        </div>
      </div>

      {!daily && !isHistory && !studiesOnly && (
        <div className="ws-recent">
          <div className="ws-recent-head">
            <div className="ws-recent-title"><span className="dot" /> <span className="ws-rt-lg">Pinned &amp; recent today</span><span className="ws-rt-sm">Pinned &amp; recent</span></div>
            <div className="ws-recent-sub">Tap to review · won't open in edit mode · hover a tile to hide it</div>
            <button type="button" className="ws-info" aria-label="About pinned and recent" aria-expanded={infoOpen} onClick={() => setInfoOpen((v) => !v)} onBlur={() => setInfoOpen(false)}>ⓘ</button>
            {infoOpen && <div className="ws-infopop" role="tooltip">Tap to review · won't open in edit mode</div>}
          </div>
          <div className="ws-recent-scroll">
            {recentItems.length === 0 ? (
              <div className="ws-rc-empty">Nothing pinned or closed yet today.</div>
            ) : recentItems.map((n) => {
              const isNewToday = isToday(n.created_at);
              const shortDay = (iso: string) => new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric" });
              const shortLabel = n.status === "closed"
                ? `Closed · ${shortDay(n.closed_at ?? n.updated_at)}`
                : isToday(n.updated_at) ? "Edited today" : `Edited ${shortDay(n.updated_at)}`;
              const label = n.status === "closed"
                ? `Closed · ${new Date(n.closed_at ?? n.updated_at).toLocaleDateString()}`
                : isNewToday
                  ? "Created today"
                  : `Edited ${new Date(n.updated_at).toLocaleDateString()}`;
              return (
                <div
                  key={n.id}
                  className={`ws-rc ${n.pinned ? "pinned" : ""}`}
                  onClick={() => { if (pressRef.current.fired) { pressRef.current.fired = false; return; } setPreviewId(n.id); }}
                  onPointerDown={(e) => {
                    if (e.pointerType === "mouse") return;
                    const press = pressRef.current;
                    press.fired = false;
                    if (press.timer) clearTimeout(press.timer);
                    press.timer = setTimeout(() => { press.fired = true; press.timer = null; setTileMenuId(n.id); }, 520);
                  }}
                  onPointerUp={() => { const t = pressRef.current.timer; if (t) clearTimeout(t); pressRef.current.timer = null; }}
                  onPointerLeave={() => { const t = pressRef.current.timer; if (t) clearTimeout(t); pressRef.current.timer = null; }}
                  onPointerCancel={() => { const t = pressRef.current.timer; if (t) clearTimeout(t); pressRef.current.timer = null; }}
                  onContextMenu={(e) => { if (window.matchMedia("(max-width: 899px)").matches) { e.preventDefault(); pressRef.current.fired = false; setTileMenuId(n.id); } }}
                  role="button"
                  tabIndex={0}
                >
                  {n.pinned && <span className="ws-rc-star" aria-label="Pinned">★</span>}
                  <div className="ws-rc-top">
                    {n.kind === "study" && (
                      <span className="ws-rc-tag study">
                        Study{n.books_of_bible?.[0] ? ` · ${bookName(n.books_of_bible[0])}` : ""}
                      </span>
                    )}
                    {n.kind !== "study" && n.tags[0] && (
                      <span
                        className="ws-rc-tag"
                        style={parentTagColors[n.tags[0]] ? { background: parentTagColors[n.tags[0]], color: "#181A4D" } : undefined}
                      >#{n.tags[0]}</span>
                    )}
                    {isNewToday && !n.pinned && <span className="ws-rc-flag">✦ new today</span>}
                    <button
                      className="ws-rc-hide"
                      onClick={(e) => { e.stopPropagation(); hideFromRecent.mutate(n); }}
                      aria-label="Hide from this strip"
                      title="Hide from this strip"
                    >Hide</button>
                    <button
                      className={`ws-rc-pin ${n.pinned ? "active" : ""}`}
                      onClick={(e) => { e.stopPropagation(); togglePin.mutate(n); }}
                      aria-label={n.pinned ? "Unpin" : "Pin"}
                      title={n.pinned ? "Unpin" : "Pin"}
                    >{n.pinned ? "★" : "☆"}</button>
                  </div>
                  <div className="ws-rc-title">{n.title?.trim() || toPreview(n.body_text) || "Untitled"}</div>
                  <div className="ws-rc-snippet">{toPreview(n.body_text) || "—"}</div>
                  <div className="ws-rc-status"><span className="lg">{label}</span><span className="sm">{shortLabel}</span></div>
                  <button type="button" className="ws-rc-more" aria-label="More options" onClick={(e) => { e.stopPropagation(); setTileMenuId(n.id); }}>•••</button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {daily && <>
        {pinnedNotes.length > 0 && <div className="dw-pinned" aria-label="Pinned notes">{pinnedNotes.map(n => <button key={n.id} type="button" onClick={() => void openDailyNote(n)}><span className="dw-star">★</span>{n.title.trim() || "Untitled"}</button>)}</div>}
        <div className="dw-tabs"><div className="dw-tablist" role="tablist" aria-label="Open notes">{orderedNotes.map((n,index) => <div key={n.id} className={`dw-tab${n.id === activeId ? " active" : ""}${!n.pinned && orderedNotes[index-1]?.pinned ? " divider" : ""}`}>
          <button type="button" role="tab" aria-selected={n.id === activeId} onClick={() => void openDailyNote(n)}>{n.pinned && <span className="dw-star">★</span>}<span>{n.title.trim() || "Untitled"}</span></button>
          {canCloseWorkspaceTab(n,orderedNotes) && <button type="button" className="dw-close" aria-label={`Close ${n.title.trim() || "Untitled"}`} onClick={() => void closeNote(n)}>×</button>}
        </div>)}</div>{allNotesPicker}</div>
      </>}
      {!daily && openNotes.length > 0 && (

        <div className={`ws-tabsrow${openNotes.length === 1 ? " one" : ""}${tabsOver ? " over" : ""}`}>
        <div className="ws-notetabs" role="tablist" ref={tabsRef}>
          {openNotes.map((n) => (
            <button
              key={n.id}
              role="tab"
              aria-selected={n.id === activeId}
              className={`ws-notetab ${n.id === activeId ? "active" : ""}${dragOverTab === n.id ? " dragover" : ""}`}
              onClick={() => setActiveId(n.id)}
              draggable={!guest && !isHistory}
              onDragStart={(e) => { dragTabRef.current = n.id; e.dataTransfer.effectAllowed = "move"; }}
              onDragOver={(e) => { if (dragTabRef.current) { e.preventDefault(); setDragOverTab(n.id); } }}
              onDragLeave={() => setDragOverTab((c) => (c === n.id ? null : c))}
              onDrop={async (e) => {
                e.preventDefault();
                const from = dragTabRef.current; dragTabRef.current = null; setDragOverTab(null);
                if (!from) return;
                const ids = await saveReorder(openNotes, from, n.id);
                if (ids) qc.invalidateQueries({ queryKey: ["workspace-items", userId] });
              }}
              title={n.title || "Untitled"}
            >
              {n.kind === "study" && <span className="ws-sdot" aria-label="Study" />}
              {n.title?.trim() || "Untitled"}
              {libraryDesign && <span role="button" tabIndex={0} aria-label={`Close ${n.title?.trim() || "Untitled"}`} onClick={e=>{e.stopPropagation();void closeNote(n);}} onKeyDown={e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();e.stopPropagation();void closeNote(n);}}}>×</span>}
            </button>
          ))}
        </div>
        <button type="button" className="ws-opencount" aria-haspopup="dialog" aria-expanded={openSheet !== null} onClick={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          setSheetAnchor(window.matchMedia("(min-width: 900px)").matches ? { top: Math.max(12, Math.min(r.bottom + 6, window.innerHeight - 480)), right: Math.max(12, window.innerWidth - r.right) } : null);
          setOpenSheet("list");
        }}>{openNotes.length} open <span aria-hidden="true">▾</span></button>
        </div>
      )}

      {itemsQ.isLoading ? (
        <div className="ws-empty-body">Loading…</div>
      ) : !activeNote ? (
        <div className="ws-empty-body">
          {libraryDesign ? <><strong style={{color:"var(--foreground)",marginBottom:8}}>Nothing open right now</strong><span>Choose Resume on a study above, or open a book, topic or word from your library. Studies you open show up here as tabs.</span></> : studiesOnly ? "No studies open. Tap any study above to open it here." : isHistory ? "No notes were created on this day." : "No open notes. Start a new one to begin."}
        </div>
      ) : (
        <NoteBody daily={daily} onPin={() => togglePin.mutate(activeNote)} onPick={() => setAllNotesOpen(true)} onClose={canCloseWorkspaceTab(activeNote,orderedNotes) ? () => void closeNote(activeNote) : undefined} key={activeNote.id} apiRef={noteApiRef} item={activeNote} logDate={logDate} folderName={activeNote.folder_id ? folderNames[activeNote.folder_id] : undefined} bookName={bookName} studiesMode={studiesOnly} isFocused={isFocused} onToggleFocus={onToggleFocus} userId={userId} guest={guest} onGuestGate={onGuestGate} onTitleChange={() => { /* live tab label */ }} onGuestUpdate={(patch) => setGuestItems((cur) => cur.map((i) => (i.id === activeNote.id ? { ...i, ...patch, updated_at: new Date().toISOString() } : i)))} />
      )}

      {!daily && !isHistory && !studiesOnly && (
        <div className="ws-library-strip">
          <div className="ws-library-head">
            <span className="lbl">from your library</span>
            <Link to="/notes">Open library →</Link>
          </div>
          {libraryItems.length === 0 ? (
            <div className="ws-libempty">Nothing filed away yet. Save a note to start your library.</div>
          ) : (
            <>
            <div className="ws-libchips">
              {libraryItems.map((it) => (
                <button key={it.id} type="button" className="ws-libchip" title={it.title?.trim() || toPreview(it.body_text) || "Untitled"} onClick={() => reopen.mutate(it.id)}>
                  {it.title?.trim() || toPreview(it.body_text) || "Untitled"}
                </button>
              ))}
              {libraryTotal > libraryItems.length && <Link to="/notes" className="ws-libchip more" aria-label={`${libraryTotal - libraryItems.length} more in your library`}>+{libraryTotal - libraryItems.length}</Link>}
            </div>
            <div className="ws-libgrid">
              {libraryItems.map((it) => (
                <button key={it.id} className="ws-libitem" onClick={() => reopen.mutate(it.id)}>
                  {it.kind === "study" && <span className="ws-sdot" aria-label="Study" />}
                  <b>{it.title?.trim() || toPreview(it.body_text) || "Untitled"}</b>
                  {it.tags[0] ? <span className="tg"> · #{it.tags[0]}</span> : null}
                </button>
              ))}
            </div>
            </>
          )}
        </div>
      )}

      {openSheet === "list" && (
        <Sheet title={`Open ${nounPlural} · ${openNotes.length}`} anchor={sheetAnchor} onClose={() => setOpenSheet(null)}>
          {openNotes.map((n) => {
            const tagColor = n.tags[0] ? parentTagColors[n.tags[0]] : undefined;
            const name = n.title?.trim() || "Untitled";
            return (
              <div key={n.id} className="ws-sheet-line">
                <button type="button" className={`ws-sheet-row${n.id === activeId ? " on" : ""}`} aria-current={n.id === activeId ? "true" : undefined} onClick={() => { setActiveId(n.id); setOpenSheet(null); }}>
                  <span className="ws-sheet-dot" style={n.kind === "study" ? { background: "var(--accent)" } : tagColor ? { background: tagColor } : undefined} />
                  <span className="t">{name}</span>
                  {n.kind === "study" && !studiesOnly && <span className="sub">Study</span>}
                </button>
                <button type="button" className="ws-sheet-close" aria-label={`Close ${name}`} onClick={() => { void closeNote(n); if (openNotes.length <= 1) setOpenSheet(null); }}>×</button>
              </div>
            );
          })}
          {!isHistory && (
            <button type="button" className="ws-sheet-row add" onClick={() => { setPickQ(""); setOpenSheet("pick"); }}>+ Open another {noun}</button>
          )}
        </Sheet>
      )}

      {openSheet === "pick" && (
        <Sheet title={`Open another ${noun}`} anchor={sheetAnchor} onClose={() => setOpenSheet(null)}>
          <input className="ws-sheet-search" placeholder={`Search your filed ${nounPlural}…`} value={pickQ} onChange={(e) => setPickQ(e.target.value)} aria-label={`Search your filed ${nounPlural}`} />
          {pickable.length === 0 ? (
            <div className="ws-sheet-empty">{pickQ.trim() ? "Nothing matches." : `Nothing filed away yet.`}</div>
          ) : pickable.map((it) => (
            <button key={it.id} type="button" className="ws-sheet-row" onClick={() => { reopen.mutate(it.id); setOpenSheet(null); }}>
              <span className="ws-sheet-dot" style={it.kind === "study" ? { background: "var(--accent)" } : it.tags[0] && parentTagColors[it.tags[0]] ? { background: parentTagColors[it.tags[0]] } : undefined} />
              <span className="t">{it.title?.trim() || toPreview(it.body_text) || "Untitled"}</span>
              <span className="sub">{new Date(it.updated_at).toLocaleDateString(undefined, { month: "short", day: "numeric" })}</span>
            </button>
          ))}
          {!studiesOnly && <Link to="/notes" className="ws-sheet-row add" style={{ textDecoration: "none" }}>Open library →</Link>}
        </Sheet>
      )}

      {tileMenuItem && (
        <Sheet title={tileMenuItem.title?.trim() || toPreview(tileMenuItem.body_text) || "Untitled"} onClose={() => setTileMenuId(null)}>
          <button type="button" className="ws-sheet-row" onClick={() => { togglePin.mutate(tileMenuItem); setTileMenuId(null); }}>{tileMenuItem.pinned ? "Unpin" : "Pin"}</button>
          <button type="button" className="ws-sheet-row" onClick={() => { hideFromRecent.mutate(tileMenuItem); setTileMenuId(null); }}>Hide from this row</button>
        </Sheet>
      )}

      {previewItem && (
        <div className="ws-ov" onClick={() => setPreviewId(null)}>
          <div className="ws-ov-panel" onClick={(e) => e.stopPropagation()}>
            <div className="ws-ov-head">
              <div className="ws-ov-mode">◷ Viewing · not editing</div>
              <div className="ws-ov-actions">
                <button
                  className={`ws-ov-btn pin ${previewItem.pinned ? "active" : ""}`}
                  onClick={() => togglePin.mutate(previewItem)}
                >{previewItem.pinned ? "★ Pinned" : "☆ Pin"}</button>
                <button
                  className="ws-ov-btn primary"
                  onClick={() => {
                    const id = previewItem.id;
                    setPreviewId(null);
                    if (previewItem.status === "closed") reopen.mutate(id);
                    else setActiveId(id);
                  }}
                >Edit note</button>
                <button className="ws-ov-btn" onClick={() => setPreviewId(null)}>Close</button>
              </div>
            </div>
            <div className="ws-ov-body">
              <h3>{previewItem.title?.trim() || "Untitled"}</h3>
              <div className="body">
                {previewItem.body && Object.keys(previewItem.body).length ? (
                  <WorkspaceEditor
                    key={previewItem.id}
                    userId={previewItem.user_id}
                    initialJSON={previewItem.body}
                    onChange={() => {}}
                    editable={false}
                  />
                ) : (
                  <div style={{ whiteSpace: "pre-wrap" }}>{previewItem.body_text || "—"}</div>
                )}
              </div>
              <div className="ws-ov-meta">
                Created {new Date(previewItem.created_at).toLocaleString()} · last edited {new Date(previewItem.updated_at).toLocaleString()}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}


function Sheet({ title, onClose, children, anchor }: { title: string; onClose: () => void; children: ReactNode; /** Desktop: hang as a popover at this spot instead of a bottom sheet. */ anchor?: { top: number; right: number } | null }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);
  if (typeof document === "undefined") return null;
  return createPortal(
    <>
      <div className={`ws-sheet-bg${anchor ? " pop" : ""}`} onClick={onClose} />
      <div className={`ws-sheet${anchor ? " pop" : ""}`} style={anchor ? { top: anchor.top, right: anchor.right } : undefined} role="dialog" aria-modal="true" aria-label={title}>
        <div className="ws-sheet-head">
          <h3>{title}</h3>
          <button type="button" className="ws-sheet-x" aria-label="Close" onClick={onClose}>✕</button>
        </div>
        {children}
      </div>
    </>,
    document.body,
  );
}

function NoteBody({
  item,
  userId,
  onTitleChange,
  guest = false,
  onGuestGate,
  onGuestUpdate,
  logDate,
  folderName,
  bookName,
  studiesMode = false,
  isFocused = false,
  onToggleFocus,
  apiRef,
  daily = false, onPin, onPick, onClose,
}: {
  daily?: boolean;
  onPin?: () => void;
  onPick?: () => void;
  onClose?: () => void;
  apiRef?: MutableRefObject<{ fileAway: () => Promise<void>; flush: () => Promise<void> } | null>;
  studiesMode?: boolean;
  isFocused?: boolean;
  onToggleFocus?: () => void;
  logDate?: string;
  folderName?: string;
  bookName?: (abbr: string) => string;
  item: WorkspaceItem;
  userId: string;
  onTitleChange?: (title: string) => void;
  guest?: boolean;
  onGuestGate?: (kind: "type" | "save") => void;
  onGuestUpdate?: (patch: Partial<WorkspaceItem>) => void;
}) {
  const qc = useQueryClient();
  const { colors: tagColors, setColor: setTagColor } = useTagColors(userId, guest);
  const [openColorFor, setOpenColorFor] = useState<string | null>(null);
  const [title, setTitle] = useState(item.title);
  const [tags, setTags] = useState<string[]>(item.tags);
  const [tagDraft, setTagDraft] = useState("");
  const [savedFlash, setSavedFlash] = useState(false);
  const [hasPendingPatch, setHasPendingPatch] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingPatchRef = useRef<Record<string, unknown> | null>(null);
  const inFlightRef = useRef(false);
  const accessTokenRef = useRef<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (!hasPendingPatch && !saving && !pendingPatchRef.current && !inFlightRef.current) setTags(item.tags);
  }, [item.tags, hasPendingPatch, saving]);

  useEffect(() => {
    setTitle(item.title);
    setTags(item.tags);
  }, [item.id]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (guest) return;
    let mounted = true;
    void supabase.auth.getSession().then(({ data }) => {
      if (mounted) accessTokenRef.current = data.session?.access_token ?? null;
    });
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      accessTokenRef.current = session?.access_token ?? null;
    });
    return () => {
      mounted = false;
      data.subscription.unsubscribe();
    };
  }, [guest]);

  // Core save: merges the buffered patch and writes once. Safe to call
  // repeatedly — if a save is already in flight it re-runs after it settles
  // so the newest keystrokes are never dropped.
  const flushSave = async (keepalive = false) => {
    if (guest) return;
    if (timerRef.current) { clearTimeout(timerRef.current); timerRef.current = null; }
    if (!pendingPatchRef.current) return;
    if (inFlightRef.current) {
      if (keepalive) {
        const lastChancePatch = pendingPatchRef.current;
        pendingPatchRef.current = null;
        setHasPendingPatch(false);
        sendWorkspaceKeepalive(item.id, lastChancePatch, accessTokenRef.current);
      }
      return;
    }
    const patch = pendingPatchRef.current;
    pendingPatchRef.current = null;
    setHasPendingPatch(false);
    inFlightRef.current = true;
    setSaving(true);
    try {
      if (keepalive) {
        const ok = sendWorkspaceKeepalive(item.id, patch, accessTokenRef.current);
        if (!ok) {
          const { error } = await supabase.from("workspace_items" as any).update(patch).eq("id", item.id);
          if (error) throw error;
        }
      } else {
        const { error } = await supabase.from("workspace_items" as any).update(patch).eq("id", item.id);
        if (error) throw error;
      }
      qc.setQueryData<WorkspaceItem[]>(["workspace-items", userId], (cur) =>
        (cur ?? []).map((workspaceItem) =>
          workspaceItem.id === item.id
            ? ({ ...workspaceItem, ...patch, updated_at: new Date().toISOString() } as WorkspaceItem)
            : workspaceItem,
        ),
      );
      if (typeof patch["title"] === "string") syncStudyTitle(qc, userId, item.id, patch["title"]);
      setSavedFlash(true);
      setTimeout(() => setSavedFlash(false), 1400);
      // Refresh list quietly so tab titles / library reflect the latest
      // without disturbing the active editor.
      qc.invalidateQueries({ queryKey: ["workspace-items", userId], refetchType: "none" });
    } catch (e) {
      // Put the patch back (merged under any newer edits) so we retry.
      pendingPatchRef.current = { ...(patch as any), ...(pendingPatchRef.current ?? {}) };
      setHasPendingPatch(true);
      console.error("workspace save failed", e);
    } finally {
      inFlightRef.current = false;
      setSaving(false);
      if (pendingPatchRef.current) flushSave();
    }
  };

  const scheduleSave = (patch: Record<string, unknown>) => {
    if (guest) {
      onGuestUpdate?.(patch as Partial<WorkspaceItem>);
      onGuestGate?.("type");
      return;
    }
    pendingPatchRef.current = { ...(pendingPatchRef.current ?? {}), ...patch };
    setHasPendingPatch(true);
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => { void flushSave(); }, 600);
  };

  // Flush on blur, tab hide (iOS PWA suspends aggressively), unmount, and
  // navigation. pagehide uses sendBeacon as a last-chance nonblocking write.
  useEffect(() => {
    const flush = () => { void flushSave(); };
    const flushLastChance = () => { void flushSave(true); };
    const onVis = () => { if (document.visibilityState === "hidden") flush(); };
    const onPageHide = () => flushLastChance();
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (pendingPatchRef.current || inFlightRef.current) {
        flushLastChance();
        e.preventDefault();
        e.returnValue = "";
      }
    };
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("pagehide", onPageHide);
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => {
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("pagehide", onPageHide);
      window.removeEventListener("beforeunload", onBeforeUnload);
      if (timerRef.current) clearTimeout(timerRef.current);
      void flushSave(true);
    };
  }, [item.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const removeItem = useMutation({
    mutationFn: async () => {
      if (guest) return;
      const photos = await galleryPathsOfItem(item.id);
      const { error } = await supabase.from("workspace_items" as any).delete().eq("id", item.id);
      if (error) throw error;
      void removeUnusedPhotos(photos);
    },
    onSuccess: () => { if (!guest) { qc.invalidateQueries({ queryKey: ["workspace-items", userId] }); qc.invalidateQueries({ queryKey: ["study-links"] }); } },
  });

  const isStudy = item.kind === "study";
  const topicsQ = useAllTopics();
  const [studyBooks, setStudyBooks] = useState<string[]>(item.books_of_bible ?? []);
  const [studyTopics, setStudyTopics] = useState<string[]>(((item as any).topic_ids as string[] | null) ?? []);
  const saveStudyMeta = async (patch: { books_of_bible?: string[]; topic_ids?: string[] }) => {
    if (patch.books_of_bible) setStudyBooks(patch.books_of_bible);
    if (patch.topic_ids) setStudyTopics(patch.topic_ids);
    if(guest) {onGuestUpdate?.(patch); return;}
    const { error } = await supabase.from("workspace_items" as any).update(patch).eq("id", item.id);
    if (!error) qc.invalidateQueries({ queryKey: ["workspace-items", userId] });
  };
  const bodyRef = useRef<HTMLDivElement>(null);
  const latestRef = useRef({ title: item.title, text: item.body_text });
  const continuedRef = useRef(false);
  const noteStudyEdit = (text: string) => {
    latestRef.current.text = text;
    if (!isStudy || guest || continuedRef.current || !logDate) return;
    if (text === (item.body_text ?? "")) return;
    continuedRef.current = true;
    void markStudyContinued(userId, logDate, item.id).then((changed) => {
      if (changed) qc.invalidateQueries({ queryKey: ["study-links", userId, logDate] });
    });
  };

  const close = useMutation({
    mutationFn: async () => {
      if (guest) return;
      if (isStudy && isEmptyStudy(latestRef.current.title, latestRef.current.text)) {
        const photos = await galleryPathsOfItem(item.id);
        const { error } = await supabase.from("workspace_items" as any).delete().eq("id", item.id);
        if (error) throw error;
        void removeUnusedPhotos(photos);
        qc.invalidateQueries({ queryKey: ["study-links"] });
        return;
      }
      const { error } = await supabase.from("workspace_items" as any).update({ status: "closed" }).eq("id", item.id);
      if (error) throw error;
    },
    onSuccess: () => { if (!guest) qc.invalidateQueries({ queryKey: ["workspace-items", userId] }); },
  });

  const fileAway = async () => {
    if (guest) { onGuestGate?.("save"); return; }
    await flushSave();
    close.mutate();
  };
  const fileAwayRef = useRef(fileAway);
  fileAwayRef.current = fileAway;
  useEffect(() => {
    if (!apiRef) return;
    apiRef.current = { fileAway: () => fileAwayRef.current(), flush: () => flushSave() };
    return () => { apiRef.current = null; };
  }, [apiRef]);

  const [inlineNotes, setInlineNotes] = useStored<"on" | "off">(`cc-margin-inline:${userId}`, "on", ["on", "off"]);
  const [menuOpen, setMenuOpen] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  useEffect(() => {
    if (!menuOpen && !addOpen) return;
    const onDown = (e: MouseEvent | TouchEvent) => {
      const t = e.target as HTMLElement | null;
      if (!t?.closest) return;
      if (menuOpen && !t.closest(".ws-nmenu") && !t.closest(".ws-more")) setMenuOpen(false);
      if (addOpen && !t.closest(".ws-addwrap") && !t.closest("[data-radix-popper-content-wrapper]") && !t.closest("[role='dialog']")) setAddOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("touchstart", onDown, { passive: true });
    return () => { document.removeEventListener("mousedown", onDown); document.removeEventListener("touchstart", onDown); };
  }, [menuOpen, addOpen]);

  const addTag = (t: string) => {
    const clean = t.trim().replace(/^#/, "").toLowerCase();
    if (!clean || tags.includes(clean)) return;
    const next = [...tags, clean];
    setTags(next);
    scheduleSave({ tags: next });
  };
  const removeTag = (t: string) => {
    const next = tags.filter((x) => x !== t);
    setTags(next);
    scheduleSave({ tags: next });
  };

  const addTabRef = useRef<(() => void) | null>(null);
  const [addMenuOpen, setAddMenuOpen] = useState(false);
  const [editTitle, setEditTitle] = useState(false);
  const [addKind, setAddKind] = useState<null | "book" | "topic" | "tag">(null);
  const docHeader = (
    <>
      <div className="ws-titlerow">
      {daily && !editTitle && <button type="button" className="dw-title-pick" aria-label="Choose a note" onClick={onPick}>{title.trim() || "Untitled"} <span>⌄</span></button>}
      <input
        aria-label="Note title"
        className={`ws-note-title${editTitle ? " dw-edit-title" : ""}`}
        onBlur={() => setEditTitle(false)}
        placeholder={isStudy ? "Untitled study" : "Untitled note"}
        value={title}
        onChange={(e) => {
          setTitle(e.target.value);
          latestRef.current.title = e.target.value;
          onTitleChange?.(e.target.value);
          scheduleSave({ title: e.target.value });
        }}
      />
        {daily && <>
          <button type="button" className="dw-star" aria-label={item.pinned ? "Unpin this note" : "Pin this note"} aria-pressed={!!item.pinned} onClick={onPin}>{item.pinned ? "★" : "☆"}</button>
          <Popover open={addMenuOpen} onOpenChange={open => { setAddMenuOpen(open); if(!open) setAddKind(null); }}>
            <PopoverTrigger asChild><button type="button" className="dw-add" aria-label="Add note property or tab"><span className="dw-add-desktop">+ Add</span><span className="dw-add-mobile">+</span></button></PopoverTrigger>
            <PopoverContent align="end" className="dw-add-menu" style={{zIndex:250}} onCloseAutoFocus={e => e.preventDefault()}>
              {!addKind ? <>
                <button type="button" onClick={() => setAddKind("book")}>Book</button>
                <button type="button" onClick={() => setAddKind("topic")}>Topic</button>
                <button type="button" onClick={() => setAddKind("tag")}>Tag</button>
                <span>Note type</span><button type="button" aria-pressed={!isStudy} onClick={() => scheduleSave({kind:"note"})}>Note {!isStudy ? "✓" : ""}</button><button type="button" aria-pressed={isStudy} onClick={() => scheduleSave({kind:"study"})}>Study {isStudy ? "✓" : ""}</button>
                <button type="button" onClick={() => {setAddMenuOpen(false);addTabRef.current?.();}}>Tab in this note</button>
                <button type="button" className="dw-rename" onClick={() => {setEditTitle(true);setAddMenuOpen(false);requestAnimationFrame(() => bodyRef.current?.querySelector<HTMLInputElement>(".ws-note-title")?.focus());}}>Rename note</button>
              </> : <><button type="button" onClick={() => setAddKind(null)}>← Add</button>
                {addKind === "book" && <BookTagger values={studyBooks} allowVarious propertyRow onToggle={abbr => void saveStudyMeta({books_of_bible:studyBooks.includes(abbr) ? studyBooks.filter(x => x !== abbr) : [...studyBooks,abbr]})} />}
                {addKind === "topic" && <TopicPicker value={studyTopics} propertyRow onChange={next => void saveStudyMeta({topic_ids:next})} />}
                {addKind === "tag" && <TagMultiSelect userId={userId} guest={guest} selected={tags} colors={tagColors} onToggle={t => tags.includes(t) ? removeTag(t) : addTag(t)} onCreate={addTag} onDeleted={removeTag} draft={tagDraft} setDraft={setTagDraft} />}
              </>}
            </PopoverContent>
          </Popover>
          {onClose && <button type="button" className="dw-title-close" aria-label="Close this note" onClick={onClose}>×</button>}
        </>}
        <button type="button" className="ws-more" aria-label={`${isStudy ? "Study" : "Note"} options`} aria-haspopup="menu" aria-expanded={menuOpen} onClick={() => setMenuOpen((v) => !v)}>•••</button>
        {menuOpen && (
          <div className="ws-nmenu" role="menu">
            {!guest && (
              <button type="button" role="menuitemcheckbox" aria-checked={inlineNotes === "on"} onClick={() => setInlineNotes(inlineNotes === "on" ? "off" : "on")}>
                Notes inline <span className="state">{inlineNotes === "on" ? "On" : "Off"}</span>
              </button>
            )}
            {onToggleFocus && <button type="button" role="menuitem" onClick={() => { setMenuOpen(false); onToggleFocus(); }}>Focus</button>}
            <button type="button" role="menuitem" onClick={() => { setMenuOpen(false); void fileAway(); }}>Save &amp; file away</button>
            <button type="button" role="menuitem" className="del" onClick={() => { setMenuOpen(false); setConfirmDelete(true); }}>Delete</button>
          </div>
        )}
      </div>

      <div className={`ws-props${addOpen ? " add-open" : ""}`}>
      {(isStudy || daily) && (
        <div className="ws-chiprow">
          {!daily && <span className="ws-chip study">Study</span>}
          {folderName && <span className="ws-chip">{folderName}</span>}
          {guest ? (item.books_of_bible ?? []).map((b) => (
            <span key={b} className="ws-chip">{bookName ? bookName(b) : b}</span>
          )) : (
            <>
              {studyBooks.map((abbr) => (
                <span key={abbr} className="ws-chip doc-property-book">
                  {bookName ? bookName(abbr) : abbr}
                  <Button type="button" variant="ghost" className="doc-property-remove" aria-label={`Remove book ${bookName ? bookName(abbr) : abbr}`} onClick={() => void saveStudyMeta({ books_of_bible: studyBooks.filter((x) => x !== abbr) })}>×</Button>
                </span>
              ))}
              {studyTopics.map((id) => {
                const topic = topicsQ.data?.find((t) => t.id === id);
                if (!topic) return null;
                const name = topic.display_name ?? topic.name;
                return <span key={id} className="ws-chip doc-property-topic">{name}<Button type="button" variant="ghost" className="doc-property-remove" aria-label={`Remove topic ${name}`} onClick={() => void saveStudyMeta({ topic_ids: studyTopics.filter((x) => x !== id) })}>×</Button></span>;
              })}
            </>
          )}
        </div>
      )}

      <div className="ws-tagrow" onClick={(e) => {
        if (!(e.target as HTMLElement).closest(".ws-tag")) setOpenColorFor(null);
      }}>
        {tags.map((t) => {
          const c = tagColors[t];
          const style = c ? { background: c, color: "#181A4D" } : undefined;
          return (
            <span key={t} className="ws-tag" style={style}>
              <span
                className="label"
                onClick={() => setOpenColorFor(openColorFor === t ? null : t)}
                title="Click to pick a color"
              >#{t}</span>
              <Button type="button" variant="ghost" className="doc-property-remove" onClick={() => removeTag(t)} aria-label={`Remove tag ${t}`}>×</Button>
              {openColorFor === t && (
                <div className="ws-tag-pop" onClick={(e) => e.stopPropagation()}>
                  <button
                    className={`ws-tag-sw reset ${!c ? "on" : ""}`}
                    title="No color"
                    onClick={() => { void setTagColor(t, null); setOpenColorFor(null); }}
                  />
                  {TAG_PALETTE.filter(isPickableColor).map((p) => (
                    <button
                      key={p.value}
                      className={`ws-tag-sw ${c === p.value ? "on" : ""}`}
                      style={{ background: p.value }}
                      title={p.name}
                      onClick={() => { void setTagColor(t, p.value); setOpenColorFor(null); }}
                    />
                  ))}
                </div>
              )}
            </span>
          );
        })}
      </div>

      <div className="ws-addwrap" style={daily ? {display:"none"} : undefined}>
        <button type="button" className="ws-addchip" aria-haspopup="menu" aria-expanded={addOpen} onClick={() => setAddOpen((v) => !v)}>+ Add</button>
        <div className="ws-adders">
      {!guest && isStudy && <>
        <BookTagger values={studyBooks} allowVarious propertyRow onToggle={(abbr) => void saveStudyMeta({ books_of_bible: studyBooks.includes(abbr) ? studyBooks.filter((x) => x !== abbr) : [...studyBooks, abbr] })} />
        <TopicPicker value={studyTopics} onChange={(next) => void saveStudyMeta({ topic_ids: next })} propertyRow />
      </>}
        <TagMultiSelect
          userId={userId}
          guest={guest}
          selected={tags}
          colors={tagColors}
          onToggle={(t) => (tags.includes(t) ? removeTag(t) : addTag(t))}
          onCreate={(t) => addTag(t)}
          onDeleted={(t) => removeTag(t)}
          draft={tagDraft}
          setDraft={setTagDraft}
        />
        </div>
      </div>
      </div>

    </>
  );

  const [barSlot, setBarSlot] = useState<HTMLElement | null>(null);
  const [barPinned, setBarPinned] = useState(false);
  // While focus is open nothing of the page behind may show (status-bar strip included).
  useEffect(() => {
    if (!isFocused) return;
    document.documentElement.classList.add("cc-focus-open");
    return () => document.documentElement.classList.remove("cc-focus-open");
  }, [isFocused]);

  return (
    <div className="ws-note-body" ref={bodyRef}>
      {isFocused && onToggleFocus && (
        <FocusBar slotRef={setBarSlot} pinned={barPinned} close={
          <button
            type="button"
            className="fb-close"
            aria-label="Close focus"
            onClick={async () => {
              await flushSave();
              onToggleFocus();
            }}
          >
            <FocusCloseIcon />
          </button>
        } />
      )}
      {studiesMode && (
        <div className="ws-studyhead">
          <span className="ws-chip study">Study</span>
          <span className="ws-studydate">{new Date(item.updated_at).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}</span>
          <span className="acts">
            <button type="button" className="ws-focus-btn" onClick={() => bodyRef.current?.querySelector<HTMLElement>(".ws-editor-content")?.focus()}>✎ Edit</button>
            {onToggleFocus && (
              <button type="button" className="ws-focus-btn" onClick={onToggleFocus}>{isFocused ? "✕ Exit focus" : "⛶ Focus"}</button>
            )}
          </span>
        </div>
      )}
      <DocPages
        dailyCard={daily}
        onAddTabReady={add => {addTabRef.current = add;}}
        header={docHeader}
        focused={isFocused}
        menuSlot={isFocused && onToggleFocus ? barSlot : undefined}
        onMenuPin={setBarPinned}
        item={item as any}
        userId={userId}
        onTextChange={noteStudyEdit}
        onSave={scheduleSave}
        onBlur={() => { void flushSave(); }}
        ignoreExternalUpdates={hasPendingPatch || saving}
        annotations={!guest}
      />

      <div className="ws-note-actions">
        <button className="ws-linkaction file" onClick={() => { void fileAway(); }}>Save &amp; file away</button>
        {isStudy && !guest && (
          <MoveToFolderButton userId={userId} itemId={item.id} currentFolderId={item.folder_id} />
        )}
        <button
          className="ws-linkaction del"
          onClick={() => setConfirmDelete(true)}
        >
          Delete
        </button>
        <span className="ws-savestatus">{saving || hasPendingPatch ? "Saving…" : savedFlash ? "Saved" : ""}</span>
      </div>

      <DeleteConfirmModal
        open={confirmDelete}
        title={isStudy ? "Delete this study?" : "Delete this note?"}
        message={`This ${isStudy ? "study" : "note"} and everything in it will be permanently removed. This can't be undone.`}
        busy={removeItem.isPending}
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() => { removeItem.mutate(); setConfirmDelete(false); }}
      />
    </div>
  );
}

function sendWorkspaceKeepalive(itemId: string, patch: Record<string, unknown>, accessToken: string | null) {
  try {
    const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
    const supabaseKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined;
    if (!supabaseUrl || !supabaseKey || !accessToken) return false;
    const url = `${supabaseUrl}/rest/v1/workspace_items?id=eq.${encodeURIComponent(itemId)}`;
    void fetch(url, {
      method: "PATCH",
      keepalive: true,
      headers: {
        apikey: supabaseKey,
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
        Prefer: "return=minimal",
      },
      body: JSON.stringify(patch),
    });
    return true;
  } catch {
    return false;
  }
}
