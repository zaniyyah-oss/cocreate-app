import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { SavedPrayer } from "@/lib/saved-prayers";

export const savedPrayersKey = (userId: string) => ["saved-prayers", userId] as const;

/** The signed-in user's saved prayers, newest first. */
export function useSavedPrayers(userId: string) {
  return useQuery({
    queryKey: savedPrayersKey(userId),
    enabled: !!userId,
    queryFn: async (): Promise<SavedPrayer[]> => {
      const { data, error } = await supabase
        .from("saved_prayers")
        .select("id,title,notes,created_at")
        .eq("user_id", userId)
        .order("created_at", { ascending: false })
        .order("id", { ascending: true })
        .limit(500);
      if (error) throw error;
      return data ?? [];
    },
  });
}

export async function createSavedPrayer(userId: string, fields: { title: string; notes: string | null }): Promise<SavedPrayer> {
  const { data, error } = await supabase
    .from("saved_prayers")
    .insert({ user_id: userId, title: fields.title, notes: fields.notes })
    .select("id,title,notes,created_at")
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
