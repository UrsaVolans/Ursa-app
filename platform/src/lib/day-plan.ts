// Plan dots of the day strip (future days, #67) and of the month calendar (past days too).
// Matches paintDayDots / dayHasPlan / inactiveTask in prototype: habits are excluded,
// as are done, cancelled, deleted tasks and tasks from inactive projects.
// Repeating tasks (#84) do not light the dot (owner decision of 2026-12-02).
import type { Day } from "./dates";

export type PlanTask = {
  deletedAt: Date | string | null;
  status: string;
  date: string | null | undefined;
  projectId?: string | null;
  /** Repeat rule (#84): repeating tasks never trigger day dots. */
  repeat?: unknown;
};

export type PlanProject = {
  id: string;
  deletedAt: Date | string | null;
  status: string;
};

/** Task in a frozen, done, or closed project is hidden from Today. */
export function isInactiveTask(
  task: PlanTask,
  projects: ReadonlyMap<string, PlanProject>,
): boolean {
  if (!task.projectId) return false;
  const p = projects.get(task.projectId);
  return !!p && !p.deletedAt && !!p.status && p.status !== "active";
}

/** Dated open task that qualifies for a future-day dot. */
export function dayHasPlan(task: PlanTask, projects: ReadonlyMap<string, PlanProject>): boolean {
  return (
    !task.deletedAt &&
    task.status === "open" &&
    !!task.date &&
    !task.repeat &&
    !isInactiveTask(task, projects)
  );
}

/**
 * Days with a plan dot in the month calendar, past days included: a day keeps its dot for the tasks
 * done on it; a day to come counts open tasks only.
 */
export function calendarPlanDays(
  tasks: readonly PlanTask[],
  projects: readonly PlanProject[],
  today: Day,
): Set<Day> {
  const byId = new Map(projects.map((p) => [p.id, p]));
  const out = new Set<Day>();
  for (const t of tasks) {
    if (t.deletedAt || !t.date || t.repeat || isInactiveTask(t, byId)) continue;
    if (t.status === "open" || (t.status === "done" && t.date <= today)) out.add(t.date);
  }
  return out;
}

/** Future days strictly after today that contain at least one qualifying task. */
export function plannedDays(
  tasks: readonly PlanTask[],
  projects: readonly PlanProject[],
  today: Day,
): Set<Day> {
  const byId = new Map(projects.map((p) => [p.id, p]));
  const out = new Set<Day>();
  for (const t of tasks) {
    if (dayHasPlan(t, byId) && t.date! > today) out.add(t.date!);
  }
  return out;
}
