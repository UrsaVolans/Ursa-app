// Точка над будущим днём с открытыми делами (#67 / П5.3).
// Как paintDayDots / dayHasPlan / inactiveTask в app/js/today.js: привычки не считаются;
// сделанные, отменённые, удалённые и дела неактивного проекта — тоже.
// Repeating tasks (#84) do not light the dot (owner decision of 2026-12-02).
import type { Day } from "./dates";

export type PlanTask = {
  deletedAt: Date | string | null;
  status: string;
  date: string | null | undefined;
  projectId?: string | null;
  /** Правило повтора (#84): дело с повтором точку не зажигает. */
  repeat?: unknown;
};

export type PlanProject = {
  id: string;
  deletedAt: Date | string | null;
  status: string;
};

/** Дело из замороженного, завершённого или отменённого проекта не видно в «Сегодня». */
export function isInactiveTask(
  task: PlanTask,
  projects: ReadonlyMap<string, PlanProject>,
): boolean {
  if (!task.projectId) return false;
  const p = projects.get(task.projectId);
  return !!p && !p.deletedAt && !!p.status && p.status !== "active";
}

/** Открытое дело с датой, которое зажигает точку. */
export function dayHasPlan(task: PlanTask, projects: ReadonlyMap<string, PlanProject>): boolean {
  return (
    !task.deletedAt &&
    task.status === "open" &&
    !!task.date &&
    !task.repeat &&
    !isInactiveTask(task, projects)
  );
}

/** Дни строго после «сегодня», на которых есть хотя бы одно такое дело. */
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
