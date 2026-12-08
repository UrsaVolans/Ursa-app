// Логика «Сегодня» для частей дня, карточек и итога (#192).
// Образец — fillTasks / renderTotal / inactiveTask в app/js/today.js.
// #118: время у дел вне списка дня — бледные строки под итогом (решение Марины 05.12).
import type { Day } from "./dates";
import { fmtMin } from "./format";

export const PART_KEYS = ["morning", "day", "evening", "any"] as const;
export type PartKey = (typeof PART_KEYS)[number];
export const PARTS = ["Утро", "День", "Вечер", "Любое время"] as const;

export type DayFilter = "all" | "tasks" | "habits";

export type BoardTask = {
  id: string;
  title: string;
  note: string;
  date: string | null;
  dayPart: string;
  status: string;
  order: number | null;
  projectId: string | null;
  deletedAt: Date | string | null;
  createdAt: Date | string;
  sphereIds: string[];
};

export type BoardProject = {
  id: string;
  title: string;
  status: string;
  deletedAt: Date | string | null;
};

export type BoardSphere = {
  id: string;
  title: string;
  color: string;
  deletedAt: Date | string | null;
  archived?: boolean | null;
};

export type TimeEntry = {
  taskId: string;
  day: string;
  minutes: number;
  deletedAt?: Date | string | null;
};

/** Дело из неактивного проекта не видно в «Сегодня». */
export function isInactiveTask(
  task: Pick<BoardTask, "projectId">,
  projects: ReadonlyMap<string, BoardProject>,
): boolean {
  if (!task.projectId) return false;
  const p = projects.get(task.projectId);
  return !!p && !p.deletedAt && !!p.status && p.status !== "active";
}

/** Дела выбранного дня для списка (без удалённых, отменённых и неактивных проектов). */
export function tasksForDay(
  tasks: readonly BoardTask[],
  projects: ReadonlyMap<string, BoardProject>,
  day: Day,
): BoardTask[] {
  return tasks.filter(
    (t) =>
      !t.deletedAt && t.status !== "cancelled" && t.date === day && !isInactiveTask(t, projects),
  );
}

export type PartGroup = {
  key: PartKey;
  title: string;
  items: BoardTask[];
};

/** Группы по частям дня (режим «parts»). */
export function partGroups(items: readonly BoardTask[]): PartGroup[] {
  return PART_KEYS.map((key, i) => ({
    key,
    title: PARTS[i]!,
    items: items
      .filter((t) => (t.dayPart || "any") === key)
      .slice()
      .sort(
        (a, b) =>
          (a.order ?? 1000) - (b.order ?? 1000) ||
          String(a.createdAt).localeCompare(String(b.createdAt)),
      ),
  }));
}

export type SphereSpend = { id: string; title: string; color: string; minutes: number };

export type OrphanSpend = {
  taskId: string;
  title: string;
  minutes: number;
  reason: "перенесено" | "без даты" | "удалено" | "отменено" | "проект неактивен";
};

function orphanReason(
  task: BoardTask | undefined,
  day: Day,
  projects: ReadonlyMap<string, BoardProject>,
): OrphanSpend["reason"] | null {
  if (!task) return "удалено";
  if (task.deletedAt) return "удалено";
  if (task.status === "cancelled") return "отменено";
  if (isInactiveTask(task, projects)) return "проект неактивен";
  if (!task.date) return "без даты";
  if (task.date !== day) return "перенесено";
  return null;
}

/** Итог дня: сумма минут, по сферам, бледные строки для времени вне списка (#118). */
export function dayTotal(
  day: Day,
  entries: readonly TimeEntry[],
  tasks: readonly BoardTask[],
  spheres: readonly BoardSphere[],
  projects: ReadonlyMap<string, BoardProject>,
): { total: number; bySphere: SphereSpend[]; orphans: OrphanSpend[] } {
  const byId = new Map(tasks.map((t) => [t.id, t]));
  const liveSpheres = new Map(
    spheres.filter((s) => !s.deletedAt && !s.archived).map((s) => [s.id, s]),
  );
  const visible = new Set(tasksForDay(tasks, projects, day).map((t) => t.id));

  let total = 0;
  const bySp = new Map<string, number>();
  const orphans: OrphanSpend[] = [];

  for (const e of entries) {
    if (e.deletedAt || e.day !== day || e.minutes <= 0) continue;
    total += e.minutes;
    const t = byId.get(e.taskId);
    if (t && visible.has(t.id)) {
      for (const sid of t.sphereIds) {
        if (!liveSpheres.has(sid)) continue;
        bySp.set(sid, (bySp.get(sid) || 0) + e.minutes);
      }
    } else {
      const reason = orphanReason(t, day, projects) ?? "удалено";
      orphans.push({
        taskId: e.taskId,
        title: t?.title?.trim() || "Без названия",
        minutes: e.minutes,
        reason,
      });
    }
  }

  const bySphere: SphereSpend[] = [...bySp.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([id, minutes]) => {
      const sp = liveSpheres.get(id)!;
      return { id, title: sp.title, color: sp.color, minutes };
    });

  orphans.sort((a, b) => b.minutes - a.minutes || a.title.localeCompare(b.title, "ru"));
  return { total, bySphere, orphans };
}

export { fmtMin };
