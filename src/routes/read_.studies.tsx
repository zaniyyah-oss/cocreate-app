import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { StudyLibrary } from "@/components/read/StudyLibrary";
import { useAuth } from "@/components/saved-shared";
export const Route = createFileRoute("/read_/studies")({
  validateSearch: (s: Record<string, unknown>): { q?: string; folder?: string; sort?: string } => ({
    q: typeof s.q === "string" ? s.q : undefined,
    folder: typeof s.folder === "string" ? s.folder : undefined,
    sort: typeof s.sort === "string" ? s.sort : undefined,
  }),
  head: () => ({
    meta: [
      { title: "All studies — CoCreate" },
      { name: "description", content: "Browse your studies by folder, book or recent edits." },
      { property: "og:title", content: "All studies — CoCreate" },
      { property: "og:description", content: "Your complete personal study library." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AllStudies,
});
function AllStudies() {
  const { userId, ready } = useAuth();
  return (
    <AppShell>
      <StudyLibrary userId={userId} ready={ready} screen="all" bibleGrid={() => null} />
    </AppShell>
  );
}
