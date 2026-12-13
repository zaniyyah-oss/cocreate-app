import { Link, useRouterState } from "@tanstack/react-router";
import { useMemo } from "react";
import { usePageContent } from "@/lib/page-content";

export type NavKey = "home" | "read" | "explore" | "devotionals" | "calendar" | "saved" | "notes" | "profile" | "library" | "messages";

// Coordinated icon set — 1.8px round stroke, ~26px render size.
// Home: house + door. Workspace: 2x2 rounded grid. Read: open book + text lines.
// Calendar: grid + today dot. Notes: pencil.
const ICON = {
  home:        <svg viewBox="0 0 24 24"><path d="M4 12l8-7 8 7"/><path d="M6 10v9a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1v-9"/></svg>,
  devotionals: <svg viewBox="0 0 24 24"><path d="M4 12l8-7 8 7"/><path d="M6 10v9a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1v-9"/></svg>,
  read:        <svg viewBox="0 0 24 24"><path d="M3 5.5c2-1.2 4.3-1.5 6.5-.9 1 .27 1.9.7 2.5 1.4v13c-.6-.7-1.5-1.13-2.5-1.4-2.2-.6-4.5-.3-6.5.9z"/><path d="M21 5.5c-2-1.2-4.3-1.5-6.5-.9-1 .27-1.9.7-2.5 1.4v13c.6-.7 1.5-1.13 2.5-1.4 2.2-.6 4.5-.3 6.5.9z"/></svg>,
  calendar:    <svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="17" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/><circle cx="9" cy="15.5" r="1.6" fill="currentColor" stroke="none"/></svg>,
  notes:       <svg viewBox="0 0 24 24"><path d="M4 20.5l3.2-.9L18.8 8a1.4 1.4 0 0 0 0-2l-1.3-1.3a1.4 1.4 0 0 0-2 0L4.9 16.3z"/><path d="M4 20.5V17"/></svg>,
  explore:     <svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><path d="m16.24 7.76-1.804 5.411a2 2 0 0 1-1.265 1.265L7.76 16.24l1.804-5.411a2 2 0 0 1 1.265-1.265z"/></svg>,
  saved:       <svg viewBox="0 0 24 24"><path d="M6 3h12v18l-6-4-6 4V3z"/></svg>,
  library:     <svg viewBox="0 0 24 24"><path d="M4 4h4v16H4zM10 4h4v16h-4zM16 5l4 1-3 15-4-1z"/></svg>,
  messages:    <svg viewBox="0 0 24 24"><path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z"/></svg>,
  profile:     <svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.5-6 8-6s8 2 8 6"/></svg>,
};

// Filled counterparts preserve the same silhouettes, with cutouts for details.
const SOLID_ICON = {
  devotionals: <svg className="nav-solid" viewBox="0 0 24 24" aria-hidden="true"><path d="m12 3-10 9 1.4 1.5L5 12v8a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-8l1.6 1.5L22 12Z"/></svg>,
  calendar: <svg className="nav-solid" viewBox="0 0 24 24" aria-hidden="true"><path fillRule="evenodd" d="M7 2h2v2h6V2h2v2h2a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2Zm-2 7v2h14V9Zm4 5a1.6 1.6 0 1 0 0 3.2A1.6 1.6 0 0 0 9 14Z"/></svg>,
  explore: <svg className="nav-solid" viewBox="0 0 24 24" aria-hidden="true"><path fillRule="evenodd" d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm5 5-3 7-7 3 3-7Zm-5 4a1 1 0 1 0 0 2 1 1 0 0 0 0-2Z"/></svg>,
  read: <svg className="nav-solid" viewBox="0 0 24 24" aria-hidden="true"><path d="M2 5c3-1.7 6.3-1.6 9 .4V20c-2.7-2-6-2.1-9-.4Zm20 0c-3-1.7-6.3-1.6-9 .4V20c2.7-2 6-2.1 9-.4Z"/></svg>,
  notes: <svg className="nav-solid" viewBox="0 0 24 24" aria-hidden="true"><path d="m4 16-1 5 5-1L18 10l-4-4Zm11.4-11.4L19.4 8l1.2-1.2a2 2 0 0 0 0-2.8l-.6-.6a2 2 0 0 0-2.8 0Z"/></svg>,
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
          {isActive(n) ? SOLID_ICON[n.key] : ICON[n.key]}
        </Link>
      ))}
    </nav>
  );
}
