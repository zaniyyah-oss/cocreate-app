import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { SignGate, useAuth } from "@/components/saved-shared";
import { NotesHub } from "@/components/library/NotesHub";
export const Route = createFileRoute("/notes_/all")({
  validateSearch: (s: Record<string, unknown>): { q?: string; tag?: string } => ({
    q: typeof s.q === "string" ? s.q : undefined,
    tag: typeof s.tag === "string" ? s.tag : undefined,
  }),
  head: () => ({
    meta: [
      { title: "All notes — CoCreate" },
      { name: "description", content: "Browse and search every note by tag." },
      { property: "og:title", content: "All notes — CoCreate" },
      { property: "og:description", content: "Flip through everything you have written." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AllNotes,
});
function AllNotes() {
  const { userId, ready } = useAuth();
  return (
    <AppShell>
      {!ready ? <p>Loading…</p> : userId ? <NotesHub userId={userId} screen="all" /> : <SignGate />}
    </AppShell>
  );
}
