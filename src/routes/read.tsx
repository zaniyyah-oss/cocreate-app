import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AppShell } from "@/components/AppShell";
import { supabase } from "@/integrations/supabase/client";
import { deleteStudyOnly } from "@/lib/study-delete";
import { useBibleBooks } from "@/components/BookTagger";
import { useAllTopics, type TopicRow } from "@/components/TopicPicker";
import { PICKER_PALETTE, brandColor, type BrandColorKey } from "@/lib/brand-palette";
import { stripHtml } from "@/components/RichTextField";
import { formatBookRef } from "@/lib/scripture-ref";

import { WorkspaceEditor } from "@/components/workspace/WorkspaceEditor";
import { useAuth } from "@/components/saved-shared";
import { SavedDevotionalsSection } from "@/components/SavedDevotionals";
import { SavedContentPanel } from "@/components/SavedContentPanel";
import { StudyLibrary } from "@/components/read/StudyLibrary";

export const Route = createFileRoute("/read")({
  validateSearch: (s: Record<string, unknown>): { open?: string; anno?: string } => ({
    open: typeof s.open === "string" ? s.open : undefined,
    anno: typeof s.anno === "string" ? s.anno : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Read — CoCreate" },
      { name: "description", content: "Your Bible studies — folders, books, topics and the studies you have open." },
      { property: "og:title", content: "Read — CoCreate" },
      { property: "og:description", content: "Your Bible studies — folders, books, topics and the studies you have open." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ReadLibrary,
});

type RecentEntry = {
  id: string;
  entry_date: string | null;
  entry_title: string | null;
  scripture_reference: string | null;
  scripture_text: string | null;
  pray_text?: string | null;
  todo_text?: string | null;
  todo_items?: unknown;
  book_of_bible: string | null;
  books_of_bible: string[] | null;
  topic_ids: string[] | null;
};

/**
 * A study only belongs in Read once actual study notes have been written in the
 * body. A title, scripture reference, or book/topic tag alone is not enough —
 * those produce empty "No notes yet" rows.
 */
function hasSubstance(e: RecentEntry): boolean {
  return stripHtml(e.scripture_text ?? "").trim().length > 0;
}


function entryBooks(e: {
  book_of_bible: string | null;
  books_of_bible: string[] | null;
}): string[] {
  const arr = Array.isArray(e.books_of_bible) ? e.books_of_bible : [];
  if (arr.length > 0) return arr;
  return e.book_of_bible ? [e.book_of_bible] : [];
}

function useConfirmedCounts() {
  return useQuery({
    queryKey: ["read-confirmed-counts"],
    queryFn: async () => {
      const { data: userRes } = await supabase.auth.getUser();
      const uid = userRes?.user?.id;
      if (!uid) return {} as Record<string, number>;
      const { data, error } = await supabase
        .from("devotional_entries")
        .select("book_of_bible,books_of_bible")
        .eq("user_id", uid)
        .eq("book_confirmed", true);
      if (error) throw error;
      const counts: Record<string, number> = {};
      for (const row of data ?? []) {
        const books = entryBooks(row as any);
        for (const k of books) counts[k] = (counts[k] ?? 0) + 1;
      }
      return counts;
    },
    staleTime: 5 * 60_000,
    gcTime: 30 * 60_000,
    placeholderData: (prev: any) => prev,
    refetchOnWindowFocus: false,
  });
}

function useRecentStudies() {
  return useQuery({
    queryKey: ["read-recent-studies"],
    queryFn: async () => {
      const { data: userRes } = await supabase.auth.getUser();
      const uid = userRes?.user?.id;
      if (!uid) return [] as RecentEntry[];
      const { data, error } = await supabase
        .from("devotional_entries")
        .select("id,entry_date,entry_title,scripture_reference,scripture_text,book_of_bible,books_of_bible,book_confirmed,topic_ids")
        .eq("user_id", uid)
        .not("scripture_text", "is", null)
        .neq("scripture_text", "")
        .order("entry_date", { ascending: false })
        .limit(120);
      if (error) throw error;
      return ((data ?? []) as RecentEntry[]).filter(hasSubstance);
    },
    staleTime: 5 * 60_000,
    gcTime: 30 * 60_000,
    placeholderData: (prev: any) => prev,
    refetchOnWindowFocus: false,
  });
}

const RD_CSS = `
        .rd-wrap{
          width:100%;margin:0;box-sizing:border-box;padding:28px 32px 96px;
          font-family:var(--font-body);color:var(--foreground);
        }
        @media (min-width:1024px){.rd-wrap{padding-left:44px;padding-right:44px;}}
        .rd-topbar{display:flex;align-items:center;justify-content:space-between;gap:16px;flex-wrap:wrap;margin-bottom:36px;}
        .rd-tabs{
          display:inline-flex;background:var(--card);border-radius:999px;padding:5px;
          border:1.5px solid var(--border);
        }
        .rd-tabs button{
          border:none;background:transparent;padding:11px 26px;border-radius:999px;
          font-family:inherit;font-size:14px;font-weight:700;cursor:pointer;color:var(--muted-foreground);
          transition:all .15s ease;
        }
        .rd-tabs button.active{background:var(--primary);color:#fff;}

        .rd-subnav{
          display:inline-flex;gap:6px;background:var(--card);border:1.5px solid var(--border);
          border-radius:999px;padding:5px;width:fit-content;margin:0 0 32px;
        }
        .rd-subnav button{
          border:none;background:transparent;padding:11px 22px;border-radius:999px;
          font-family:inherit;font-size:14.5px;font-weight:700;cursor:pointer;color:var(--muted-foreground);
          transition:background .15s ease, color .15s ease;
        }
        .rd-subnav button.active{background:var(--primary);color:var(--primary-foreground);}
        .rd-subnav button:not(.active):hover{color:var(--foreground);}
        .rd-panel{animation:rdFade .18s ease;}
        @keyframes rdFade{from{opacity:0;transform:translateY(4px);}to{opacity:1;transform:none;}}
        .rd-tabsub{font-size:15px;color:var(--foreground);max-width:640px;line-height:1.5;margin:-8px 0 28px;}
        .rd-studybar{display:flex;align-items:center;justify-content:space-between;gap:16px;flex-wrap:wrap;margin:0 0 28px;}
        .rd-studybar-left{display:flex;align-items:center;gap:12px;flex-wrap:wrap;}
        .rd-newstudy{display:inline-flex;align-items:center;gap:8px;background:var(--tint);color:var(--foreground);border:none;font-family:inherit;font-size:14px;font-weight:800;padding:11px 20px;border-radius:999px;cursor:pointer;transition:background .15s ease;}
        .rd-newstudy:hover{background:var(--olive);}
        .rd-newstudy:disabled{opacity:.6;cursor:default;}
        .rd-filtertoggle{display:inline-flex;align-items:center;gap:8px;background:var(--card);border:1.5px solid var(--border);color:var(--foreground);font-family:inherit;font-size:13.5px;font-weight:700;padding:11px 18px;border-radius:999px;cursor:pointer;transition:border-color .15s ease, background .15s ease, color .15s ease;}
        .rd-filtertoggle:hover{border-color:var(--accent);}
        .rd-filtertoggle.hasfilter{border-color:var(--teal-ink);color:var(--teal-ink);}
        .rd-filtertoggle.open{background:var(--primary);color:var(--primary-foreground);border-color:var(--foreground);}
        .rd-filtertoggle .rd-caret{font-size:10px;transition:transform .15s ease;}
        .rd-filtertoggle.open .rd-caret{transform:rotate(180deg);}
        .rd-fcount{background:#0F4A42;color:#fff;border-radius:999px;font-size:10px;padding:1px 7px;font-weight:800;min-width:16px;text-align:center;}
        .rd-filtertoggle.open .rd-fcount{background:rgba(251,248,237,.25);color:var(--primary-foreground);}
        .rd-filter-drawer{background:var(--card);border:1.5px solid var(--border);border-radius:16px;padding:22px 24px;margin:0 0 28px;animation:rdFade .18s ease;}
        .rd-frow{margin-bottom:20px;}
        .rd-frow:last-child{margin-bottom:0;}
        .rd-flabel{font-family:var(--font-heading);font-size:11px;font-weight:800;letter-spacing:0.12em;text-transform:uppercase;color:var(--muted-foreground);margin-bottom:10px;}
        .rd-topicpills{display:flex;flex-wrap:wrap;gap:8px;align-items:center;}
        .rd-tpill{display:inline-flex;align-items:center;gap:8px;font-size:13px;font-weight:800;padding:10px 18px;border-radius:999px;letter-spacing:0.12em;text-transform:uppercase;border:none;cursor:pointer;font-family:var(--font-body);transition:transform .12s ease,box-shadow .12s ease,opacity .12s ease;opacity:.92;}
        .rd-tpill:hover{opacity:1;transform:translateY(-1px);}
        .rd-tpill.on{opacity:1;box-shadow:0 0 0 2px var(--foreground);}
        .rd-tpill .rd-tcount{display:inline-grid;place-items:center;min-width:20px;height:20px;padding:0 5px;border-radius:999px;background:rgba(255,255,255,.55);color:var(--foreground);font-size:11px;font-weight:800;letter-spacing:0;}
        .rd-tpill.dark .rd-tcount{background:rgba(255,255,255,.25);color:#fff;}
        .rd-tpill.clear{background:transparent;border:1.5px dashed var(--border);color:var(--muted-foreground);text-transform:none;letter-spacing:0;opacity:1;}


        .rd-allstudies{
          display:inline-flex;align-items:center;gap:8px;color:var(--teal-ink);
          font-size:14px;font-weight:700;text-decoration:none;
        }
        .rd-allstudies:hover{color:var(--teal-ink);}

        .rd-eyebrow{font-family:var(--font-heading);
          font-size:12px;font-weight:800;letter-spacing:0.12em;text-transform:uppercase;color:var(--teal-ink);
          margin-bottom:14px;
        }
        .rd-h1{
          font-family:var(--font-heading);font-weight:900;
          font-size:46px;line-height:1;letter-spacing:-.02em;margin:0 0 16px;color:var(--foreground);
        }
        .rd-sub{font-size:16px;line-height:1.5;color:var(--foreground);max-width:640px;margin:0 0 28px;}

        .rd-build{
          background:var(--primary);color:var(--primary-foreground);border:1.5px solid var(--foreground);border-radius:16px;
          padding:22px 24px;margin:0 0 26px;
        }
        .rd-build-copy h2{font-family:var(--font-heading);font-size:20px;font-weight:900;margin:0 0 6px;color:var(--primary-foreground);}
        .rd-build-copy p{font-size:13px;line-height:1.5;margin:0;color:rgba(251,248,237,.82);max-width:520px;}
        .rd-build-lens{display:flex;flex-wrap:wrap;gap:10px;margin:16px 0;}
        .rd-lencard{
          display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;
          background:var(--background);border:1.5px solid var(--border);border-radius:12px;padding:12px 18px;
          text-decoration:none;color:var(--foreground);transition:all .15s ease;min-height:58px;min-width:74px;
        }
        .rd-lencard:hover{border-color:var(--accent);transform:translateY(-1px);}
        .rd-lencard .n{font-family:var(--font-body);font-size:18px;font-weight:900;line-height:1;}
        .rd-lencard .l{font-family:var(--font-heading);font-size:9px;font-weight:700;letter-spacing:0.12em;text-transform:uppercase;color:var(--muted-foreground);}
        .rd-build-cta{
          display:inline-flex;align-items:center;gap:6px;background:var(--tint);color:var(--foreground);
          text-decoration:none;font-size:13px;font-weight:800;padding:10px 18px;border-radius:999px;
        }
        .rd-build-cta:hover{background:var(--olive);}
        /* Compact the devotional-builder hero on mobile so saved devotionals stay above the fold. */
        @media (max-width:640px){
          .rd-topbar{margin-bottom:22px;}
          .rd-tabs button{padding:9px 18px;font-size:13px;}
          .rd-subnav{margin-bottom:14px;}
          .rd-tabsub{margin:-2px 0 14px;font-size:12px;line-height:1.4;}
          .rd-h1{font-family:var(--font-heading);font-size:32px;margin-bottom:12px;}
          .rd-eyebrow{margin-bottom:10px;}
          .rd-wrap{padding:20px 16px 96px;}
          /* Study bar: buttons on one line, smaller */
          .rd-studybar{margin:0 0 16px;gap:8px;}
          .rd-studybar-left{gap:8px;width:100%;}
          .rd-newstudy{padding:8px 14px;font-size:12px;}
          .rd-filtertoggle{padding:8px 14px;font-size:12px;}
          .rd-allstudies{display:none;}
          .rd-viewtoggle button{padding:6px 12px;font-size:11px;}
          /* 2-column tile grid on mobile */
          .rd-recent-grid{grid-template-columns:1fr 1fr!important;gap:10px!important;}
          .rd-card{padding:12px 13px;gap:7px;border-radius:12px;}
          .rd-card-title{font-family:var(--font-heading);font-size:14px;line-height:1.2;}
          .rd-card-meta{font-size:11px;}
          .rd-card-snip{font-size:12px;line-height:1.4;-webkit-line-clamp:2;}
          .rd-card-foot{font-size:10px;padding-top:6px;}
          .rd-pill{font-size:9px;padding:3px 9px;}
          .rd-iconbtn{width:24px;height:24px;}
          .rd-iconbtn svg{width:13px;height:13px;}
          .rd-section-label{font-size:11px;margin-bottom:8px;}
          .rd-recent-header{margin-bottom:8px;}
          .rd-build{
            display:flex;align-items:center;justify-content:space-between;gap:12px;
            padding:12px 14px;margin:0 0 14px;border-radius:14px;
          }
          .rd-build-copy h2{font-family:var(--font-heading);font-size:14px;margin:0;line-height:1.2;}
          .rd-build-copy p{display:none;}
          .rd-build-lens{display:none;}
          .rd-build-cta{padding:9px 15px;font-size:12px;flex-shrink:0;}
        }



        .rd-stat{
          display:inline-flex;align-items:center;gap:18px;background:var(--card);
          border:1.5px solid var(--border);border-radius:14px;padding:16px 22px;margin-bottom:44px;
        }
        .rd-stat .num{
          font-family:var(--font-body);font-size:42px;line-height:1;
          color:var(--teal-ink);font-weight:900;
        }
        .rd-stat .lbl{font-size:14px;line-height:1.3;color:var(--foreground);max-width:120px;}

        .rd-section-label{font-family:var(--font-heading);
          font-size:12px;font-weight:800;letter-spacing:0.12em;text-transform:uppercase;color:var(--muted-foreground);
          margin:0 0 14px;
        }

        .rd-grid{
          display:grid;grid-template-columns:repeat(13,minmax(0,1fr));gap:10px;margin-bottom:56px;
        }
        @media (max-width:1024px){.rd-grid{grid-template-columns:repeat(8,minmax(0,1fr));}}
        @media (max-width:640px){.rd-grid{grid-template-columns:repeat(4,minmax(0,1fr));}}

        .rd-chip{
          position:relative;display:flex;align-items:center;justify-content:center;
          padding:16px 8px;border-radius:12px;border:1.5px solid var(--border);background:var(--card);
          text-decoration:none;color:var(--muted-foreground);font-size:14px;font-weight:700;
          transition:all .15s ease;min-height:52px;
        }
        .rd-chip:hover{border-color:var(--accent);color:var(--foreground);}
        .rd-chip.on{
          background:color-mix(in srgb, #FFF4D6 var(--pastel-mix), var(--card));border-color:var(--accent);color:var(--foreground);
        }
        .rd-chip.on:hover{background:color-mix(in srgb, #FFEBB8 var(--pastel-mix), var(--card));}
        .rd-badge{
          position:absolute;top:-6px;right:-6px;background:var(--tint);color:var(--foreground);
          font-size:10px;font-weight:800;border-radius:999px;min-width:20px;height:20px;
          display:inline-flex;align-items:center;justify-content:center;padding:0 5px;
          border:2px solid var(--border);
        }

        .rd-recent-header{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:14px;}
        .rd-viewtoggle{display:inline-flex;background:var(--card);border:1.5px solid var(--border);border-radius:999px;padding:4px;}
        .rd-viewtoggle button{border:none;background:transparent;padding:7px 16px;border-radius:999px;font-family:inherit;font-size:12px;font-weight:700;cursor:pointer;color:var(--muted-foreground);letter-spacing:0.12em;text-transform:uppercase;}
        .rd-viewtoggle button.active{background:var(--primary);color:#fff;}
        .rd-listsort{display:inline-flex;gap:6px;align-items:center;font-size:11px;font-weight:800;letter-spacing:0.12em;text-transform:uppercase;color:var(--muted-foreground);}
        .rd-listsort select{appearance:none;-webkit-appearance:none;border:1.5px solid var(--border);background:var(--card);border-radius:999px;padding:6px 28px 6px 12px;font-family:inherit;font-size:12px;font-weight:700;color:var(--foreground);cursor:pointer;background-image:url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='12' height='8' viewBox='0 0 12 8'><path fill='%23181A4D' d='M6 8L0 0h12z'/></svg>");background-repeat:no-repeat;background-position:right 10px center;background-size:9px 6px;letter-spacing:normal;text-transform:none;}

        .rd-recent-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(280px,1fr));gap:18px;}
        @media (max-width:900px){.rd-recent-grid{grid-template-columns:1fr;}}
        .rd-card{
          background:var(--card);border:1.5px solid var(--border);border-radius:16px;padding:20px 22px;
          text-decoration:none;color:var(--foreground);display:flex;flex-direction:column;gap:12px;
          transition:border-color .15s ease;
        }
        .rd-card:hover{border-color:var(--accent);}
        .rd-card-top{display:flex;align-items:center;justify-content:space-between;}
        .rd-pill{font-family:var(--font-body);
          background:var(--accent);color:var(--accent-foreground);font-size:11px;font-weight:800;
          padding:6px 14px;border-radius:999px;letter-spacing:0.12em;text-transform:uppercase;
        }
        .rd-focus{
          display:inline-flex;align-items:center;gap:6px;background:var(--primary);border:1.5px solid var(--foreground);
          color:#fff;font-size:12px;font-weight:800;padding:6px 14px;border-radius:999px;cursor:pointer;
          font-family:inherit;letter-spacing:.04em;
        }
        .rd-focus:hover{background:#0F4A42;border-color:var(--teal-ink);}
        .rd-card-title{
          font-family:var(--font-heading);font-size:22px;font-weight:900;
          line-height:1.15;margin:4px 0 0;color:var(--foreground);
        }
        .rd-card-meta{font-size:13px;color:var(--muted-foreground);font-weight:600;}
        .rd-card-foot{font-family:var(--font-body);margin-top:auto;padding-top:10px;font-size:11px;font-weight:700;letter-spacing:0.12em;text-transform:uppercase;color:var(--muted-foreground);border-top:1px solid var(--border);}
        .rd-iconbtn{display:inline-flex;align-items:center;justify-content:center;width:30px;height:30px;border-radius:999px;border:1.5px solid var(--border);background:var(--card);color:var(--foreground);cursor:pointer;padding:0;transition:background .12s, border-color .12s, color .12s;}
        .rd-iconbtn:hover{background:var(--primary);border-color:var(--foreground);color:#fff;}
        .rd-card-snip{
          font-size:14px;line-height:1.55;color:var(--foreground);
          display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden;
        }
        .rd-topicfilter{display:flex;flex-wrap:wrap;align-items:center;gap:10px;margin:0 0 24px;}
        .rd-topicfilter .lbl{font-family:var(--font-heading);font-size:11px;font-weight:800;letter-spacing:0.12em;text-transform:uppercase;color:var(--muted-foreground);}
        .rd-tchip{font-size:11px;font-weight:800;padding:6px 12px;border-radius:999px;letter-spacing:0.12em;text-transform:uppercase;border:1.5px solid var(--border);background:var(--card);color:var(--foreground);cursor:pointer;font-family:var(--font-body);}
        .rd-tchip:hover{border-color:var(--accent);color:var(--foreground);}
        .rd-tchip.on{background:#0F4A42;color:#fff;border-color:var(--teal-ink);}
        .rd-tchip.clear{border-style:dashed;color:var(--muted-foreground);text-transform:none;letter-spacing:0;}
        .rd-chip.dim{opacity:.35;}

        /* Topics section */
        .rd-topics-head{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin:0 0 14px;}
        .rd-topics-row{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-bottom:44px;}
        .rd-topic-pill{display:inline-flex;align-items:center;gap:6px;padding:4px 4px 4px 14px;border-radius:999px;font-size:12px;font-weight:800;letter-spacing:0.12em;text-transform:uppercase;border:1.5px solid transparent;cursor:default;font-family:var(--font-body);transition:transform .08s ease, box-shadow .08s ease;}
        .rd-topic-pill:hover{transform:translateY(-1px);}
        .rd-topic-pill.on{box-shadow:0 0 0 2px var(--card), 0 0 0 4px var(--foreground);}
        .rd-topic-pill.deleting{opacity:.5;pointer-events:none;}
        .rd-topic-pill-toggle{display:inline-flex;align-items:center;gap:8px;cursor:pointer;outline:none;}
        .rd-topic-pill .count{background:rgba(255,255,255,.35);color:inherit;font-size:10px;padding:2px 7px;border-radius:999px;min-width:18px;text-align:center;}
        .rd-topic-delete{display:inline-flex;align-items:center;justify-content:center;width:22px;height:22px;border-radius:999px;border:none;background:transparent;color:inherit;font-size:16px;line-height:1;cursor:pointer;padding:0;opacity:.55;transition:opacity .12s, background .12s;}
        .rd-topic-delete:hover{opacity:1;background:rgba(0,0,0,0.12);}
        .rd-topic-add{border:1.5px dashed var(--border);background:transparent;color:var(--muted-foreground);padding:8px 14px;border-radius:999px;font-size:12px;font-weight:800;letter-spacing:0.12em;text-transform:uppercase;cursor:pointer;font-family:var(--font-body);}
        .rd-topic-add:hover{border-color:var(--accent);color:var(--foreground);}
        .rd-topic-form{background:var(--card);border:1.5px solid var(--border);border-radius:14px;padding:14px 16px;display:flex;flex-direction:column;gap:10px;width:100%;max-width:520px;}
        .rd-topic-form input{border:1px solid var(--border);border-radius:8px;padding:8px 10px;font-family:inherit;font-size:14px;}
        .rd-topic-form .row{display:flex;flex-wrap:wrap;gap:6px;align-items:center;}
        .rd-topic-form .sw{width:26px;height:26px;border-radius:999px;border:1px solid var(--border);cursor:pointer;padding:0;}
        .rd-topic-form .sw[aria-pressed="true"]{box-shadow:0 0 0 2px var(--card), 0 0 0 4px var(--foreground);}
        .rd-topic-form .actions{display:flex;gap:8px;justify-content:flex-end;}
        .rd-topic-form button.save{background:var(--primary);color:#fff;border:none;border-radius:999px;padding:8px 16px;font-family:inherit;font-size:12px;font-weight:800;letter-spacing:0.12em;text-transform:uppercase;cursor:pointer;}
        .rd-topic-form button.save:disabled{opacity:.5;cursor:not-allowed;}
        .rd-topic-form button.cancel{background:transparent;color:var(--muted-foreground);border:none;font-family:inherit;font-size:12px;font-weight:700;cursor:pointer;}

        /* List view (Apple-Notes style) */
        .rd-listframe{display:grid;grid-template-columns:340px 1fr;gap:0;background:var(--card);border:1.5px solid var(--border);border-radius:16px;overflow:hidden;min-height:560px;}
        .rd-listframe.single{display:block;min-height:0;}
        @media (max-width:820px){.rd-listframe{grid-template-columns:1fr;}}

        .rd-list-col{border-right:1px solid var(--border);display:flex;flex-direction:column;background:var(--card);}
        @media (max-width:820px){.rd-list-col{border-right:none;border-bottom:1px solid var(--border);max-height:340px;}}
        .rd-list-scroll{overflow-y:auto;flex:1;}
        .rd-list-group{font-family:var(--font-heading);padding:14px 18px 6px;font-size:10px;font-weight:800;letter-spacing:0.12em;text-transform:uppercase;color:var(--muted-foreground);border-bottom:1px solid var(--border);background:var(--background);}
        .rd-list-row{padding:14px 18px;border-bottom:1px solid var(--border);cursor:pointer;background:var(--card);text-align:left;width:100%;border:none;border-left:3px solid transparent;font-family:inherit;}
        .rd-list-row:hover{background:var(--background);}
        .rd-list-row.open{background:rgba(220,224,122,.28);border-left-color:var(--olive);padding-left:15px;}
        .rd-list-top{display:flex;justify-content:space-between;align-items:baseline;gap:8px;margin-bottom:5px;}
        .rd-list-title{font-weight:700;font-size:13px;color:var(--foreground);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
        .rd-list-date{font-family:var(--font-body);font-size:10px;color:var(--muted-foreground);font-weight:700;letter-spacing:0.12em;text-transform:uppercase;margin-top:6px;}
        .rd-list-meta{font-size:11px;color:var(--muted-foreground);line-height:1.4;}
        .rd-list-preview{font-size:11px;color:var(--muted-foreground);line-height:1.4;margin-top:5px;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;}
        .rd-detail{padding:22px 26px;overflow-y:auto;display:flex;flex-direction:column;}
        .rd-detail-empty{display:flex;align-items:center;justify-content:center;color:var(--muted-foreground);font-size:13px;padding:40px;text-align:center;}

        /* Full-screen overlay */
        .rd-full{position:fixed;inset:0;background:var(--background);z-index:100;display:flex;flex-direction:column;font-family:var(--font-body);}
        .rd-full-bar{display:flex;align-items:center;justify-content:space-between;padding:16px 24px;border-bottom:1px solid var(--border);background:var(--card);}
        .rd-full-back{display:inline-flex;align-items:center;gap:8px;background:transparent;border:none;font-family:inherit;font-size:14px;font-weight:700;color:var(--foreground);cursor:pointer;padding:6px 8px;border-radius:8px;}
        .rd-full-back:hover{background:color-mix(in srgb, var(--foreground) 6%, transparent);}
        .rd-full-meta{font-size:12px;color:var(--muted-foreground);font-weight:600;}
        .rd-full-body{flex:1;overflow-y:auto;padding:40px max(24px,4vw) 96px;max-width:1500px;width:100%;margin:0 auto;box-sizing:border-box;display:flex;flex-direction:column;}
        .rd-full-title{font-family:var(--font-heading);font-weight:900;font-size:42px;line-height:1.1;color:var(--foreground);margin:0 0 8px;}
        @media (max-width:640px){.rd-full-title{font-family:var(--font-heading);font-size:30px;}.rd-full-body{padding:20px 16px 96px;}}
        .rd-full-sub{font-size:13px;color:var(--muted-foreground);font-weight:600;margin-bottom:24px;}
        .rd-full-doc{width:100%;flex:0 0 auto;min-height:66vh;height:auto;overflow:visible;border:1px solid var(--border);background:var(--card);border-radius:16px;padding:12px clamp(20px,3.4vw,52px) 44px;box-sizing:border-box;box-shadow:0 1px 0 rgba(24,26,77,.04);}
        .rd-full-doc .ws-toolbar{background:var(--card);margin:0 0 8px;}
        .rd-full-doc .ws-editor-content{min-height:56vh;}
        @media (max-width:640px){.rd-full-doc{padding:8px 16px 32px;border-radius:14px;}}

        .rd-full-status{font-size:12px;color:var(--muted-foreground);margin-top:10px;}

        /* Branded delete modal */
        .rd-del-overlay{position:fixed;inset:0;background:rgba(16,16,24,0.42);z-index:200;display:flex;align-items:center;justify-content:center;padding:24px;animation:rdFade .16s ease;}
        .rd-del-card{background:var(--background);border:1.5px solid var(--border);border-radius:20px;width:100%;max-width:440px;padding:0;overflow:hidden;box-shadow:0 24px 60px -16px rgba(16,16,24,0.4);animation:rdPop .18s cubic-bezier(.2,.8,.2,1);}
        @keyframes rdPop{from{opacity:0;transform:translateY(8px) scale(.97);}to{opacity:1;transform:none;}}
        .rd-del-iconwrap{display:flex;align-items:center;justify-content:center;padding:30px 24px 18px;}
        .rd-del-icon{display:inline-flex;align-items:center;justify-content:center;width:56px;height:56px;border-radius:999px;background:rgba(179,34,12,0.1);color:var(--danger);}
        .rd-del-body{padding:0 28px 8px;text-align:center;}
        .rd-del-title{font-family:var(--font-heading);font-size:22px;font-weight:900;color:var(--foreground);margin:0 0 6px;line-height:1.2;}
        .rd-del-studyname{font-size:14px;font-weight:700;color:var(--foreground);background:var(--card);border:1px solid var(--border);border-radius:10px;padding:8px 14px;margin:10px 0 0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
        .rd-del-copy{font-size:13px;line-height:1.5;color:var(--muted-foreground);margin:8px 0 0;}
        .rd-del-actions{display:flex;gap:10px;padding:20px 28px 28px;}
        .rd-del-cancel{flex:1;background:var(--card);border:1.5px solid var(--border);color:var(--foreground);font-family:inherit;font-size:14px;font-weight:800;padding:13px 18px;border-radius:999px;cursor:pointer;transition:border-color .15s ease, background .15s ease;}
        .rd-del-cancel:hover{border-color:var(--muted-foreground);background:var(--card);}
        .rd-del-confirm{flex:1;background:var(--danger-bg);border:1.5px solid var(--danger);color:#fff;font-family:inherit;font-size:14px;font-weight:800;padding:13px 18px;border-radius:999px;cursor:pointer;transition:background .15s ease, border-color .15s ease;display:inline-flex;align-items:center;justify-content:center;gap:8px;}
        .rd-del-confirm:hover{background:#8a1A08;border-color:var(--danger);}
        .rd-del-confirm:disabled{opacity:.6;cursor:default;}
        @media (max-width:480px){.rd-del-card{max-width:none;border-radius:0;}}

        /* Studies table */
        .rd-table-wrap{background:var(--card);border:1.5px solid var(--border);border-radius:16px;overflow:hidden;}
        .rd-table{width:100%;border-collapse:collapse;font-family:var(--font-body);font-size:14px;color:var(--foreground);table-layout:fixed;}
        .rd-table thead{background:var(--background);}
        .rd-th{padding:12px 14px;text-align:left;font-size:10.5px;font-weight:800;letter-spacing:0.12em;text-transform:uppercase;color:var(--muted-foreground);border-bottom:1.5px solid var(--border);white-space:nowrap;}
        .rd-th-date{width:96px;}
        .rd-th-book{width:170px;}
        .rd-th-topic{width:200px;}
        .rd-th-title{width:auto;}
        .rd-th-preview{width:34%;}
        .rd-th-del{width:38px;}
        .rd-del-btn{display:inline-flex;align-items:center;justify-content:center;width:28px;height:28px;border-radius:999px;border:none;background:transparent;color:color-mix(in srgb, var(--foreground) 32%, transparent);cursor:pointer;padding:0;opacity:0;transition:opacity .12s ease, background .12s ease, color .12s ease;}
        .rd-tr:hover .rd-del-btn,.rd-tr:focus-visible .rd-del-btn{opacity:1;}
        .rd-del-btn:hover{background:rgba(255,52,12,0.1);color:var(--danger);}
        .rd-del-btn:disabled{opacity:.4;cursor:not-allowed;}
        .rd-tr{border-bottom:1px solid var(--border);cursor:pointer;transition:background .12s ease;outline:none;}
        .rd-tr:last-child{border-bottom:none;}
        .rd-tr:hover,.rd-tr:focus-visible{background:var(--background);}
        .rd-td{padding:14px 14px;vertical-align:middle;}
        .rd-td-date{font-size:12px;font-weight:700;color:var(--muted-foreground);letter-spacing:.04em;white-space:nowrap;}
        .rd-cell-book{font-size:13px;font-weight:700;color:var(--teal-ink);line-height:1.3;display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
        .rd-cell-topics{display:flex;flex-wrap:wrap;gap:5px;}
        .rd-tpill-sm{font-family:var(--font-body);font-size:10px;font-weight:800;padding:3px 9px;border-radius:999px;letter-spacing:0.12em;text-transform:uppercase;background:#0F4A42;color:#fff;white-space:nowrap;}
        .rd-cell-muted{font-size:13px;color:#bbb6a6;}
        .rd-cell-title{font-size:14px;font-weight:700;color:var(--foreground);line-height:1.3;display:inline;}
        .rd-edit-hint{font-family:var(--font-body);display:inline-block;margin-left:10px;font-size:10px;font-weight:800;letter-spacing:0.12em;text-transform:uppercase;color:var(--teal-ink);opacity:0;transition:opacity .12s ease;vertical-align:baseline;}
        .rd-tr:hover .rd-edit-hint,.rd-tr:focus-visible .rd-edit-hint{opacity:1;}
        .rd-cell-preview{font-size:13px;color:#5a5a52;line-height:1.45;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;}
        @media (max-width:820px){
          .rd-table-wrap{border-radius:0;border:none;}
          .rd-table thead{display:none;}
          .rd-table,.rd-table tbody,.rd-table tr,.rd-table td{display:block;width:100%;}
          .rd-table,.rd-table tbody{border:none;}
          .rd-tr{position:relative;border:1.5px solid var(--border);border-radius:14px;margin-bottom:10px;padding:6px 4px;background:var(--card);}
          .rd-tr:hover,.rd-tr:focus-visible{background:var(--card);}
          .rd-td{padding:6px 14px;border:none;display:flex;gap:8px;align-items:baseline;}
          .rd-td::before{content:attr(data-lbl);font-size:10px;font-weight:800;letter-spacing:0.12em;text-transform:uppercase;color:var(--muted-foreground);min-width:64px;}
          .rd-td-date::before{content:"Date";}
          .rd-td-book::before{content:"Book";}
          .rd-td-topic::before{content:"Topic";}
          .rd-td-title::before{content:"Title";}
          .rd-td-preview::before{content:"Preview";}
          .rd-td-del{display:block;position:absolute;top:10px;right:10px;padding:0;border:none;}
          .rd-cell-preview{-webkit-line-clamp:3;}
        }
      `;

function ReadLibrary() {
  const { userId, ready } = useAuth();
  const { open, anno } = Route.useSearch();
  const booksQ = useBibleBooks();
  const [tab, setTab] = useState<"OT" | "NT">("OT");
  const books = booksQ.data ?? [];

  // The existing 66-book coverage view ("Whole Bible").
  const bibleGrid = (counts: Record<string, number>) => {
    const filtered = books.filter((b) => b.testament === tab);
    return (
      <>
        <div className="rd-tabs" role="tablist" style={{ marginBottom: 16 }}>
          <button role="tab" className={tab === "OT" ? "active" : ""} onClick={() => setTab("OT")}>Old Testament</button>
          <button role="tab" className={tab === "NT" ? "active" : ""} onClick={() => setTab("NT")}>New Testament</button>
        </div>
        <div className="rd-section-label">{tab === "OT" ? "Old Testament" : "New Testament"} — {filtered.length} books</div>
        <div className="rd-grid">
          {filtered.map((b) => {
            const n = counts[b.abbreviation] ?? 0;
            return (
              <Link key={b.abbreviation} to="/read/$abbr" params={{ abbr: b.abbreviation }} search={{} as any}
                className={`rd-chip ${n > 0 ? "on" : ""}`} title={b.full_name}>
                {b.abbreviation}
                {n > 0 && <span className="rd-badge">{n}</span>}
              </Link>
            );
          })}
        </div>
      </>
    );
  };

  return (
    <AppShell>
      <div style={{ background: "var(--background)", minHeight: "100vh", width: "100%" }}>
        <style>{RD_CSS}</style>
        <div className="rd-wrap">
          <div className="rd-eyebrow">Workspace · Read</div>
          <h1 className="rd-h1">Read</h1>
          <StudyLibrary userId={userId} ready={ready} openId={open} openAnno={anno} bibleGrid={bibleGrid} />
        </div>
      </div>
    </AppShell>
  );
}


function StudiesTable({
  items,
  fmtDate,
  bookFullName,
  topicById,
  onOpen,
  onDelete,
  deletingId,
}: {
  items: RecentEntry[];
  fmtDate: (d: string | null) => string;
  bookFullName: Map<string, string>;
  topicById: Map<string, { id: string; name: string; display_name: string | null }>;
  onOpen: (e: RecentEntry) => void;
  onDelete: (id: string) => void;
  deletingId: string | null;
}) {
  return (
    <div className="rd-table-wrap">
      <table className="rd-table">
        <thead>
          <tr>
            <th className="rd-th rd-th-date">Date</th>
            <th className="rd-th rd-th-book">Book</th>
            <th className="rd-th rd-th-topic">Topic</th>
            <th className="rd-th rd-th-title">Title</th>
            <th className="rd-th rd-th-preview">Preview</th>
            <th className="rd-th rd-th-del" aria-label="Delete study"></th>
          </tr>
        </thead>
        <tbody>
          {items.map((e) => {
            const books = entryBooks(e).map((b) =>
              formatBookRef(bookFullName.get(b) ?? b, e.scripture_reference)
            );

            const topics = (e.topic_ids ?? [])
              .map((id) => topicById.get(id))
              .filter((t): t is { id: string; name: string; display_name: string | null } => !!t)
              .map((t) => t.display_name ?? t.name);
            const preview = stripHtml(e.scripture_text).slice(0, 160);
            const title = e.entry_title || e.scripture_reference || "Untitled study";
            return (
              <tr
                key={e.id}
                className="rd-tr"
                onClick={() => onOpen(e)}
                tabIndex={0}
                onKeyDown={(ev) => {
                  if (ev.key === "Enter" || ev.key === " ") {
                    ev.preventDefault();
                    onOpen(e);
                  }
                }}
              >
                <td className="rd-td rd-td-date">{fmtDate(e.entry_date) || "—"}</td>
                <td className="rd-td rd-td-book">
                  {books.length > 0 ? (
                    <span className="rd-cell-book">{books.join(", ")}</span>
                  ) : (
                    <span className="rd-cell-muted">—</span>
                  )}
                </td>
                <td className="rd-td rd-td-topic">
                  {topics.length > 0 ? (
                    <span className="rd-cell-topics">
                      {topics.map((t) => (
                        <span key={t} className="rd-tpill-sm">{t}</span>
                      ))}
                    </span>
                  ) : (
                    <span className="rd-cell-muted">—</span>
                  )}
                </td>
                <td className="rd-td rd-td-title">
                  <span className="rd-cell-title">{title}</span>
                  <span className="rd-edit-hint">Edit</span>
                </td>
                <td className="rd-td rd-td-preview">
                  {preview ? (
                    <span className="rd-cell-preview">{preview}</span>
                  ) : (
                    <span className="rd-cell-muted">No notes yet</span>
                  )}
                </td>
                <td className="rd-td rd-td-del">
                  <button
                    type="button"
                    className="rd-del-btn"
                    title="Delete this study"
                    aria-label="Delete this study"
                    disabled={deletingId === e.id}
                    onClick={(ev) => { ev.stopPropagation(); onDelete(e.id); }}
                  >
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M3 6h18" />
                      <path d="M8 6V4h8v2" />
                      <path d="M6 6l1 14h10l1-14" />
                    </svg>
                  </button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}



function FullScreenNote({
  entry,
  bookFullName,
  onClose,
}: {
  entry: RecentEntry;
  bookFullName: string;
  onClose: () => void;
}) {
  const [note, setNote] = useState(entry.scripture_text ?? "");
  const [status, setStatus] = useState<"" | "saving" | "saved" | "error">("");
  const timer = useRef<number | null>(null);
  const noteRef = useRef(note);
  noteRef.current = note;
  const { userId } = useAuth();

  // Studies are stored as HTML in scripture_text. Older entries can be plain
  // text — wrap those so the rich editor loads them as a paragraph.
  const initialContent = useMemo(() => {
    const raw = (entry.scripture_text ?? "").replace(/\r\n/g, "\n");
    if (!raw.trim()) return "";
    const hasBlocks = /<\s*(p|div|br|ul|ol|li|h[1-6]|blockquote|pre|table)\b/i.test(raw);
    if (hasBlocks) return raw;
    // Older studies were stored as `white-space: pre-wrap` text (sometimes with
    // inline <strong>/<em>). Turn its blank lines into real paragraphs so the
    // rich editor keeps the spacing instead of collapsing everything into one
    // block.
    const escape = (t: string) =>
      /<[a-z][\s\S]*>/i.test(raw) ? t : t.replace(/&/g, "&amp;").replace(/</g, "&lt;");
    return raw
      .split(/\n{2,}/)
      .map((para) => `<p>${escape(para).replace(/\n/g, "<br/>")}</p>`)
      .join("");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entry.id]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose]);


  const save = async (val: string) => {
    setStatus("saving");
    const { error } = await supabase
      .from("devotional_entries")
      .update({ scripture_text: val })
      .eq("id", entry.id);
    setStatus(error ? "error" : "saved");
    if (!error) window.setTimeout(() => setStatus(""), 1500);
  };

  const schedule = (val: string) => {
    setNote(val);
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => save(val), 700);
  };

  const fmt = (d: string | null) =>
    d ? new Date(d + "T00:00:00").toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" }) : "";

  return (
    <div className="rd-full" role="dialog" aria-modal="true">
      <div className="rd-full-bar">
        <button
          className="rd-full-back"
          onClick={() => {
            if (timer.current) {
              window.clearTimeout(timer.current);
              timer.current = null;
            }
            if ((entry.scripture_text ?? "") !== note) save(note);
            onClose();
          }}
          aria-label="Back to Read"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M15 18l-6-6 6-6" />
          </svg>
          Back
        </button>
        <span className="rd-full-meta">
          {status === "saving" ? "Saving…" : status === "saved" ? "Saved" : status === "error" ? "Couldn't save" : ""}
        </span>
      </div>
      <div className="rd-full-body">
        <div style={{ fontSize: 12, fontWeight: 800, letterSpacing: "0.12em", textTransform: "uppercase", color: "var(--teal-ink)", marginBottom: 10 }}>
          {bookFullName}
        </div>
        <h1 className="rd-full-title">
          {entry.scripture_reference || entry.entry_title || "Untitled study"}
        </h1>
        <div className="rd-full-sub">{fmt(entry.entry_date)}</div>
        <div className="rd-full-doc ws-doc">
          <WorkspaceEditor
            key={entry.id}
            userId={userId ?? ""}
            initialJSON={initialContent as unknown as any}
            ignoreExternalUpdates
            placeholder="Continue your study…"
            onChange={(_json, _text, html) => schedule(html)}
            onBlur={() => {
              if (timer.current) {
                window.clearTimeout(timer.current);
                timer.current = null;
              }
              if ((entry.scripture_text ?? "") !== noteRef.current) save(noteRef.current);
            }}
          />
        </div>

      </div>
    </div>
  );
}

function DeleteStudyModal({
  entry,
  busy,
  onCancel,
  onConfirm,
}: {
  entry: RecentEntry | null;
  busy: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !busy) onCancel();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onCancel, busy]);

  const studyName = entry
    ? entry.scripture_reference || entry.entry_title || "Untitled study"
    : "this study";

  return (
    <div className="rd-del-overlay" role="dialog" aria-modal="true" aria-label="Delete study" onClick={() => { if (!busy) onCancel(); }}>
      <div className="rd-del-card" onClick={(e) => e.stopPropagation()}>
        <div className="rd-del-iconwrap">
          <span className="rd-del-icon" aria-hidden="true">
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
              <path d="M3 6h18" />
              <path d="M8 6V4h8v2" />
              <path d="M6 6l1 14h10l1-14" />
            </svg>
          </span>
        </div>
        <div className="rd-del-body">
          <h2 className="rd-del-title">Delete this study?</h2>
          <div className="rd-del-studyname" title={studyName}>{studyName}</div>
          <p className="rd-del-copy">Only the study is removed. That day's workspace entry — title, Where are you, Pray and To‑Do — is kept, along with any notes.</p>
        </div>
        <div className="rd-del-actions">
          <button type="button" className="rd-del-cancel" onClick={onCancel} disabled={busy}>Cancel</button>
          <button type="button" className="rd-del-confirm" onClick={onConfirm} disabled={busy}>
            {busy ? "Deleting…" : "Delete"}
          </button>
        </div>
      </div>
    </div>
  );
}

function TopicsSection({
  topics,
  entries,
  selectedIds,
  onToggle,
  onDelete,
}: {
  topics: TopicRow[];
  entries: RecentEntry[];
  selectedIds: string[];
  onToggle: (id: string) => void;
  onDelete?: (id: string) => void;
}) {
  const qc = useQueryClient();
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");
  const [color, setColor] = useState<BrandColorKey>("amber");
  const [saving, setSaving] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  useEffect(() => {
    supabase.auth.getUser().then(async ({ data }) => {
      const uid = data?.user?.id ?? null;
      setUserId(uid);
      if (uid) {
        const { data: role } = await supabase.rpc("has_role", { _user_id: uid, _role: "admin" });
        if (role) setIsAdmin(true);
      }
    });
  }, []);

  const counts = useMemo(() => {
    const m = new Map<string, number>();
    for (const e of entries) {
      for (const id of e.topic_ids ?? []) m.set(id, (m.get(id) ?? 0) + 1);
    }
    return m;
  }, [entries]);

  const sorted = useMemo(
    () =>
      [...topics].sort((a, b) => {
        const ca = counts.get(a.id) ?? 0;
        const cb = counts.get(b.id) ?? 0;
        if (ca !== cb) return cb - ca;
        return (a.display_name ?? a.name).localeCompare(b.display_name ?? b.name);
      }),
    [topics, counts]
  );

  const slugify = (s: string) =>
    s.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60);

  const create = async () => {
    const n = name.trim();
    if (!n || saving) return;
    setSaving(true);
    try {
      const existing = topics.find(
        (t) => (t.display_name ?? t.name).toLowerCase() === n.toLowerCase()
      );
      if (existing) {
        setName("");
        setCreating(false);
        return;
      }
      const baseSlug = slugify(n) || `topic-${Date.now()}`;
      let slug = baseSlug;
      for (let i = 2; topics.some((t) => t.slug === slug); i++) slug = `${baseSlug}-${i}`;
      const { data: userRes } = await supabase.auth.getUser();
      const { data, error } = await supabase
        .from("topics")
        .insert({ name: n, slug, display_name: n, color_key: color, sort_order: 500, created_by: userRes?.user?.id } as any)
        .select("id,name,slug,display_name,color_key,sort_order,created_by")
        .single();
      if (error) throw error;
      qc.setQueryData<TopicRow[]>(["all-topics"], (cur) => [...(cur ?? []), data as TopicRow]);
      qc.invalidateQueries({ queryKey: ["all-topics"] });
      setName("");
      setCreating(false);
    } catch (e) {
      console.error("create topic failed", e);
    } finally {
      setSaving(false);
    }
  };

  const deleteTopic = async (id: string) => {
    const t = topics.find((x) => x.id === id);
    if (!t || deletingId) return;
    const label = t.display_name ?? t.name;
    const count = counts.get(id) ?? 0;
    const confirmMsg = count > 0
      ? `Delete “${label}”? It will be removed from ${count} study${count === 1 ? "" : "ies"}.`
      : `Delete “${label}”?`;
    if (!window.confirm(confirmMsg)) return;
    setDeletingId(id);
    try {
      const { error } = await supabase.from("topics").delete().eq("id", id);
      if (error) throw error;
      qc.setQueryData<TopicRow[]>(["all-topics"], (cur) => (cur ?? []).filter((x) => x.id !== id));
      qc.invalidateQueries({ queryKey: ["all-topics"] });
      qc.invalidateQueries({ queryKey: ["read-recent-studies"] });
      qc.invalidateQueries({ queryKey: ["hp-topics"] });
      onDelete?.(id);
    } catch (e) {
      console.error("delete topic failed", e);
      alert("Could not delete topic.");
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <>
      <div className="rd-topics-head">
        <div className="rd-section-label" style={{ margin: 0 }}>Topics</div>
        {!creating && (
          <button className="rd-topic-add" onClick={() => setCreating(true)}>+ New topic</button>
        )}
      </div>
      <div className="rd-topics-row">
        {sorted.length === 0 && !creating && (
          <span style={{ fontSize: 13, color: "var(--muted-foreground)" }}>
            No topics yet. Create one to tag your studies.
          </span>
        )}
        {sorted.map((t) => {
          const bc = brandColor(t.color_key) ?? brandColor("amber")!;
          const on = selectedIds.includes(t.id);
          const n = counts.get(t.id) ?? 0;
          const canDelete = userId && (t.created_by === userId || isAdmin);
          const isDeleting = deletingId === t.id;
          return (
            <div
              key={t.id}
              className={`rd-topic-pill ${on ? "on" : ""} ${isDeleting ? "deleting" : ""}`}
              style={{ background: bc.hex, color: bc.onHex, borderColor: bc.hex }}
            >
              <span
                className="rd-topic-pill-toggle"
                role="button"
                tabIndex={0}
                onClick={() => onToggle(t.id)}
                onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onToggle(t.id); } }}
              >
                {t.display_name ?? t.name}
                {n > 0 && <span className="count">{n}</span>}
              </span>
              {canDelete && (
                <button
                  type="button"
                  className="rd-topic-delete"
                  aria-label={`Delete ${t.display_name ?? t.name}`}
                  title={`Delete ${t.display_name ?? t.name}`}
                  disabled={isDeleting}
                  onClick={(e) => { e.stopPropagation(); void deleteTopic(t.id); }}
                >
                  {isDeleting ? "…" : "×"}
                </button>
              )}
            </div>
          );
        })}
        {creating && (
          <div className="rd-topic-form">
            <input
              autoFocus
              placeholder="Topic name (e.g. Endurance)"
              value={name}
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") { e.preventDefault(); void create(); }
                if (e.key === "Escape") { setCreating(false); setName(""); }
              }}
            />
            <div className="row">
              <span style={{ fontSize: 11, fontWeight: 800, letterSpacing: "0.12em", textTransform: "uppercase", color: "var(--muted-foreground)", marginRight: 4 }}>
                Color
              </span>
              {PICKER_PALETTE.map((c) => (
                <button
                  key={c.key}
                  type="button"
                  className="sw"
                  aria-pressed={color === c.key}
                  aria-label={c.label}
                  title={c.label}
                  style={{ background: c.hex }}
                  onClick={() => setColor(c.key)}
                />
              ))}
            </div>
            <div className="actions">
              <button className="cancel" onClick={() => { setCreating(false); setName(""); }}>Cancel</button>
              <button className="save" onClick={() => void create()} disabled={!name.trim() || saving}>
                {saving ? "Saving…" : "Create topic"}
              </button>
            </div>
          </div>
        )}
      </div>
    </>
  );
}
