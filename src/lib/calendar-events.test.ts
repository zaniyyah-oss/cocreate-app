import { beforeEach, describe, expect, it, vi } from "vitest";
const { range, builder } = vi.hoisted(() => {
  const range = vi.fn();
  const builder: Record<string, any> = {};
  for (const method of ["select", "eq", "or", "lte", "order"]) builder[method] = vi.fn(() => builder);
  builder["range"] = range;
  return { range, builder };
});
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: () => builder } }));
import { fetchCalendarEventRows } from "./calendar-events";
describe("calendar event pagination", () => {
  beforeEach(() => range.mockReset());
  it("keeps reading short pages and advances by the number actually returned", async () => {
    range.mockResolvedValueOnce({ data: [{ id: "one" }, { id: "two" }], error: null })
      .mockResolvedValueOnce({ data: [{ id: "three" }], error: null })
      .mockResolvedValueOnce({ data: [], error: null });
    expect(await fetchCalendarEventRows("owner", "2026-12-28", "2027-01-03")).toEqual([{ id: "one" }, { id: "two" }, { id: "three" }]);
    expect(range.mock.calls).toEqual([[0, 499], [2, 501], [3, 502]]);
  });
  it("reports a failed page instead of returning a partial calendar", async () => {
    range.mockResolvedValueOnce({ data: [{ id: "one" }], error: null })
      .mockResolvedValueOnce({ data: null, error: new Error("read failed") });
    await expect(fetchCalendarEventRows("owner", "2026-12-28", "2027-01-03")).rejects.toThrow("read failed");
  });
});