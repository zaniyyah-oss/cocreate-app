import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { StudyLibrary } from "@/components/read/StudyLibrary";
import { useAuth } from "@/components/saved-shared";
export const Route = createFileRoute("/read_/bible")({
  validateSearch: (s: Record<string, unknown>): { book?: string; studied?: string } => ({
    book: typeof s.book === "string" ? s.book : undefined,
    studied: typeof s.studied === "string" ? s.studied : undefined,
  }),
  head: () => ({
    meta: [
      { title: "The whole Bible — CoCreate" },
      { name: "description", content: "Explore all 66 books and start a study in any chapter." },
      { property: "og:title", content: "The whole Bible — CoCreate" },
      {
        property: "og:description",
        content: "See where you have studied and choose somewhere new.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Bible,
});
function Bible() {
  const { userId, ready } = useAuth();
  return (
    <AppShell>
      <StudyLibrary userId={userId} ready={ready} screen="bible" bibleGrid={() => null} />
    </AppShell>
  );
}
