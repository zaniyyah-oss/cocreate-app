import { supabase } from "@/integrations/supabase/client";

/** Include older repeating seeds, then expand only the visible date range.
 * Read every matching page: a long calendar must not silently lose schedules. */
export async function fetchCalendarEventRows<T>(userId: string, from: string, through: string): Promise<T[]> {
  const rows: T[] = [];
  for (let offset = 0; ; ) {
    const { data, error } = await supabase.from("user_events" as any)
      .select("id,event_date,end_date,event_type,title,color,notes,item_type,start_time,end_time,hide_from_workspace,repeat_rule")
      .eq("user_id", userId)
      .or(`repeat_rule.not.is.null,end_date.gte.${from},and(end_date.is.null,event_date.gte.${from})`)
      .lte("event_date", through)
      .order("event_date", { ascending: true }).order("id", { ascending: true })
      .range(offset, offset + 499);
    if (error) throw error;
    const page = (data ?? []) as unknown as T[];
    if (!page.length) break;
    rows.push(...page);
    offset += page.length;
  }
  return rows;
}