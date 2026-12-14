import { createFileRoute, redirect } from "@tanstack/react-router";
export const Route = createFileRoute("/calendar_/month")({
  validateSearch: (s: Record<string, unknown>): { date?: string } => ({
    date: typeof s["date"] === "string" ? s["date"] : undefined,
  }),
  beforeLoad: ({ search }) => {
    throw redirect({ to: "/calendar", search: { view: "month", date: search.date } });
  },
});
