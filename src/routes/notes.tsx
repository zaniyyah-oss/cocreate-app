import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { SignGate, useAuth } from "@/components/saved-shared";
import { NotesHub } from "@/components/library/NotesHub";
export const Route = createFileRoute("/notes")({
  validateSearch: (s: Record<string, unknown>): { doc?: string; q?: string } => ({
    doc: typeof s.doc === "string" ? s.doc : undefined,
    q: typeof s.q === "string" ? s.q : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Notes — CoCreate" },
      {
        name: "description",
        content: "Your recent notes, weekly to-dos and personal writing workspace.",
      },
      { property: "og:title", content: "Notes — CoCreate" },
      { property: "og:description", content: "Pick back up with your notes and plan your week." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: NotesPage,
});
function NotesPage() {
  const { userId, ready } = useAuth();
  return (
    <AppShell>
      {!ready ? <p>Loading…</p> : userId ? <NotesHub userId={userId} /> : <SignGate />}
    </AppShell>
  );
}
