import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { SignGate, useAuth } from "@/components/saved-shared";
import { NotesHub } from "@/components/library/NotesHub";
export const Route = createFileRoute("/notes_/todos")({
  validateSearch: (s: Record<string, unknown>): { q?: string } => ({
    q: typeof s.q === "string" ? s.q : undefined,
  }),
  head: () => ({
    meta: [
      { title: "All to-dos — CoCreate" },
      {
        name: "description",
        content: "Plan the week ahead and decide what to do with older tasks.",
      },
      { property: "og:title", content: "All to-dos — CoCreate" },
      { property: "og:description", content: "Plan your tasks and clear what has gone stale." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AllTodos,
});
function AllTodos() {
  const { userId, ready } = useAuth();
  return (
    <AppShell>
      {!ready ? (
        <p>Loading…</p>
      ) : userId ? (
        <NotesHub userId={userId} screen="todos" />
      ) : (
        <SignGate />
      )}
    </AppShell>
  );
}
