// Today screen logic: day parts, groupings, rows, and day total (#192, #194, #200).
// #118: time on tasks outside Today's list shows as muted rows under total (owner decision of 2026-12-05).
import type { TimeSegment } from "./parallel-time";
import { type Day, timeOf } from "./dates";
import { fmtMin } from "./format";
import { type GroupMode, ORDER_KEY, type OrderField } from "./group-mode";
import {
  type HabitDir,
  type HabitKind,
  type HabitPlan,
  habitPlanOn,
  type HabitRecord,
} from "./habits";
import { currentOccurrence, type RepeatRule, repeatDoneOn, repeatShownOn } from "./repeat";

export const PART_KEYS = ["morning", "day", "evening", "any"] as const;
export type PartKey = (typeof PART_KEYS)[number];
export const PARTS = ["Morning", "Day", "Evening", "Any time"] as const;

export type BoardTask = {
  itemKind?: "task";
  id: string;
  title: string;
  note: string;
  date: string | null;
  dayPart: string;
  /** Clock time HH:MM of a task of this day (#665) */
  time?: string | null;
  status: string;
  order: number | null;
  orderS?: number | null;
  orderP?: number | null;
  orderN?: number | null;
  nowDay?: string | null;
  projectId: string | null;
  deletedAt: Date | string | null;
  createdAt: Date | string;
  /** Completion time (timeline mode, #473). */
  doneAt?: Date | string | null;
  sphereIds: string[];
  /** Repeat (#84): rule, completed days, and skipped days. */
  repeat?: RepeatRule | null;
  repeatDone?: readonly Day[] | null;
  repeatSkip?: readonly Day[] | null;
  /** Repeating occurrence on the board: its day (card date and status reflect this occurrence). */
  repeatDay?: Day;
  /** Repeating occurrence on the board: series start day (original task date). */
  repeatStart?: Day;
  /** Number of times the task shifted forward automatically (autoshift). */
  carriedCount?: number;
};

/** Habit item on the Today board — lives in the same groups as tasks (11.2). */
export type BoardHabit = {
  itemKind: "habit";
  id: string;
  title: string;
  habitKind: HabitKind;
  dir: HabitDir;
  goal: number;
  unit: string;
  step: number | null;
  weekdays: number[];
  pastPlans?: HabitPlan[] | null;
  dayPart: string;
  color: string;
  icon?: string | null;
  order: number | null;
  orderS?: number | null;
  orderP?: number | null;
  orderN?: number | null;
  nowDay?: string | null;
  projectId: string | null;
  archived: boolean;
  startDate?: string | null;
  endDate?: string | null;
  deletedAt: Date | string | null;
  createdAt: Date | string;
  updatedAt?: Date | string | null;
  sphereIds: string[];
};

/** A habit as the board shows it: with the plan it had on the day. */
export function toBoardHabit(habit: HabitRecord, day: Day): BoardHabit {
  const h = habitPlanOn(habit, day);
  return {
    itemKind: "habit",
    id: h.id,
    title: h.title,
    habitKind: h.kind,
    dir: h.dir,
    goal: h.goal,
    unit: h.unit ?? "",
    step: h.step ?? null,
    weekdays: h.weekdays ?? [0, 1, 2, 3, 4, 5, 6],
    pastPlans: h.pastPlans ?? null,
    dayPart: h.dayPart || "any",
    color: h.color,
    icon: h.icon ?? null,
    order: h.order ?? null,
    orderS: h.orderS ?? null,
    orderP: h.orderP ?? null,
    orderN: h.orderN ?? null,
    nowDay: h.nowDay ?? null,
    projectId: h.projectId ?? null,
    archived: !!h.archived,
    startDate: h.startDate ?? null,
    endDate: h.endDate ?? null,
    deletedAt: h.deletedAt ?? null,
    createdAt: h.createdAt ?? new Date(0),
    updatedAt: h.updatedAt ?? null,
    sphereIds: h.sphereIds ?? [],
  };
}

/** The habit itself, without what the board needs. */
export const habitRecord = (h: BoardHabit): HabitRecord => ({ ...h, kind: h.habitKind });

export type BoardItem = BoardTask | BoardHabit;

export const isBoardHabit = (x: BoardItem): x is BoardHabit => x.itemKind === "habit";

export type BoardProject = {
  id: string;
  title: string;
  status: string;
  deletedAt: Date | string | null;
  icon?: string | null;
  order?: number | null;
  /** Color of the main sphere of the project; without a sphere the common spare color */
  color?: string | null;
};

export type BoardSphere = {
  id: string;
  title: string;
  color: string;
  icon?: string | null;
  order?: number | null;
  deletedAt: Date | string | null;
  archived?: boolean | null;
};

export type TimeEntry = {
  taskId: string;
  day: string;
  minutes: number;
  /** Running stretches recorded by the timer (#618) */
  segments?: TimeSegment[] | null;
  deletedAt?: Date | string | null;
};

/** Tasks in inactive projects are hidden from Today. */
export function isInactiveTask(
  task: Pick<BoardTask, "projectId">,
  projects: ReadonlyMap<string, BoardProject>,
): boolean {
  if (!task.projectId) return false;
  const p = projects.get(task.projectId);
  return !!p && !p.deletedAt && !!p.status && p.status !== "active";
}

/**
 * Card for day-less lists — Project and Inbox (#334). An open series appears as today's or its
 * nearest occurrence (`date` and `repeatDay` match that occurrence). `status` keeps the series
 * status so lists sort it normally; `cardDone` reports whether that occurrence is marked done.
 */
export function listCard<T extends BoardTask>(t: T, now: Day): T {
  if (!t.repeat || t.status !== "open") return t;
  const day = currentOccurrence(t, now);
  if (!day) return t;
  return {
    ...t,
    date: day,
    repeatDay: day,
    repeatStart: t.date!,
  };
}

/** Whether the card should show strikethrough: occurrence mark for repeating, status otherwise. */
export function cardDone(t: Pick<BoardTask, "status" | "repeatDay" | "repeatDone">): boolean {
  return t.repeatDay ? !!t.repeatDone?.includes(t.repeatDay) : t.status === "done";
}

/**
 * Tasks for a day. Repeating tasks (#84) expand into their scheduled occurrence for that day,
 * with `date` set to that day and `status` reflecting that occurrence (ignoring overall series status).
 */
export function tasksForDay<T extends BoardTask>(
  tasks: readonly T[],
  projects: ReadonlyMap<string, BoardProject>,
  day: Day,
): T[] {
  const out: T[] = [];
  for (const t of tasks) {
    if (t.deletedAt || t.status === "cancelled" || isInactiveTask(t, projects)) continue;
    if (t.repeat) {
      if (!repeatShownOn(t, day)) continue;
      out.push({
        ...t,
        date: day,
        status: repeatDoneOn(t, day) ? "done" : "open",
        repeatDay: day,
        repeatStart: t.date!,
      });
    } else if (t.date === day) out.push(t);
  }
  return out;
}

/** Part of the day of a task or habit; an unknown value counts as "Any time". */
export function partOf(t: { dayPart: string }): PartKey {
  return PART_KEYS.find((k) => k === t.dayPart) ?? "any";
}

/** Task is in "Now": nowDay matches the date of the task. */
export function isNow(t: Pick<BoardTask, "nowDay" | "date">): boolean {
  return !!t.nowDay && t.nowDay === t.date;
}

export type BoardGroup = {
  key: string;
  title: string;
  items: BoardItem[];
  /** Color of the project or sphere: a dot before the heading */
  dot?: string | null;
};

function liveProject(id: string | null | undefined, projects: ReadonlyMap<string, BoardProject>) {
  if (!id) return null;
  const p = projects.get(id);
  return p && !p.deletedAt ? p : null;
}

/** Whether a task or habit is in "Now". */
export function itemNowOn(t: BoardItem, day: Day): boolean {
  if (isBoardHabit(t)) return t.nowDay === day;
  return isNow(t);
}

/** Order of the rows of a grouping; without a place of its own a row stands by the common order. */
export function byOrder(field: OrderField): (a: BoardItem, b: BoardItem) => number {
  const place = (t: BoardItem) => t[field] ?? 1000 + (t.order ?? 0);
  return (a, b) => place(a) - place(b) || timeOf(a.createdAt) - timeOf(b.createdAt);
}

/**
 * Groups of a grouping: parts of the day, spheres, projects, or Now and Later. "No sphere" and
 * "No project" stand last. A completed item stays where it was. Habits live beside the tasks (#125).
 */
function groupsFor(
  mode: GroupMode,
  items: readonly BoardItem[],
  day: Day,
  spheres: readonly BoardSphere[],
  projects: ReadonlyMap<string, BoardProject>,
): BoardGroup[] {
  if (mode === "spheres" || mode === "projects") {
    const live: (BoardSphere | BoardProject)[] =
      mode === "spheres"
        ? spheres.filter((s) => !s.deletedAt && !s.archived)
        : [...projects.values()].filter((p) => !p.deletedAt);
    const groups = live
      .slice()
      .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
      .map((g) => ({
        key: g.id,
        title: g.title.trim() || "Untitled",
        dot: g.color ?? null,
        items: [] as BoardItem[],
      }));
    const by = new Map(groups.map((g) => [g.key, g.items]));
    const none: BoardItem[] = [];
    for (const t of items) {
      const own =
        mode === "spheres" ? t.sphereIds.find((id) => by.has(id)) : (t.projectId ?? undefined);
      ((own && by.get(own)) || none).push(t);
    }
    return [
      ...groups.filter((g) => g.items.length),
      { key: "none", title: mode === "spheres" ? "No sphere" : "No project", items: none },
    ];
  }

  if (mode === "now") {
    return [
      { key: "now", title: "Now", items: items.filter((t) => itemNowOn(t, day)) },
      { key: "later", title: "Later", items: items.filter((t) => !itemNowOn(t, day)) },
    ];
  }

  return PART_KEYS.map((key, i) => ({
    key,
    title: PARTS[i]!,
    items: items.filter((t) => partOf(t) === key),
  }));
}

/** Groups of the grouping with their items in order. */
export function prepareGroups(
  mode: GroupMode,
  items: readonly BoardItem[],
  day: Day,
  spheres: readonly BoardSphere[],
  projects: ReadonlyMap<string, BoardProject>,
): BoardGroup[] {
  const field = ORDER_KEY[mode];
  return groupsFor(mode, items, day, spheres, projects).map((g) => ({
    ...g,
    items: g.items.slice().sort(byOrder(field)),
  }));
}

/** What stands under the title of a task: a dot of color, a name, the time or the part of the day. */
export type RowCaption = { color: string | null; name: string; part: string };

/**
 * Caption of a task row: the project, and without a project the sphere. In "Projects" it names the
 * sphere, in "Spheres" the project; outside "Parts of day" the part of the day follows. A time
 * stands in the place of the part, in every grouping (#665).
 */
export function rowCaption(
  t: Pick<BoardTask, "sphereIds" | "projectId" | "dayPart" | "time">,
  mode: GroupMode,
  spheres: readonly BoardSphere[],
  projects: ReadonlyMap<string, BoardProject>,
): RowCaption {
  const live = t.sphereIds.map((id) =>
    spheres.find((s) => s.id === id && !s.deletedAt && !s.archived),
  );
  const sphere = live.find((s) => !!s);
  const project = liveProject(t.projectId, projects);
  const named = mode === "projects" ? sphere : mode === "spheres" ? project : (project ?? sphere);
  const color =
    mode === "spheres" ? (project?.color ?? sphere?.color) : (sphere?.color ?? project?.color);
  return {
    color: named ? (color ?? null) : null,
    name: named ? named.title.trim() || "Untitled" : "",
    part: t.time ? t.time : mode === "parts" ? "" : PARTS[PART_KEYS.indexOf(partOf(t))]!,
  };
}

/**
 * Patch applied to a task/habit when dropped onto another group.
 * Based on dropPatch() in prototype
 */
export function dropPatch(
  mode: GroupMode,
  key: string,
  from: string | null,
  t: BoardItem,
  day: Day,
): Partial<Pick<BoardTask, "dayPart" | "time" | "nowDay" | "projectId" | "sphereIds">> {
  if (mode === "parts") {
    // A time lies in its own part: another one clears it (#665)
    const leaves = !isBoardHabit(t) && !!t.time && key !== partOf(t);
    return { dayPart: key, ...(leaves ? { time: null } : {}) };
  }
  // Timeline (#473) is ordered by time, not by a group: dropping does not change the item.
  if (mode === "timeline") return {};
  if (mode === "now") {
    return { nowDay: key === "now" ? (isBoardHabit(t) ? day : t.date) : null };
  }
  if (key === from) return {};
  if (mode === "projects") return { projectId: key === "none" ? null : key };
  // spheres: first live sphere determines the group; moving replaces it
  const cur = t.sphereIds;
  if (key === "none") return { sphereIds: [] };
  if (from === "none" || !from || !cur.includes(from)) {
    return { sphereIds: [key, ...cur.filter((x) => x !== key)] };
  }
  return { sphereIds: [...new Set(cur.map((x) => (x === from ? key : x)))] };
}

export type SphereSpend = { id: string; title: string; color: string; minutes: number };

export type OrphanSpend = {
  taskId: string;
  title: string;
  minutes: number;
  reason: "moved" | "no date" | "deleted" | "cancelled" | "project inactive";
};

function orphanReason(
  task: BoardTask | undefined,
  day: Day,
  projects: ReadonlyMap<string, BoardProject>,
): OrphanSpend["reason"] | null {
  if (!task) return "deleted";
  if (task.deletedAt) return "deleted";
  if (task.status === "cancelled") return "cancelled";
  if (isInactiveTask(task, projects)) return "project inactive";
  if (!task.date) return "no date";
  if (task.date !== day) return "moved";
  return null;
}

/** Day total: total minutes, breakdown by sphere, and muted orphan rows for off-list time (#118). */
export function dayTotal(
  day: Day,
  entries: readonly TimeEntry[],
  tasks: readonly BoardTask[],
  spheres: readonly BoardSphere[],
  projects: ReadonlyMap<string, BoardProject>,
): { total: number; bySphere: SphereSpend[]; orphans: OrphanSpend[] } {
  const byId = new Map(tasks.map((t) => [t.id, t]));
  const live = new Map(spheres.filter((s) => !s.deletedAt && !s.archived).map((s) => [s.id, s]));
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
        if (!live.has(sid)) continue;
        bySp.set(sid, (bySp.get(sid) || 0) + e.minutes);
      }
    } else {
      const reason = orphanReason(t, day, projects) ?? "deleted";
      orphans.push({
        taskId: e.taskId,
        title: t?.title?.trim() || "Untitled",
        minutes: e.minutes,
        reason,
      });
    }
  }

  const bySphere: SphereSpend[] = [...bySp.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([id, minutes]) => {
      const sp = live.get(id)!;
      return { id, title: sp.title, color: sp.color, minutes };
    });

  orphans.sort((a, b) => b.minutes - a.minutes || a.title.localeCompare(b.title, "ru"));
  return { total, bySphere, orphans };
}

export { fmtMin };
