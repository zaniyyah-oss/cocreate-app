import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ query: vi.fn(), contains: vi.fn(), update: vi.fn(), from: vi.fn() }));
vi.mock("@tanstack/react-query", () => ({ useQuery: mocks.query }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: mocks.from } }));
import { updatePrayerCategories, useSavedPrayers } from "@/lib/saved-prayers-data";

describe("saved prayer category data", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.query.mockImplementation((options: unknown) => options);
  });
  it("filters a topic in the owner-scoped query, not just the visible page", async () => {
    const chain = {
      select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis(), order: vi.fn().mockReturnThis(),
      range: vi.fn().mockReturnThis(), contains: mocks.contains.mockReturnThis(),
      then: (resolve: (value: unknown) => void) => resolve({ data: [], error: null }),
    };
    mocks.from.mockReturnValue(chain);
    const options = useSavedPrayers("owner", "Family") as unknown as { queryFn: () => Promise<unknown> };
    await options.queryFn();
    expect(chain.eq).toHaveBeenCalledWith("user_id", "owner");
    expect(mocks.contains).toHaveBeenCalledWith("categories", ["Family"]);
  });
  it("category saves cannot overwrite a prayer's title or description", async () => {
    const row = { id: "saved", title: "Family prayer", notes: "Keep these details", categories: ["Family", "Mind"] };
    const chain = {
      update: mocks.update.mockReturnThis(), eq: vi.fn().mockReturnThis(), select: vi.fn().mockReturnThis(),
      single: vi.fn().mockResolvedValue({ data: row, error: null }),
    };
    mocks.from.mockReturnValue(chain);
    expect(await updatePrayerCategories("saved", ["Family", "Mind", " family "])).toEqual(row);
    expect(mocks.update).toHaveBeenCalledWith({ categories: ["Family", "Mind"], updated_at: expect.any(String) });
  });
});