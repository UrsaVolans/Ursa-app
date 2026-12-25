// Autoshift overdue tasks (#195). Based on prototype
// Runs on the client when opening the app on a new day (not via server cron) —
// matching the prototype and docs/tech-spec.md ("on first open on a new day").
import { type Day, diffDays } from "./dates";
import { isInactiveTask, type BoardProject } from "./today-board";

export type AutoshiftTask = {
  id: string;
  title: string;
  note: string;
  date: Day | null;
  dayPart: string;
  status: string;
  order: number | null;
  orderS: number | null;
  orderP: number | null;
  orderN: number | null;
  projectId: string | null;
  deletedAt: Date | string | null;
  firstPlannedDate: Day | null;
  carriedCount: number;
  nowDay: Day | null;
  doneAt: Date | string | null;
  rating: number | null;
  /** Repeat (#84): skipped by autoshift — missed occurrences stay on their own day. */
  repeat?: unknown;
};

export type AutoshiftPatch = {
  id: string;
  date: Day | null;
  firstPlannedDate: Day | null;
  carriedCount: number;
  nowDay: Day | null;
  dayPart: string;
  /** The time belonged to the day that has passed (#665). */
  time: null;
  /** Moved to someday (≥7 days since firstPlannedDate). */
  toSomeday: boolean;
};

/**
 * Open tasks with a past date shift to today; after a week from firstPlannedDate, date clears.
 * Tasks in "Сейчас" (Now) clear nowDay and move to "Любое время" (Anytime).
 * The part of the day stays, the time does not (#665).
 */
export function planAutoshift(
  tasks: readonly AutoshiftTask[],
  projects: ReadonlyMap<string, BoardProject>,
  today: Day,
): AutoshiftPatch[] {
  const out: AutoshiftPatch[] = [];
  for (const t of tasks) {
    if (t.deletedAt || t.status !== "open" || !t.date || t.date >= today) continue;
    if (t.repeat) continue;
    if (isInactiveTask(t, projects)) continue;

    const since = t.firstPlannedDate && t.firstPlannedDate <= t.date ? t.firstPlannedDate : t.date;
    const toSomeday = diffDays(since, today) >= 7;
    const clearNow = !!t.nowDay;

    out.push({
      id: t.id,
      date: toSomeday ? null : today,
      firstPlannedDate: since,
      carriedCount: (t.carriedCount || 0) + 1,
      nowDay: clearNow ? null : t.nowDay,
      dayPart: clearNow ? "any" : t.dayPart,
      time: null,
      toSomeday,
    });
  }
  return out;
}

/** Toast text after autoshift — matches prototype. */
export function autoshiftToast(patches: readonly AutoshiftPatch[]): string | null {
  const toToday = patches.filter((p) => !p.toSomeday).length;
  const toSome = patches.filter((p) => p.toSomeday).length;
  if (!toToday && !toSome) return null;
  return [
    toToday ? `Moved to today: ${toToday}` : "",
    toSome ? `week of deferrals → Someday: ${toSome}` : "",
  ]
    .filter(Boolean)
    .join(" · ");
}
