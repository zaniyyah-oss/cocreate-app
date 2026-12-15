import { Link, useRouterState } from "@tanstack/react-router";
import { useMemo } from "react";
import { usePageContent } from "@/lib/page-content";

export type NavKey = "home" | "read" | "explore" | "devotionals" | "calendar" | "saved" | "notes" | "profile" | "library" | "messages";

// Coordinated compact outline set; active state changes color, not silhouette.
// Workspace: house with door. Calendar: pad with two rings. Explore: compass.
// Read: open book. Notes: angled pencil.
const HOUSE = <svg viewBox="0 0 24 24"><path d="M3 10.2a2 2 0 0 1 .7-1.5l7-6a2 2 0 0 1 2.6 0l7 6a2 2 0 0 1 .7 1.5V19a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M9.5 21v-7a1 1 0 0 1 1-1h3a1 1 0 0 1 1 1v7"/></svg>;
const ICON = {
  home:        HOUSE,
  devotionals: HOUSE,
  read:        <svg viewBox="0 0 24 24"><path d="M12 3v18M3 3h7a2 2 0 0 1 2 2 2 2 0 0 1 2-2h7v17h-7a2 2 0 0 0-2 1 2 2 0 0 0-2-1H3z"/></svg>,
  calendar:    <svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="17" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>,
  notes:       <svg viewBox="0 0 24 24"><path d="M21.2 6.8a2.8 2.8 0 0 0-4-4L3.8 16.2a2 2 0 0 0-.5.8L2 21.4a.5.5 0 0 0 .6.6L7 20.7a2 2 0 0 0 .8-.5z"/><path d="m15 5 4 4"/></svg>,
  explore:     <svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><path d="m16.24 7.76-1.804 5.411a2 2 0 0 1-1.265 1.265L7.76 16.24l1.804-5.411a2 2 0 0 1 1.265-1.265z"/></svg>,
  saved:       <svg viewBox="0 0 24 24"><path d="M6 3h12v18l-6-4-6 4V3z"/></svg>,
  library:     <svg viewBox="0 0 24 24"><path d="M4 4h4v16H4zM10 4h4v16h-4zM16 5l4 1-3 15-4-1z"/></svg>,
  messages:    <svg viewBox="0 0 24 24"><path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z"/></svg>,
  profile:     <svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.5-6 8-6s8 2 8 6"/></svg>,
};

function buildMobileNav(labels: Record<string, string>) {
  return [
    { key: "devotionals" as const, label: labels.devotionals_label || "Workspace", to: "/devotionals" },
    { key: "calendar" as const,    label: labels.calendar_label    || "Calendar",  to: "/calendar" },
    { key: "explore" as const,     label: labels.home_label        || "Explore",   to: "/" },
    { key: "read" as const,        label: labels.read_label        || "Read",       to: "/read" },
    { key: "notes" as const,       label: labels.notes_label       || "Notes",     to: "/notes" },
  ];
}

export function MobileBottomNav() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const labelsQ = usePageContent("site_nav");
  const nav = useMemo(() => buildMobileNav(labelsQ.data ?? {}), [labelsQ.data]);

  const isActive = (item: { key: NavKey; to: string; matchPaths?: string[] }) => {
    if (item.matchPaths?.some((p) => pathname === p || pathname.startsWith(p + "/"))) return true;
    if (item.to === "/") return pathname === "/";
    return pathname === item.to || pathname.startsWith(item.to + "/");
  };

  return (
    <nav className="app-bottomnav" aria-label="Primary mobile">
      {nav.map((n) => (
        <Link key={n.key} to={n.to} search={n.to === "/" ? { feed: 1 } : undefined} className={isActive(n) ? "active" : ""} aria-current={isActive(n) ? "page" : undefined} aria-label={n.label} title={n.label}>
          {ICON[n.key]}
        </Link>
      ))}
    </nav>
  );
}
