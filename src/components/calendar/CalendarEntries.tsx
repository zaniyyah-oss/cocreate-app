import { useEffect, useRef, useState } from "react";
import { useInfiniteQuery, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate, useSearch } from "@tanstack/react-router";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { calendarDate, dateAt, lastYearDate, type CalendarEntry } from "@/lib/calendar-layout";
import { useCalendarEntries } from "./data";
import { WorkspaceLink } from "./CalendarHub";
import { CALENDAR_CSS } from "./styles";
export function CalendarEntries({ userId }: { userId: string }) {
  const search = useSearch({ strict: false }) as { q?: string; filter?: string; month?: string };
  const navigate = useNavigate();
  const qc = useQueryClient();
  const today = calendarDate(new Date());
  const prior = lastYearDate(today);
  const last = useCalendarEntries(prior ?? "1900-01-01", prior ?? "1900-01-01", userId);
  const [year, setYear] = useState(today.slice(0, 4));
  const [busy, setBusy] = useState<string | null>(null);
  const sentinel = useRef<HTMLDivElement>(null);
  const monthQ = useQuery({
    queryKey: ["calendar-months", userId],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("calendar_entry_months");
      if (error) throw error;
      return data ?? [];
    },
  });
  const months = monthQ.data ?? [],
    years = [...new Set(months.map((m) => m.month.slice(0, 4)))];
  const q = useInfiniteQuery({
    queryKey: ["calendar-history", userId, search.q ?? "", search.filter ?? "", search.month ?? ""],
    initialPageParam: "",
    queryFn: async ({ pageParam }) => {
      let query = supabase
        .rpc("calendar_entry_days")
        .order("entry_date", { ascending: false })
        .limit(30);
      if (pageParam) query = query.lt("entry_date", pageParam);
      if (search.q?.trim()) query = query.ilike("search_text", `%${search.q.trim()}%`);
      if (search.filter === "where") query = query.eq("has_where", true);
      if (search.filter === "prayer") query = query.eq("has_prayer", true);
      if (search.filter === "photos") query = query.not("photo_paths", "eq", "{}");
      if (search.filter === "starred") query = query.eq("is_starred", true);
      if (search.month && /^\d{4}-\d{2}$/.test(search.month)) {
        const d = dateAt(search.month + "-01");
        d.setMonth(d.getMonth() + 1, 0);
        query = query.lte("entry_date", calendarDate(d));
      }
      const { data, error } = await query;
      if (error) throw error;
      return (data ?? []) as CalendarEntry[];
    },
    getNextPageParam: (last) => (last.length ? last.at(-1)?.entry_date : undefined),
  });
  useEffect(() => {
    const node = sentinel.current;
    if (!node) return;
    const observer = new IntersectionObserver(
      (es) => {
        if (es.some((e) => e.isIntersecting) && q.hasNextPage && !q.isFetchingNextPage)
          void q.fetchNextPage();
      },
      { rootMargin: "200px" },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [q.hasNextPage, q.isFetchingNextPage, q.fetchNextPage]);
  const rows = q.data?.pages.flat() ?? [],
    groups = new Map<string, CalendarEntry[]>();
  for (const e of rows) {
    const m = e.entry_date.slice(0, 7);
    groups.set(m, [...(groups.get(m) ?? []), e]);
  }
  const updateSearch = (patch: { q?: string; filter?: string; month?: string }) =>
    navigate({ to: "/calendar/entries", search: { ...search, ...patch }, replace: true });
  const star = async (e: CalendarEntry) => {
    setBusy(e.entry_date);
    try {
      const { error } = await supabase
        .from("devotional_entries")
        .update({ is_starred: !e.is_starred })
        .eq("user_id", userId)
        .eq("entry_date", e.entry_date);
      if (error) throw error;
      await qc.cancelQueries({ queryKey: ["calendar-history"] });
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["calendar-history"] }),
        qc.invalidateQueries({ queryKey: ["calendar-entries"] }),
      ]);
    } catch {
      toast.error("Could not save the star. Please try again.");
    } finally {
      setBusy(null);
    }
  };
  return (
    <div className="ccal">
      <style dangerouslySetInnerHTML={{ __html: CALENDAR_CSS }} />
      <header className="ccal-head">
        <div>
          <Link className="ccal-label ccal-link" to="/calendar">
            ← Calendar
          </Link>
          <h1>Your entries</h1>
          <p className="ccal-sub">
            Every day you filled in your workspace, newest first. Search it, or jump straight to a
            month.
          </p>
        </div>
        <input
          className="ccal-search"
          aria-label="Search what you wrote"
          placeholder={"Search what you wrote, e.g. “birthday”"}
          value={search.q ?? ""}
          onChange={(e) => updateSearch({ q: e.target.value || undefined, month: undefined })}
        />
      </header>
      <div className="ccal-archive">
        <aside className="ccal-jump">
          <span className="ccal-label">Jump to</span>
          {years.map((y) => (
            <div key={y}>
              <button
                className={year === y ? "active" : ""}
                onClick={() => setYear(year === y ? "" : y)}
                aria-expanded={year === y}
              >
                {y}
                <span>{year === y ? "▾" : "▸"}</span>
              </button>
              {year === y &&
                months
                  .filter((m) => m.month.startsWith(y))
                  .map((m) => (
                    <button
                      key={m.month}
                      className={search.month === m.month ? "active" : ""}
                      onClick={() => {
                        updateSearch({ month: m.month });
                        window.scrollTo({ top: 0 });
                      }}
                    >
                      {dateAt(m.month + "-01").toLocaleDateString("en-US", { month: "long" })}
                      <span>{m.entries}</span>
                    </button>
                  ))}
            </div>
          ))}
        </aside>
        <main>
          <div className="ccal-filters">
            {[
              ["", "All entries"],
              ["where", "Where are you"],
              ["prayer", "Prayer"],
              ["photos", "With photos"],
              ["starred", "Starred"],
            ].map(([filter, label]) => (
              <button
                key={filter}
                className={"ccal-btn" + ((search.filter ?? "") === filter ? " primary" : "")}
                aria-pressed={(search.filter ?? "") === filter}
                onClick={() => updateSearch({ filter: filter || undefined })}
              >
                {label}
              </button>
            ))}
          </div>
          {last.data?.[0] && (
            <section className="ccal-card tint">
              <span className="ccal-label">
                On this day ·{" "}
                {dateAt(prior!).toLocaleDateString("en-US", {
                  month: "long",
                  day: "numeric",
                  year: "numeric",
                })}
              </span>
              <p>{last.data[0].preview || last.data[0].title}</p>
              <WorkspaceLink
                entry={last.data[0]}
                templateId={null}
                date={prior!}
                className="ccal-link"
              >
                Open last year's entry →
              </WorkspaceLink>
            </section>
          )}
          {q.isError ? (
            <p role="alert">
              Could not load your entries. <button onClick={() => q.refetch()}>Try again</button>
            </p>
          ) : q.isLoading ? (
            <p>Loading entries…</p>
          ) : (
            <div className="ccal-card">
              {[...groups].map(([m, entries]) => (
                <section key={m}>
                  <span className="ccal-label">
                    {dateAt(m + "-01").toLocaleDateString("en-US", {
                      month: "long",
                      year: "numeric",
                    })}{" "}
                    · {months.find((x) => x.month === m)?.entries ?? entries.length} entries
                  </span>
                  {entries.map((e) => (
                    <article className="ccal-archiverow" key={e.entry_date}>
                      <div className="ccal-dateblock">
                        <small>
                          {dateAt(e.entry_date).toLocaleDateString("en-US", { weekday: "short" })}
                        </small>
                        <strong>{dateAt(e.entry_date).getDate()}</strong>
                      </div>
                      <div>
                        <h3>{e.title}</h3>
                        <p>{e.preview}</p>
                        <div className="ccal-tags">
                          {e.has_where && <span>Where are you</span>}
                          {e.has_prayer && <span>Prayer</span>}
                          {e.photo_paths.length > 0 && (
                            <span>
                              {e.photo_paths.length} photo{e.photo_paths.length === 1 ? "" : "s"}
                            </span>
                          )}
                        </div>
                      </div>
                      <div>
                        <WorkspaceLink
                          entry={e}
                          date={e.entry_date}
                          templateId={null}
                          className="ccal-link"
                        >
                          Open →
                        </WorkspaceLink>
                        <button
                          className="ccal-star"
                          aria-label={`${e.is_starred ? "Unstar" : "Star"} entry ${e.entry_date}`}
                          aria-pressed={e.is_starred}
                          disabled={busy === e.entry_date || q.isFetching}
                          onClick={() => void star(e)}
                        >
                          {e.is_starred ? "★" : "☆"}
                        </button>
                      </div>
                    </article>
                  ))}
                </section>
              ))}
              {!rows.length && (
                <p className="ccal-small">No entries match. Try another filter or search.</p>
              )}
              <div ref={sentinel} />
              {q.hasNextPage && (
                <button
                  className="ccal-btn"
                  disabled={q.isFetchingNextPage}
                  onClick={() => q.fetchNextPage()}
                >
                  {q.isFetchingNextPage ? "Loading…" : "Load older entries"}
                </button>
              )}
              <p className="ccal-small">Days without a saved entry are skipped.</p>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
