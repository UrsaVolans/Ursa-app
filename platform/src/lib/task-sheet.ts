// Task sheet pure logic (P5.5, #655): date heading, suggested spheres and projects, order and drafts.
import { addDays, type Day, timeOf, today, weekday } from "./dates";
import { dayMonth, WEEKDAYS_SHORT } from "./format";
import type { PartKey, TimeEntry } from "./today-board";
import { PART_KEYS, PARTS } from "./today-board";

/** Weekdays over a month and in the repeat settings. */
export const WEEKDAYS_TWO = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"] as const;

/** Segment of the date control; null while the task has no date. */
export type WhenKey = "today" | "tomorrow" | "date";

export const PART_NAMES: Record<PartKey, string> = {
  morning: PARTS[0]!,
  day: PARTS[1]!,
  evening: PARTS[2]!,
  any: PARTS[3]!,
};

export function whenKeyOf(date: Day | null, now: Day = today()): WhenKey | null {
  if (!date) return null;
  if (date === now) return "today";
  return date === addDays(now, 1) ? "tomorrow" : "date";
}

/** Heading of the date: "Today · 19 Dec", "Fri · 25 Dec", with the year when it is another one. */
export function dateHeading(date: Day | null, now: Day = today()): string {
  if (!date) return "No date";
  const when = whenKeyOf(date, now);
  const name =
    when === "today" ? "Today" : when === "tomorrow" ? "Tomorrow" : WEEKDAYS_SHORT[weekday(date)]!;
  const year = date.slice(0, 4) === now.slice(0, 4) ? "" : ` ${date.slice(0, 4)}`;
  return `${name} · ${dayMonth(date)}${year}`;
}

// ---------- Suggested spheres and projects ----------

/** How many chips a collapsed row suggests, the chosen ones included. */
const ROW_MAX = 3;

/**
 * Collapsed row of chips: the chosen ones, then suggestions, up to three in all; more chosen ones
 * are all shown. Chips already on the screen keep their places, so a tap never moves them.
 */
export function chipRow({
  ranked,
  selected,
  shown = [],
}: {
  /** Suggestions, best first; unrelated ones are left out */
  ranked: readonly string[];
  selected: readonly string[];
  /** The row before the last change */
  shown?: readonly string[];
}): string[] {
  const chosen = new Set(selected);
  let free = Math.max(0, ROW_MAX - chosen.size);
  const fits = (id: string) => chosen.has(id) || (ranked.includes(id) && free-- > 0);
  const kept = shown.filter(fits);
  const rest = [...selected, ...ranked].filter((id) => !kept.includes(id));
  return [...kept, ...[...new Set(rest)].filter(fits)];
}

/** The full list opened in place: the row that was shown, then everything else. */
export const chipList = (all: readonly string[], row: readonly string[]): string[] => [
  ...row,
  ...all.filter((id) => !row.includes(id)),
];

/** Spheres to suggest: those of the chosen project, otherwise all; the recent ones first. */
export function rankSpheres(
  live: readonly string[],
  recent: readonly string[],
  ofProject: readonly string[],
): string[] {
  const own = live.filter((id) => !ofProject.length || ofProject.includes(id));
  return [...recent.filter((id) => own.includes(id)), ...own.filter((id) => !recent.includes(id))];
}

/** Projects to suggest: those of any chosen sphere, more matches first, then the recent ones. */
export function rankProjects(
  ids: readonly string[],
  recent: readonly string[],
  spheres: ReadonlySet<string>,
  spheresOf: (projectId: string) => readonly string[],
): string[] {
  const matches = (id: string) => spheresOf(id).filter((s) => spheres.has(s)).length;
  const place = (id: string) => {
    const i = recent.indexOf(id);
    return i < 0 ? recent.length : i;
  };
  return ids
    .map((id) => ({ id, n: matches(id) }))
    .filter((p) => !spheres.size || p.n)
    .sort((a, b) => b.n - a.n || place(a.id) - place(b.id))
    .map((p) => p.id);
}

/** Projects of the tasks changed last, newest first. */
export function recentProjectIds(
  tasks: readonly {
    projectId: string | null;
    deletedAt?: unknown;
    updatedAt?: Date | string | null;
  }[],
): string[] {
  const ids = tasks
    .filter((t) => !t.deletedAt && t.projectId)
    .sort((a, b) => timeOf(b.updatedAt) - timeOf(a.updatedAt))
    .map((t) => t.projectId!);
  return [...new Set(ids)];
}

// ---------- Drafts ----------

/** Only the fields that differ from the record: they are laid over a fresh copy next time. */
export function changedFields<T extends Record<string, unknown>>(base: T, form: T): Partial<T> {
  const out: Partial<T> = {};
  for (const key of Object.keys(form) as (keyof T)[]) {
    if (JSON.stringify(form[key]) !== JSON.stringify(base[key])) out[key] = form[key];
  }
  return out;
}

// ---------- Compact sphere row of the habit sheet ----------

/** 3 most recent spheres + selected spheres + remaining in order. */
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
 * Projects a task can be put into: active ones of the current year (or without a year), ordered;
 * the already chosen project stays in the list even if it is closed or of another year.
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
