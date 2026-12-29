import type { QueryClient } from "@tanstack/react-query";

type StudyTitle = { id: string; title: string };
type StudyLinks = {
  rows: { workspace_item_id: string; workspace_items: StudyTitle | null }[];
};

/** Joined day lists and the picker must reflect the same saved document title. */
export function syncStudyTitle(qc: QueryClient, userId: string, itemId: string, title: string) {
  qc.setQueriesData<StudyLinks>({ queryKey: ["study-links", userId] }, (current) =>
    current ? {
      ...current,
      rows: current.rows.map((row) =>
        row.workspace_item_id === itemId && row.workspace_items
          ? { ...row, workspace_items: { ...row.workspace_items, title } }
          : row,
      ),
    } : current,
  );
  qc.setQueriesData<StudyTitle[]>({ queryKey: ["study-picker", userId] }, (current) =>
    current?.map((study) => study.id === itemId ? { ...study, title } : study),
  );
}