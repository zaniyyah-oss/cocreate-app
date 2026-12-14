import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { useAuth, SignGate } from "@/components/saved-shared";
import { CalendarHub } from "@/components/calendar/CalendarHub";
import { calendarDate } from "@/lib/calendar-layout";
export const Route = createFileRoute("/calendar")({
  validateSearch: (s: Record<string, unknown>): { view?: string; date?: string } => ({
    view: typeof s["view"] === "string" ? s["view"] : undefined,
    date: typeof s["date"] === "string" ? s["date"] : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Calendar — CoCreate" },
      {
        name: "description",
        content:
          "Plan your day, week and month with events, connected to-dos and saved workspace entries.",
      },
      { property: "og:title", content: "Calendar — CoCreate" },
      {
        property: "og:description",
        content: "Your events, to-dos and daily writing in one calendar.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: CalendarPage,
});
function CalendarPage() {
  const { userId, ready } = useAuth();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const view = ["day", "week", "month"].includes(search.view ?? "") ? search.view! : "day";
  const date =
    search.date && /^\d{4}-\d{2}-\d{2}$/.test(search.date) && !Number.isNaN(Date.parse(search.date))
      ? search.date
      : calendarDate(new Date());
  return (
    <AppShell current="calendar">
      {!ready ? (
        <p>Loading…</p>
      ) : userId ? (
        <CalendarHub
          userId={userId}
          date={date}
          view={view}
          onChange={(view, date) => navigate({ to: "/calendar", search: { view, date } })}
        />
      ) : (
        <SignGate />
      )}
    </AppShell>
  );
}
