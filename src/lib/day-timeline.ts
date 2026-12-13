/** Rules for the Workspace Day planner on desktop: which leading overnight hours fold away and where it opens. */

const CAP_HOUR = 6;
const DEFAULT_HOUR = 7;

export type TimelinePlan = {
  /** Leading empty hours (from 12 AM) folded into one line; 0 when nothing is folded. */
  collapsedHours: number;
  /** The hour that should sit near the top when the planner opens. */
  scrollHour: number;
};

export function planTimeline({ starts, nowMin, collapse }: {
  /** Start minute of every timed item that day. */
  starts: number[];
  /** Minutes since midnight when viewing today, otherwise null. */
  nowMin: number | null;
  collapse: boolean;
}): TimelinePlan {
  const firstHour = starts.length ? Math.floor(Math.min(...starts) / 60) : 24;
  const nowHour = nowMin === null ? null : Math.floor(nowMin / 60);
  // Open at the current hour today, 7 AM on other days, or the first event when that is earlier.
  const scrollHour = Math.min(nowHour ?? DEFAULT_HOUR, firstHour);
  // Fold 12 AM up to the first hour with an event (never past 6 AM, never over the current hour).
  let collapsedHours = collapse ? Math.min(CAP_HOUR, firstHour, nowHour ?? CAP_HOUR) : 0;
  if (collapsedHours < 2) collapsedHours = 0;
  return { collapsedHours, scrollHour };
}
