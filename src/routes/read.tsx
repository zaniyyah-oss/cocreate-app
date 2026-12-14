import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { StudyLibrary } from "@/components/read/StudyLibrary";
import { useAuth } from "@/components/saved-shared";
export const Route = createFileRoute("/read")({
  validateSearch: (s: Record<string, unknown>): { open?: string; anno?: string; q?: string } => ({
    open: typeof s.open === "string" ? s.open : undefined,
    anno: typeof s.anno === "string" ? s.anno : undefined,
    q: typeof s.q === "string" ? s.q : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Read — CoCreate" },
      {
        name: "description",
        content: "Pick back up with your Bible studies, books, topics, words and folders.",
      },
      { property: "og:title", content: "Read — CoCreate" },
      { property: "og:description", content: "Your personal study library and writing workspace." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ReadPage,
});
function ReadPage() {
  const { userId, ready } = useAuth();
  const { open, anno } = Route.useSearch();
  return (
    <AppShell>
      <StudyLibrary
        userId={userId}
        ready={ready}
        openId={open}
        openAnno={anno}
        bibleGrid={() => null}
      />
    </AppShell>
  );
}
