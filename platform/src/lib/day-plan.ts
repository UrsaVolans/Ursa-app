// Plan dots of the day strip and the month calendar (#67, #656), past days included.
// Habits, cancelled and deleted tasks and tasks of inactive projects do not count.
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

/**
 * Days with a plan dot: today and a past day keep it for the tasks done on them; a day to come
 * counts open tasks only.
 */
export function planDays(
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
