import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { useAuth, SignGate } from "@/components/saved-shared";
import { CalendarEntries } from "@/components/calendar/CalendarEntries";
export const Route = createFileRoute("/calendar_/entries")({
  validateSearch: (
    s: Record<string, unknown>,
  ): { q?: string; filter?: string; month?: string } => ({
    q: typeof s["q"] === "string" ? s["q"] : undefined,
    filter: typeof s["filter"] === "string" ? s["filter"] : undefined,
    month: typeof s["month"] === "string" ? s["month"] : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Your entries — CoCreate" },
      {
        name: "description",
        content: "Find your daily workspace writing by date, words, prayers, photos and stars.",
      },
      { property: "og:title", content: "Your entries — CoCreate" },
      { property: "og:description", content: "Return to your saved daily writing." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: EntriesPage,
});
function EntriesPage() {
  const { userId, ready } = useAuth();
  return (
    <AppShell current="calendar">
      {!ready ? <p>Loading…</p> : userId ? <CalendarEntries userId={userId} /> : <SignGate />}
    </AppShell>
  );
}
