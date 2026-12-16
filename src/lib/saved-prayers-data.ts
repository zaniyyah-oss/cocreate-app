import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { normalizePrayerCategories, type SavedPrayer } from "@/lib/saved-prayers";

export const savedPrayersKey = (userId: string) => ["saved-prayers", userId] as const;

/** The signed-in user's saved prayers, newest first. */
export function useSavedPrayers(userId: string, category?: string) {
  return useQuery({
    queryKey: category ? [...savedPrayersKey(userId), { category }] : savedPrayersKey(userId),
    enabled: !!userId,
    queryFn: async (): Promise<SavedPrayer[]> => {
      const rows: SavedPrayer[] = [];
      for (;;) {
        let query = supabase
          .from("saved_prayers")
          .select("id,title,notes,created_at,categories")
          .eq("user_id", userId)
          .order("created_at", { ascending: false })
          .order("id", { ascending: true })
          .range(rows.length, rows.length + 199);
        if (category) query = query.contains("categories", [category]);
        const { data, error } = await query;
        if (error) throw error;
        if (!data?.length) return rows;
        rows.push(...data);
      }
    },
  });
}

export async function createSavedPrayer(userId: string, fields: { title: string; notes: string | null }): Promise<SavedPrayer> {
  const { data, error } = await supabase
    .from("saved_prayers")
    .insert({ user_id: userId, title: fields.title, notes: fields.notes })
    .select("id,title,notes,created_at,categories")
    .single();
  if (error) throw error;
  return data;
}

export async function updateSavedPrayer(id: string, fields: { title: string; notes: string | null }): Promise<void> {
  const { error } = await supabase
    .from("saved_prayers")
    .update({ title: fields.title, notes: fields.notes, updated_at: new Date().toISOString() })
    .eq("id", id);
  if (error) throw error;
}

export async function deleteSavedPrayer(id: string): Promise<void> {
  const { error } = await supabase.from("saved_prayers").delete().eq("id", id);
  if (error) throw error;
}

/** Category updates never overwrite the saved prayer's wording or description. */
export async function updatePrayerCategories(id: string, categories: readonly string[]): Promise<SavedPrayer> {
  const { data, error } = await supabase.from("saved_prayers")
    .update({ categories: normalizePrayerCategories(categories), updated_at: new Date().toISOString() })
    .eq("id", id).select("id,title,notes,created_at,categories").single();
  if (error) throw error;
  return data;
}
