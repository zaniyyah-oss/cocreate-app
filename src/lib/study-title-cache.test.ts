import { QueryClient } from "@tanstack/react-query";
import { describe, expect, it } from "vitest";
import { syncStudyTitle } from "./study-title-cache";

describe("saved study titles", () => {
  it("updates Read on every cached day and in the picker without refreshing", () => {
    const qc = new QueryClient();
    const data = {
      rows: [
        { workspace_item_id: "study", status: "new", workspace_items: { id: "study", title: "Untitled study", kind: "study" } },
        { workspace_item_id: "other", status: "continued", workspace_items: { id: "other", title: "Other study" } },
        { workspace_item_id: "deleted", workspace_items: null },
      ],
      lastEdited: { study: "2026-12-27" },
    };
    const today = ["study-links", "owner", "2026-12-28"];
    const tomorrow = ["study-links", "owner", "2026-12-29"];
    qc.setQueryData(today, data);
    qc.setQueryData(tomorrow, data);
    qc.setQueryData(["study-links", "someone-else", "2026-12-28"], data);
    qc.setQueryData(["study-picker", "owner"], [{ id: "study", title: "Untitled study", folder_id: "folder" }]);

    syncStudyTitle(qc, "owner", "study", "Identity study");

    const updated = { ...data, rows: [{ ...data.rows[0], workspace_items: { id: "study", title: "Identity study", kind: "study" } }, data.rows[1], data.rows[2]] };
    expect(qc.getQueryData(today)).toEqual(updated);
    expect(qc.getQueryData(tomorrow)).toEqual(updated);
    expect(qc.getQueryData(["study-picker", "owner"])).toEqual([{ id: "study", title: "Identity study", folder_id: "folder" }]);
    expect(qc.getQueryData(["study-links", "someone-else", "2026-12-28"])).toEqual(data);
    qc.clear();
  });

  it("does not invent day links or picker results when they have not loaded", () => {
    const qc = new QueryClient();
    syncStudyTitle(qc, "owner", "study", "Identity study");
    expect(qc.getQueryCache().getAll()).toHaveLength(0);
  });
});