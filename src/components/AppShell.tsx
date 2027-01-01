import { STUDIO_ORIGIN } from "@/lib/studio-host";
import { Link, useRouterState } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { SPACE_NAME_MAX, SPACE_TAGLINE_MAX, DEFAULT_SPACE_NAME, DEFAULT_SPACE_TAGLINE, cleanSpaceText, firstName, spaceTagline, spaceTitle } from "@/lib/space-name";
import { supabase } from "@/integrations/supabase/client";
import { MobileBottomNav } from "@/components/MobileBottomNav";
import { usePageContent } from "@/lib/page-content";
import type { WorkspaceItem } from "@/components/workspace/WorkspaceSection";
import { useStored } from "@/lib/stored";
import { pinOffset } from "@/lib/pin-offset";
import { AccountThemePicker } from "@/components/AccountThemePicker";

export type NavKey = "home" | "read" | "explore" | "devotionals" | "calendar" | "saved" | "notes" | "profile" | "library" | "messages";

const ICON = {
  home:        <svg viewBox="0 0 24 24"><path d="M4 12l8-7 8 7"/><path d="M6 10v9a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1v-9"/></svg>,
  read:        <svg viewBox="0 0 24 24"><path d="M3 5.5c2-1.2 4.3-1.5 6.5-.9 1 .27 1.9.7 2.5 1.4v13c-.6-.7-1.5-1.13-2.5-1.4-2.2-.6-4.5-.3-6.5.9z"/><path d="M21 5.5c-2-1.2-4.3-1.5-6.5-.9-1 .27-1.9.7-2.5 1.4v13c.6-.7 1.5-1.13 2.5-1.4 2.2-.6 4.5-.3 6.5.9z"/></svg>,
  explore:     <svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><path d="m16.24 7.76-1.804 5.411a2 2 0 0 1-1.265 1.265L7.76 16.24l1.804-5.411a2 2 0 0 1 1.265-1.265z"/></svg>,
  devotionals: <svg viewBox="0 0 24 24"><rect x="3" y="3" width="7.5" height="7.5" rx="1.6"/><rect x="13.5" y="3" width="7.5" height="7.5" rx="1.6"/><rect x="3" y="13.5" width="7.5" height="7.5" rx="1.6"/><rect x="13.5" y="13.5" width="7.5" height="7.5" rx="1.6"/></svg>,
  calendar:    <svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="17" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/><circle cx="9" cy="15.5" r="1.6" fill="currentColor" stroke="none"/></svg>,
  saved:       <svg viewBox="0 0 24 24"><path d="M6 3h12v18l-6-4-6 4V3z"/></svg>,
  notes:       <svg viewBox="0 0 24 24"><path d="M4 20.5l3.2-.9L18.8 8a1.4 1.4 0 0 0 0-2l-1.3-1.3a1.4 1.4 0 0 0-2 0L4.9 16.3z"/><path d="M4 20.5V17"/></svg>,
  library:     <svg viewBox="0 0 24 24"><path d="M4 4h4v16H4zM10 4h4v16h-4zM16 5l4 1-3 15-4-1z"/></svg>,
  messages:    <svg viewBox="0 0 24 24"><path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z"/></svg>,
  profile:     <svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.5-6 8-6s8 2 8 6"/></svg>,
  book:        <svg viewBox="0 0 24 24"><path d="M12 6c-2-1.2-4.5-2-8-2v14c3.5 0 6 .8 8 2 2-1.2 4.5-2 8-2V4c-3.5 0-6 .8-8 2zM12 6v14"/></svg>,
};

function buildDesktopNav(labels: Record<string, string>) {
  return [
    { key: "devotionals" as const, label: labels.devotionals_label || "Workspace", to: "/devotionals", icon: ICON.home },
    { key: "calendar" as const,    label: labels.calendar_label    || "Calendar",  to: "/calendar",    icon: ICON.calendar },
    { key: "explore" as const,     label: labels.explore_label     || "Explore",    to: "/",            icon: ICON.explore },
    { key: "read" as const,        label: labels.read_label        || "Read",       to: "/read",        icon: ICON.read },
    { key: "notes" as const,       label: labels.notes_label       || "Notes",      to: "/notes",       icon: ICON.notes },
  ];
}



const SHELL_CSS = `
.app-shell, .app-shell *{box-sizing:border-box;}
.app-shell{position:relative;min-height:100vh;background:var(--background);color:var(--foreground);font-family:var(--font-body);-webkit-font-smoothing:antialiased;}
.app-layout{display:grid;grid-template-columns:1fr;min-height:100vh;}

/* Mobile top bar */
.app-topbar{background:var(--card);border-bottom:1px solid var(--border);padding:calc(12px + env(safe-area-inset-top,0px)) 18px 12px;display:flex;align-items:center;justify-content:space-between;position:sticky;top:0;z-index:40;}
.app-brand{display:flex;align-items:center;gap:10px;text-decoration:none;}
.app-brand .mark{width:28px;height:28px;background:var(--tint);border-radius:8px;display:flex;align-items:center;justify-content:center;color:var(--foreground);font-weight:900;}
.app-brand .word{font-weight:900;font-size:18px;color:var(--foreground);letter-spacing:-0.02em;}
.app-topbar-actions{display:flex;align-items:center;gap:8px;position:relative;}
.app-signin{background:var(--primary);color:#fff;font-weight:800;font-size:12.5px;padding:8px 16px;border-radius:20px;text-decoration:none;border:none;cursor:pointer;font-family:var(--font-body);}
.app-signout{background:transparent;border:1.5px solid var(--border);color:var(--foreground);font-weight:700;font-size:12px;padding:7px 13px;border-radius:16px;font-family:var(--font-body);cursor:pointer;}
.app-topbar-profile{display:inline-flex;align-items:center;justify-content:center;width:36px;height:36px;border-radius:50%;background:var(--background);color:var(--foreground);text-decoration:none;border:1px solid var(--border);}
.app-topbar-profile svg{width:20px;height:20px;stroke:currentColor;fill:none;stroke-width:2;stroke-linecap:round;stroke-linejoin:round;}

/* Mobile hamburger menu (signed-in users) */
.app-topbar-hamburger{background:transparent;border:none;width:40px;height:40px;border-radius:12px;display:flex;align-items:center;justify-content:center;cursor:pointer;color:var(--foreground);padding:0;}
.app-topbar-hamburger svg{width:24px;height:24px;stroke:currentColor;fill:none;stroke-width:2;stroke-linecap:round;stroke-linejoin:round;}
.app-topbar-hamburger:hover{background:var(--background);}
.app-topbar-menu-panel{position:absolute;top:calc(100% + 8px);right:0;background:var(--card);border:1px solid var(--border);border-radius:16px;box-shadow:0 14px 36px rgba(0,0,0,0.14);min-width:200px;padding:6px;z-index:60;overflow:hidden;}
.app-topbar-menu-item{display:flex;align-items:center;gap:12px;padding:12px 12px;border-radius:11px;font-size:14px;font-weight:600;color:var(--foreground);text-decoration:none;background:transparent;border:none;cursor:pointer;font-family:var(--font-body);width:100%;text-align:left;box-sizing:border-box;}
.app-topbar-menu-item svg{width:20px;height:20px;stroke:var(--foreground);fill:none;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round;flex-shrink:0;}
.app-topbar-menu-item:hover{background:var(--background);}

/* Signed-in phone header: page name left, search + account photo right (same account menu as the desktop planner card). */
.app-topbar.personal{position:relative;background:var(--background);border-bottom:none;padding:calc(14px + env(safe-area-inset-top,0px)) 16px 2px;gap:12px;}
.app-topbar.on-content{--background:#FFFFFF;--card:#FFFFFF;--foreground:#181A4D;--border:#E6E3DC;--muted-foreground:#5F5D55;--muted:#F6F5F1;}
.app-top-title{flex:1;min-width:0;margin:0;font-family:var(--font-heading);font-size:28px;font-weight:800;line-height:1.2;letter-spacing:-.02em;color:var(--foreground);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
.app-top-btn{display:inline-flex;align-items:center;justify-content:center;width:40px;height:40px;padding:0;border-radius:50%;border:1px solid var(--border);background:var(--card);color:var(--foreground);text-decoration:none;cursor:pointer;flex-shrink:0;}
.app-top-btn svg{width:18px;height:18px;stroke:currentColor;fill:none;stroke-width:2;stroke-linecap:round;stroke-linejoin:round;}
.app-top-avatar{display:inline-flex;align-items:center;justify-content:center;width:40px;height:40px;padding:0;border:none;border-radius:50%;background:var(--accent);color:var(--accent-foreground);font-family:var(--font-heading);font-size:16px;font-weight:800;overflow:hidden;cursor:pointer;flex-shrink:0;}
  .app-top-avatar svg{width:20px;height:20px;stroke:currentColor;fill:none;stroke-width:2;stroke-linecap:round;stroke-linejoin:round;}
.app-top-avatar img{width:100%;height:100%;object-fit:cover;}
.app-top-btn:focus-visible,.app-top-avatar:focus-visible{outline:2px solid var(--ring);outline-offset:2px;}

.app-side{display:none;}
.app-main-wrap{min-width:0;display:flex;flex-direction:column;}
.app-main{flex:1;min-width:0;padding-bottom:calc(84px + env(safe-area-inset-bottom,0));}

/* Notes page is full-bleed (no card container) but scrolls as one page —
   never viewport-locked, so the list and the document move together. */
@media (min-width:1024px){ .app-shell.is-notes .app-main{padding-bottom:24px;} }

/* Fixed mobile bottom nav — always visible while scrolling */
.app-bottomnav{position:fixed;left:0;right:0;bottom:0;background:var(--card);border-top:1px solid var(--border);display:flex;justify-content:space-around;padding:8px 4px calc(22px + env(safe-area-inset-bottom,0));z-index:100;box-shadow:0 -4px 16px rgba(0,0,0,0.04);transform:translateZ(0);will-change:transform;}
.app-bottomnav a{display:flex;flex-direction:column;align-items:center;justify-content:center;color:var(--muted-foreground);text-decoration:none;width:48px;height:44px;border-radius:14px;transition:color .15s, background .15s;}
.app-bottomnav a.active{color:var(--nav-active-fg);background:transparent;}
.app-bottomnav a:focus-visible{outline:2px solid var(--ring);outline-offset:2px;}
.app-bottomnav svg{width:20px;height:20px;stroke:currentColor;fill:none;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round;}
.app-bottomnav span{font-size:9.5px;font-weight:700;letter-spacing:0.02em;}

@media (max-width:1023px){
  html, body{background:var(--background) !important;}
  .app-shell{background:var(--background);}
  .app-safe-probe{position:fixed;top:0;left:0;width:0;height:env(safe-area-inset-top,0px);visibility:hidden;pointer-events:none;}
  .app-status-bar{position:fixed;top:0;left:0;right:0;height:var(--app-status-h,env(safe-area-inset-top,0px));z-index:110;pointer-events:none;background:color-mix(in srgb,var(--background) 78%,transparent);backdrop-filter:blur(18px) saturate(150%);}
  .app-main{background:var(--background);}
}

@media (min-width:1024px){
  .app-safe-probe,.app-status-bar{display:none;}
  .app-layout{grid-template-columns:var(--side-w,256px) minmax(0,1fr);transition:grid-template-columns .2s ease;}
  .app-side{display:flex;flex-direction:column;background:var(--background);padding:28px 20px 20px;position:sticky;top:0;height:100dvh;overflow:visible;gap:0;}
  .app-planner{display:block;position:relative;background:var(--card);border:1px solid var(--border);border-radius:18px;padding:18px;margin-bottom:22px;text-decoration:none;color:var(--foreground);}
  .app-planner-signedout{display:flex;flex-direction:column;gap:9px;}
  .app-avatar{display:flex;align-items:center;justify-content:center;width:48px;height:48px;border-radius:50%;background:var(--accent);color:var(--accent-foreground);font-family:var(--font-heading);font-size:21px;font-weight:800;flex-shrink:0;overflow:hidden;}
  .app-avatar img{width:100%;height:100%;object-fit:cover;}
  .app-planner-copy{display:flex;flex-direction:column;gap:9px;min-width:0;}
  .app-planner strong{font-family:var(--font-heading);font-size:16px;font-weight:800;line-height:1.4;overflow-wrap:anywhere;}
  .app-planner small{font-size:11px;color:var(--muted-foreground);overflow-wrap:anywhere;}
  .app-space-edit{display:flex;flex-direction:column;gap:10px;}
  .app-space-edit label{display:flex;flex-direction:column;gap:4px;font-size:11px;color:var(--muted-foreground);}
  .app-space-edit input,.app-space-edit textarea{width:100%;padding:7px 9px;border:1px solid var(--border);border-radius:9px;background:var(--background);color:var(--foreground);font:500 13px var(--font-body);resize:none;}
  .app-space-edit input{font-family:var(--font-heading);font-weight:800;font-size:14px;}
  .app-space-edit input:focus-visible,.app-space-edit textarea:focus-visible{outline:2px solid var(--ring);outline-offset:1px;}
  .app-space-actions{display:flex;justify-content:flex-end;gap:6px;}
  .app-space-actions button{padding:6px 12px;border-radius:999px;border:1px solid var(--border);background:transparent;color:var(--foreground);font:600 12px var(--font-body);cursor:pointer;}
  .app-space-actions button.primary{background:var(--primary);border-color:var(--primary);color:var(--primary-foreground);}
  .app-space-actions button:disabled{opacity:.6;}
  .app-side-scroll{min-height:0;overflow-y:auto;flex:1;}
  .app-side-pins{margin-top:24px;}
  .app-side-pin{display:flex;align-items:center;gap:10px;padding:9px 12px;text-decoration:none;color:var(--foreground);font-size:11.5px;border-radius:10px;}
  .app-side-pin:hover{background:var(--muted);}
  .app-side-pin span:last-child{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
  .app-pin-dot{width:6px;height:6px;border-radius:50%;background:var(--accent);flex-shrink:0;}
  .app-side-pin:nth-of-type(even) .app-pin-dot{background:var(--ring);}
  .app-side-empty{font-size:11px;color:var(--muted-foreground);padding:8px 14px;}
  .app-account{position:relative;width:100%;}
  .app-account summary{display:flex;flex-direction:column;align-items:flex-start;gap:9px;cursor:pointer;list-style:none;}
  .app-account summary::-webkit-details-marker{display:none;}
  .app-account-chevron{position:absolute;top:12px;right:12px;width:28px;height:28px;display:flex;align-items:center;justify-content:center;border-radius:8px;color:var(--muted-foreground);font-size:17px;line-height:1;}
  .app-account summary:hover .app-account-chevron{background:var(--background);color:var(--foreground);}
  .app-account-panel{position:absolute;top:calc(100% + 8px);left:0;width:216px;padding:6px;background:var(--card);border:1px solid var(--border);border-radius:14px;box-shadow:0 8px 24px color-mix(in srgb,var(--foreground) 12%,transparent);z-index:45;}
  .app-account-panel a,.app-account-panel button{display:block;width:100%;padding:10px;border:none;border-radius:8px;background:transparent;text-align:left;color:var(--foreground);font:500 12px var(--font-body);text-decoration:none;cursor:pointer;}
  .app-account-panel a:hover,.app-account-panel button:hover{background:var(--muted);}
  .app-side-brandrow{display:flex;align-items:center;justify-content:space-between;width:100%;margin-top:0;}
  .app-side-brandrow .app-side-logo{gap:6px;font-size:10px;color:var(--muted-foreground);}
  .app-side-brandrow .app-side-logo .orb{width:12px;height:12px;}
  .app-side-head{display:flex;align-items:center;justify-content:space-between;padding:0 6px 0 8px;margin-bottom:22px;gap:6px;}
  .app-side-head-actions{display:flex;align-items:center;gap:6px;}
  .app-side-logo{display:flex;align-items:center;gap:10px;text-decoration:none;min-width:0;}
  .app-side-logo .mark{width:30px;height:30px;background:var(--tint);border-radius:8px;display:flex;align-items:center;justify-content:center;color:var(--foreground);font-weight:900;flex-shrink:0;}
  .app-side-logo .orb{width:34px;height:34px;border-radius:50%;object-fit:cover;flex-shrink:0;display:block;}
  .app-side-logo .word{font-family:var(--font-heading);font-weight:800;font-size:19px;color:var(--foreground);letter-spacing:-0.02em;white-space:nowrap;overflow:hidden;}
  .app-side-toggle{background:transparent;border:none;padding:6px;border-radius:8px;cursor:pointer;color:var(--muted-foreground);flex-shrink:0;display:flex;align-items:center;justify-content:center;}
  .app-side-profile{display:inline-flex;align-items:center;justify-content:center;width:32px;height:32px;border-radius:50%;background:var(--background);color:var(--foreground);text-decoration:none;border:1px solid var(--border);flex-shrink:0;}
  .app-side-profile.active{background:var(--nav-active-bg);border-color:transparent;}
  .app-side-profile svg{width:18px;height:18px;stroke:currentColor;fill:none;stroke-width:2;stroke-linecap:round;stroke-linejoin:round;}
  .app-side-toggle:hover{background:var(--background);color:var(--foreground);}
  .app-side-toggle svg{width:18px;height:18px;stroke:currentColor;fill:none;stroke-width:2;stroke-linecap:round;stroke-linejoin:round;}
  .app-side-item{display:flex;align-items:center;gap:12px;padding:12px 14px;border-radius:11px;font-family:var(--font-body);font-size:13.5px;font-weight:500;color:var(--foreground);cursor:pointer;margin-bottom:4px;text-decoration:none;transition:background .15s, color .15s;white-space:nowrap;overflow:hidden;}
  .app-side-item svg{width:18px;height:18px;stroke:currentColor;fill:none;stroke-width:2;stroke-linecap:round;stroke-linejoin:round;flex-shrink:0;}
  .app-side-item:hover{background:var(--background);color:var(--foreground);}
  .app-side-item.active{background:var(--primary);color:var(--primary-foreground);font-weight:600;}
  .app-side-item.is-disabled{cursor:default;opacity:.55;}
  .app-side-item.is-disabled:hover{background:transparent;color:var(--muted-foreground);}
  .app-side-divider{height:1px;background:color-mix(in srgb, var(--foreground) 8%, transparent);margin:10px 10px;}
  .app-side-label{font-family:var(--font-heading);font-size:10px;font-weight:800;color:var(--muted-foreground);text-transform:uppercase;letter-spacing:0.12em;margin:8px 14px 6px;}
  .app-shell.collapsed .app-side-label{display:none;}
  .app-side-foot{margin-top:auto;padding:12px 0 0;display:flex;flex-direction:column;align-items:stretch;gap:0;}
  .app-topbar{display:none;}
  .app-bottomnav{display:none;}
  .app-main{padding-bottom:60px;}

  /* Collapsed sidebar variant */
  .app-shell.collapsed .app-layout{grid-template-columns:68px 1fr;}
  .app-shell.collapsed .app-side{padding:20px 8px;}
  .app-shell.collapsed .app-side-head{flex-direction:column;justify-content:center;align-items:center;gap:6px;padding:0;margin-bottom:18px;}
  .app-shell.collapsed .app-side-logo{justify-content:center;}
  .app-shell.collapsed .app-side-logo .word{display:none;}
  .app-shell.collapsed .app-planner{padding:0;border:none;background:transparent;align-items:center;}
  .app-shell.collapsed .app-planner .app-avatar{width:38px;height:38px;font-size:16px;}
  .app-shell.collapsed .app-planner strong,.app-shell.collapsed .app-planner small,.app-shell.collapsed .app-side-pins,.app-shell.collapsed .app-account-chevron,.app-shell.collapsed .app-side-brandrow .brand-name{display:none;}
  .app-shell.collapsed .app-account summary{align-items:center;justify-content:center;padding:6px 0;}
  .app-shell.collapsed .app-planner .app-account-panel{top:0;left:calc(100% + 10px);}
  .app-shell.collapsed .app-side-brandrow{flex-direction:row;gap:0;}
  .app-shell.collapsed .app-side-item{justify-content:center;padding:11px 0;}
  .app-shell.collapsed .app-side-item .lbl{display:none;}
  .app-side-foot-actions{display:flex;align-items:center;gap:8px;}
  .app-shell.collapsed .app-side-foot{flex-direction:column;padding:12px 0 4px;}
  .app-shell.collapsed .app-side-foot .app-side-foot-actions{flex-direction:column;}
  .app-shell.collapsed .app-side-foot .app-signout,
  .app-shell.collapsed .app-side-foot .app-signin{display:none;}
}


.app-studio-item .sq{width:30px;height:30px;border-radius:8px;background:var(--primary);display:flex;align-items:center;justify-content:center;flex-shrink:0;}
.app-studio-item .sq svg{stroke:#fff;width:16px;height:16px;}
.app-studio-item .tx{display:flex;flex-direction:column;flex:1;line-height:1.2;}
.app-studio-item small{font-size:11.5px;font-weight:500;color:var(--muted-foreground);}
.app-studio-item svg.ext{width:15px;height:15px;stroke:var(--muted-foreground);}
.app-side-studio{width:36px;height:36px;border-radius:9px;background:var(--primary);display:flex;align-items:center;justify-content:center;}
.app-side-studio svg{width:18px;height:18px;stroke:#fff;fill:none;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round;}
.app-topbar-brand-wrap{display:flex;align-items:center;gap:6px;}

/* Signed-out home: hide desktop rail entirely so content is full-bleed */
@media (min-width:1024px){
  .app-shell.no-side .app-layout{grid-template-columns:1fr;}
  .app-shell.no-side .app-side{display:none;}
  .app-shell.no-side .app-topbar{display:none;}
}
`;

/** Studio subdomain only for the live main domain (where it's connected); elsewhere (previews) the same-domain /studio. */
export function studioHref() {
  if (typeof window === "undefined") return "/studio";
  const h = window.location.hostname;
  return h === "justcocreate.com" || h === "www.justcocreate.com" ? `${STUDIO_ORIGIN}/studio` : "/studio";
}

function OpenStudioItem({ onClick }: { onClick: () => void }) {
  return (
    <a href={studioHref()} target="_blank" rel="noopener" className="app-topbar-menu-item app-studio-item" role="menuitem" onClick={onClick}>
      <span className="sq"><svg viewBox="0 0 24 24"><path d="m12 2 9 5-9 5-9-5 9-5z"/><path d="m3 12 9 5 9-5"/><path d="m3 17 9 5 9-5"/></svg></span>
      <span className="tx"><span>Open Studio</span><small>studio.justcocreate.com</small></span>
      <svg className="ext" viewBox="0 0 24 24"><path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/></svg>
    </a>
  );
}

/** Last known sign-in state, kept across page changes so the phone header never flashes the signed-out bar. */
let knownUser: string | null | undefined;

export function AppShell({ current, children, hideSideWhenSignedOut, hideSide, hideTopbar, hideBottomNav, title, topbarTone }: { current?: NavKey; /** Phone header title; defaults to the active section's name. */ title?: string; /** "content" pins the phone header to the public content palette. */ topbarTone?: "content"; children: ReactNode; hideSideWhenSignedOut?: boolean; hideSide?: boolean; /** The page renders its own mobile masthead. */ hideTopbar?: boolean; hideBottomNav?: boolean }) {
  const [userId, setUserIdState] = useState<string | null>(knownUser ?? null);
  const [authReady, setAuthReady] = useState(knownUser !== undefined);
  const setUserId = (id: string | null) => { knownUser = id; setUserIdState(id); setAuthReady(true); };
  const [sidebarState, setSidebarState] = useStored<"open" | "closed">("cc-sidebar", "open", ["open", "closed"]);
  const collapsed = sidebarState === "closed";
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const navLabelsQ = usePageContent("site_nav");
  const desktopNav = useMemo(() => buildDesktopNav(navLabelsQ.data ?? {}), [navLabelsQ.data]);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setUserId(data.session?.user.id ?? null));
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setUserId(s?.user.id ?? null));
    return () => sub.subscription.unsubscribe();
  }, []);


  useEffect(() => {
    const isDesktop = window.matchMedia("(min-width: 1024px)").matches;
    document.body.style.background = "var(--background)";
    document.documentElement.style.background = isDesktop ? "var(--background)" : "var(--card)";
    return () => {
      document.body.style.background = "";
      document.documentElement.style.background = "";
    };
  }, [pathname]);


  const signOut = async () => { await supabase.auth.signOut(); };
  const adminQ = useQuery({
    queryKey: ["is-admin", userId],
    enabled: !!userId,
    staleTime: 5 * 60_000,
    queryFn: async () => {
      const { data } = await supabase.rpc("has_role", { _user_id: userId!, _role: "admin" });
      return !!data;
    },
  });
  const isAdmin = !!adminQ.data;
  const profileQ = useQuery({
    queryKey: ["profile", userId],
    enabled: !!userId,
    queryFn: async () => {
      const { data, error } = await supabase.from("profiles").select("*").eq("id", userId!).maybeSingle();
      if (error) throw error;
      return data;
    },
  });
  const itemsQ = useQuery({
    queryKey: ["workspace-items", userId],
    enabled: !!userId,
    queryFn: async () => {
      const { data, error } = await supabase.from("workspace_items" as any).select("*").eq("user_id", userId!).order("updated_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as unknown as WorkspaceItem[];
    },
  });
  const name = profileQ.data?.name?.trim() || "Your";
  const qc = useQueryClient();
  const first = firstName(profileQ.data?.name);
  const [spaceEdit, setSpaceEdit] = useState<{ name: string; tagline: string } | null>(null);
  const [spaceSaving, setSpaceSaving] = useState(false);
  const saveSpace = async () => {
    if (!spaceEdit || !userId) return;
    const patch = { space_name: cleanSpaceText(spaceEdit.name, SPACE_NAME_MAX), space_tagline: cleanSpaceText(spaceEdit.tagline, SPACE_TAGLINE_MAX) };
    setSpaceSaving(true);
    const { error } = await supabase.from("profiles").update(patch).eq("id", userId);
    setSpaceSaving(false);
    if (error) { toast.error("Couldn’t save your space name. Please try again."); return; }
    qc.setQueryData(["profile", userId], (old: typeof profileQ.data) => (old ? { ...old, ...patch } : old));
    setSpaceEdit(null);
  };
  const avatar = <span className="app-avatar">{profileQ.data?.avatar_url ? <img src={profileQ.data.avatar_url} alt="" /> : name.slice(0, 1).toUpperCase()}</span>;
  const pinned = (itemsQ.data ?? []).filter((item) => item.pinned);

  const isActive = (item: { key: NavKey; to: string; matchPaths?: string[] }) => {
    if (current) return item.key === current || (item.key === "library" && (current === "saved" || current === "notes"));
    if (item.matchPaths?.some((p) => pathname === p || pathname.startsWith(p + "/"))) return true;
    if (item.to === "/") return pathname === "/";
    return pathname === item.to || pathname.startsWith(item.to + "/");
  };

  const activeNav = desktopNav.find((n) => isActive(n));
  const topTitle = title ?? activeNav?.label ?? (current === "profile" ? "Profile" : current === "messages" ? "Messages" : current === "library" || current === "saved" ? "Saved" : "CoCreate");
  const pageSearch = pathname === "/read" || pathname.startsWith("/read/") || pathname === "/notes" || pathname.startsWith("/notes/");
  const searchIcon = <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>;

  const isWorkspace = pathname === "/devotionals" || pathname.startsWith("/devotionals/");
  const isNotes = pathname === "/notes";
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const shellRef = useRef<HTMLDivElement | null>(null);
  const safeProbeRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const shell = shellRef.current;
    const probe = safeProbeRef.current;
    if (!shell || !probe) return;
    const measure = () => {
      shell.style.setProperty("--app-status-h", `${pinOffset(probe.offsetHeight, window.screen.height, window.innerHeight)}px`);
    };
    measure();
    window.addEventListener("resize", measure);
    window.addEventListener("orientationchange", measure);
    return () => {
      window.removeEventListener("resize", measure);
      window.removeEventListener("orientationchange", measure);
    };
  }, []);

  // Close the mobile hamburger menu on route change
  useEffect(() => { setMenuOpen(false); }, [pathname]);

  // Close the mobile hamburger menu on outside click
  useEffect(() => {
    if (!menuOpen) return;
    const onDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [menuOpen]);

  return (
    <div ref={shellRef} className={`app-shell${collapsed ? " collapsed" : ""}${isWorkspace ? " is-workspace" : ""}${isNotes ? " is-notes" : ""}${(hideSide || (hideSideWhenSignedOut && !userId)) ? " no-side" : ""}`}>
      <style dangerouslySetInnerHTML={{ __html: SHELL_CSS }} />
      <div ref={safeProbeRef} className="app-safe-probe" aria-hidden="true" />
      <div className="app-status-bar" aria-hidden="true" />

      <div className="app-layout">
        {/* Desktop sidebar */}
        <aside
          className="app-side"
          aria-label="Primary"
        >
          {userId && spaceEdit && !collapsed ? (
            <form className="app-planner app-space-edit" onSubmit={(e) => { e.preventDefault(); void saveSpace(); }} onKeyDown={(e) => { if (e.key === "Escape") setSpaceEdit(null); }}>
              {avatar}
              <label>
                <span>{first ? `${first}’s…` : "Your…"}</span>
                <input autoFocus aria-label="Name of your space" value={spaceEdit.name} maxLength={SPACE_NAME_MAX} placeholder={DEFAULT_SPACE_NAME} onChange={(e) => setSpaceEdit({ ...spaceEdit, name: e.target.value })} />
              </label>
              <label>
                <span>Line underneath</span>
                <textarea aria-label="Line under your space name" rows={2} value={spaceEdit.tagline} maxLength={SPACE_TAGLINE_MAX} placeholder={DEFAULT_SPACE_TAGLINE} onChange={(e) => setSpaceEdit({ ...spaceEdit, tagline: e.target.value })} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); void saveSpace(); } }} />
              </label>
              <div className="app-space-actions">
                <button type="button" onClick={() => setSpaceEdit(null)}>Cancel</button>
                <button type="submit" className="primary" disabled={spaceSaving}>{spaceSaving ? "Saving…" : "Save"}</button>
              </div>
            </form>
          ) : userId ? (
            <details className="app-planner app-account" key={pathname}>
              <summary aria-label="Account menu" title="Account menu">
                {avatar}
                <span className="app-planner-copy">
                  <strong>{spaceTitle(profileQ.data?.name, profileQ.data?.space_name)}</strong>
                  <small>{spaceTagline(profileQ.data?.space_tagline)}</small>
                </span>
                <span className="app-account-chevron" aria-hidden="true">⌄</span>
              </summary>
              <div className="app-account-panel">
                <AccountThemePicker userId={userId} />
                <button type="button" onClick={() => setSpaceEdit({ name: profileQ.data?.space_name ?? "", tagline: profileQ.data?.space_tagline ?? "" })}>Rename your space</button>
                <Link to="/profile">Profile</Link>
                <Link to="/notifications">Notifications</Link>
                {isAdmin && <a href={studioHref()} target="_blank" rel="noopener">Open Studio</a>}
                <button type="button" onClick={signOut}>Sign out</button>
              </div>
            </details>
          ) : (
            <Link to="/auth" className="app-planner app-planner-signedout" title="Sign in">
              {avatar}
              <span className="app-planner-copy">
                <strong>Your planner</strong>
                <small>Your space to reflect and create</small>
              </span>
            </Link>
          )}
          <div className="app-side-scroll">
          <nav aria-label="Main pages">
          {desktopNav.map((n) => {
            return (
              <Link
                key={n.key}
                to={n.to}
                search={n.to === "/" ? ({ feed: 1 } as any) : undefined}
                className={`app-side-item${isActive(n) ? " active" : ""}`}
                aria-current={isActive(n) ? "page" : undefined}
                title={collapsed ? n.label : undefined}
              >
                {n.icon}<span className="lbl">{n.label}</span>
              </Link>
            );
          })}
          </nav>
          {userId && <section className="app-side-pins" aria-label="Pinned documents">
            <div className="app-side-label">Pinned</div>
            {pinned.map((item) => <Link key={item.id} to={item.kind === "study" ? "/read" : "/notes"} search={item.kind === "study" ? { open: item.id } : { doc: item.id }} className="app-side-pin" title={item.title || "Untitled"}>
              <span className="app-pin-dot" /><span>{item.title || "Untitled"}</span>
            </Link>)}
            {!pinned.length && <div className="app-side-empty">Your pinned documents appear here.</div>}
          </section>}
          </div>
          <div className="app-side-foot">
            <div className="app-side-brandrow">
              <Link to={userId ? "/devotionals" : "/"} className="app-side-logo"><img className="orb" src="/site-icon-192.png" alt="" width={12} height={12} /><span className="brand-name">CoCreate</span></Link>
              <button type="button" className="app-side-toggle" aria-label={collapsed ? "Expand side menu" : "Collapse side menu"} aria-expanded={!collapsed} onClick={() => setSidebarState(collapsed ? "open" : "closed")}><svg viewBox="0 0 24 24"><path d={collapsed ? "m9 5 7 7-7 7" : "m15 5-7 7 7 7"} /></svg></button>
            </div>
          </div>
        </aside>

        {/* Main column */}
        <div className="app-main-wrap">
          {!hideSide && !hideTopbar && (
            !authReady ? <div className="app-topbar personal" style={{ minHeight: 58 }} aria-hidden="true" /> : userId ? (
            <header className={`app-topbar personal${topbarTone === "content" ? " on-content" : ""}`}>
              <div className="app-top-title" role="heading" aria-level={1}>{topTitle}</div>
              <div className="app-topbar-actions" ref={menuRef}>
                {pageSearch ? (
                  <button type="button" className="app-top-btn" aria-label="Search this page" onClick={() => window.dispatchEvent(new Event("cc:page-search"))}>{searchIcon}</button>
                ) : pathname === "/calendar" ? (
                  <Link to="/calendar/entries" className="app-top-btn" aria-label="Search your entries">{searchIcon}</Link>
                ) : pathname === "/search" || pathname === "/calendar/entries" ? null : (
                  <Link to="/search" className="app-top-btn" aria-label="Search">{searchIcon}</Link>
                )}
                <button type="button" className="app-top-avatar" onClick={() => setMenuOpen((o) => !o)} aria-label="Account menu" aria-expanded={menuOpen}>
                  {profileQ.data?.avatar_url ? <img src={profileQ.data.avatar_url} alt="" /> : name === "Your" ? ICON.profile : name.slice(0, 1).toUpperCase()}
                </button>
                {menuOpen && (
                  <div className="app-topbar-menu-panel" role="menu">
                    <AccountThemePicker userId={userId} />
                    <Link to="/profile" className="app-topbar-menu-item" role="menuitem" onClick={() => setMenuOpen(false)}>
                      {ICON.profile}<span>Profile</span>
                    </Link>
                    <Link to="/notifications" className="app-topbar-menu-item" role="menuitem" onClick={() => setMenuOpen(false)}>
                      <svg viewBox="0 0 24 24"><path d="M18 8a6 6 0 10-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.7 21a2 2 0 01-3.4 0"/></svg>
                      <span>Notifications</span>
                    </Link>
                    {isAdmin && <OpenStudioItem onClick={() => setMenuOpen(false)} />}
                    <button type="button" className="app-topbar-menu-item" role="menuitem" onClick={() => { setMenuOpen(false); signOut(); }}>
                      <svg viewBox="0 0 24 24"><path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4"/><path d="M16 17l5-5-5-5M21 12H9"/></svg>
                      <span>Sign out</span>
                    </button>
                  </div>
                )}
              </div>
            </header>
            ) : (
            <header className="app-topbar">
              <div className="app-topbar-brand-wrap">
                <Link to="/" className="app-brand">
                  <div className="mark">C</div><div className="word">CoCreate</div>
                </Link>
              </div>
              <div className="app-topbar-actions">
                <Link to="/auth" className="app-signin">Sign in</Link>
              </div>
            </header>
            )
          )}
          <main className="app-main">{children}</main>

        </div>
      </div>

      {userId && !hideBottomNav && <MobileBottomNav />}
    </div>
  );
}

