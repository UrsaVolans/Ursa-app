// Task sheet pure logic (P5.5) — matches openTaskEd / paintEd / saveTask in prototype
import { addDays, type Day, timeOf, today } from "./dates";
import type { PartKey, TimeEntry } from "./today-board";
import { PART_KEYS, PARTS } from "./today-board";

export type WhenKey = "today" | "tomorrow" | "none" | "custom";

export const PART_NAMES: Record<PartKey, string> = {
  morning: PARTS[0]!,
  day: PARTS[1]!,
  evening: PARTS[2]!,
  any: PARTS[3]!,
};

export function whenKeyOf(date: Day | null, now: Day = today()): WhenKey {
  if (!date) return "none";
  if (date === now) return "today";
  if (date === addDays(now, 1)) return "tomorrow";
  return "custom";
}

export function dateForWhen(key: Exclude<WhenKey, "custom">, now: Day = today()): Day | null {
  if (key === "today") return now;
  if (key === "tomorrow") return addDays(now, 1);
  return null;
}

/** 3 most recent spheres + selected spheres + remaining in order (recentSpheres / orderSpheres). */
export function orderSheetSpheres(
  liveIds: readonly string[],
  selected: ReadonlySet<string>,
  recentFromTasks: readonly string[],
): { shown: Set<string>; order: string[] } {
  const recent = new Set<string>();
  for (const id of recentFromTasks) {
    if (recent.size >= 3) break;
    if (!liveIds.includes(id) || selected.has(id)) continue;
    recent.add(id);
  }
  for (const id of liveIds) {
    if (recent.size >= 3) break;
    if (selected.has(id) || recent.has(id)) continue;
    recent.add(id);
  }
  const shown = new Set([...selected, ...recent]);
  const order = [...shown, ...liveIds.filter((id) => !shown.has(id))];
  return { shown, order };
}

/** Spheres for compact row: selected + shown, or all when expanded. */
export function visibleSheetSpheres(
  liveIds: readonly string[],
  selected: ReadonlySet<string>,
  shown: ReadonlySet<string>,
  allOpen: boolean,
  order: readonly string[],
): string[] {
  const place = (id: string) => {
    const i = order.indexOf(id);
    return i < 0 ? order.length : i;
  };
  const sorted = [...liveIds].sort((a, b) => place(a) - place(b));
  if (allOpen) return sorted;
  return sorted.filter((id) => shown.has(id) || selected.has(id));
}

export function nextOrderInPart(
  tasks: readonly {
    id: string;
    date: string | null;
    dayPart: string;
    order: number | null;
    deletedAt: unknown;
  }[],
  date: Day | null,
  part: PartKey,
  exceptId?: string,
): number {
  let max = 0;
  for (const t of tasks) {
    if (t.deletedAt) continue;
    if (exceptId && t.id === exceptId) continue;
    if (t.date !== date) continue;
    if ((t.dayPart || "any") !== part) continue;
    max = Math.max(max, t.order || 0);
  }
  return 1 + max;
}

export { PART_KEYS, PARTS };

/** Total minutes logged on a task across one day's time entries. */
export function spentOf(rows: readonly TimeEntry[] | undefined, taskId: string): number {
  return rows?.find((e) => e.taskId === taskId && !e.deletedAt)?.minutes ?? 0;
}

/** Spheres from recent tasks: newest-updated first, deduplicated. */
export function recentSphereIds(
  tasks: readonly { id: string; deletedAt?: unknown; updatedAt?: Date | string | null }[],
  sphereIdsOf: (taskId: string) => readonly string[],
): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const t of [...tasks]
    .filter((x) => !x.deletedAt)
    .sort((a, b) => timeOf(b.updatedAt) - timeOf(a.updatedAt))) {
    for (const id of sphereIdsOf(t.id)) {
      if (seen.has(id)) continue;
      seen.add(id);
      out.push(id);
    }
  }
  return out;
}

/** Whether sphere selection matches the set at sheet open. */
export function sameSphereSet(initial: readonly string[], now: ReadonlySet<string>): boolean {
  return now.size === initial.length && initial.every((id) => now.has(id));
}

/**
 * Projects shown in task sheet menu: active projects from current year (or yearless), ordered;
 * the already selected project remains in the list even if from another year or closed.
 */
export function sheetProjects<
  P extends {
    id: string;
    deletedAt?: unknown;
    status?: string | null;
    year?: number | null;
    years?: readonly number[] | null;
    order?: number | null;
  },
>(all: readonly P[], selectedId: string | null, day: Day): P[] {
  const year = Number(day.slice(0, 4));
  const inYear = (p: P) =>
    p.years?.length ? p.years.includes(year) : p.year == null || p.year === year;
  const list = all
    .filter((p) => !p.deletedAt && (!p.status || p.status === "active") && inYear(p))
    .sort((a, b) => (a.order || 0) - (b.order || 0));
  const selected = selectedId ? all.find((p) => p.id === selectedId) : null;
  if (selected && !selected.deletedAt && !list.some((p) => p.id === selected.id)) {
    list.push(selected);
  }
  return list;
}

/** Max task title length — matches Zod schema tasks.title. */
export const TASK_TITLE_MAX = 200;

/**
 * Split text carried over from another sheet ("Заметка → Дело", #338) into title and note
 * without dropping anything: first line (up to 200 chars) becomes title, remainder becomes note.
 */
export function taskPresetFromText(text: string): { title: string; note: string } {
  const clean = text.trim();
  const nl = clean.indexOf("\n");
  const firstLine = (nl === -1 ? clean : clean.slice(0, nl)).trimEnd();
  const title = firstLine.slice(0, TASK_TITLE_MAX).trimEnd();
  const note = clean.slice(title.length).trim();
  return { title, note };
}
