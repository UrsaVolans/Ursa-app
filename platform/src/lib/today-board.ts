// Today screen logic: day parts, groupings, cards, and day total (#192, #194, #200).
// Based on fillTasks / groupsFor / dropPatch / renderTotal in prototype
// #118: time on tasks outside Today's list shows as muted rows under total (owner decision of 2026-12-05).
import { type Day, timeOf, today as todayDay } from "./dates";
import { fmtMin } from "./format";
import { type GroupMode, ORDER_KEY, type OrderField } from "./group-mode";
import type { HabitDir, HabitKind } from "./habits";
import { habitDone } from "./habits";
import { currentOccurrence, type RepeatRule, repeatShownOn, repeatStateOn } from "./repeat";

export const PART_KEYS = ["morning", "day", "evening", "any"] as const;
export type PartKey = (typeof PART_KEYS)[number];
export const PARTS = ["Morning", "Day", "Evening", "Anytime"] as const;

/** "Заметки" (Notes) — shows day notes instead of tasks and habits (Variant 2). */
export type DayFilter = "all" | "tasks" | "habits" | "notes";

export type BoardTask = {
  itemKind?: "task";
  id: string;
  title: string;
  note: string;
  date: string | null;
  dayPart: string;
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
  /** Occurrence is past and undone — card renders dimmed without strikethrough. */
  missed?: boolean;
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
  dayPart: string;
  color: string;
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

export type BoardItem = BoardTask | BoardHabit;

export const isBoardHabit = (x: BoardItem): x is BoardHabit => x.itemKind === "habit";

export type BoardProject = {
  id: string;
  title: string;
  status: string;
  deletedAt: Date | string | null;
  icon?: string | null;
  order?: number | null;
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
    missed: repeatStateOn(t, day, now) === "missed" || undefined,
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
  now: Day = todayDay(),
): T[] {
  const out: T[] = [];
  for (const t of tasks) {
    if (t.deletedAt || t.status === "cancelled" || isInactiveTask(t, projects)) continue;
    if (t.repeat) {
      if (!repeatShownOn(t, day)) continue;
      const state = repeatStateOn(t, day, now);
      out.push({
        ...t,
        date: day,
        status: state === "done" ? "done" : "open",
        repeatDay: day,
        repeatStart: t.date!,
        missed: state === "missed" || undefined,
      });
    } else if (t.date === day) out.push(t);
  }
  return out;
}

export type PartGroup = {
  key: PartKey;
  title: string;
  items: BoardTask[];
};

/** Groups keyed by day part ("parts" mode). */
export function partGroups(items: readonly BoardTask[]): PartGroup[] {
  return PART_KEYS.map((key, i) => ({
    key,
    title: PARTS[i]!,
    items: items
      .filter((t) => (t.dayPart || "any") === key)
      .slice()
      .sort(
        (a, b) =>
          (a.order ?? 1000) - (b.order ?? 1000) || timeOf(a.createdAt) - timeOf(b.createdAt),
      ),
  }));
}

/** Task is in "Сейчас" (Now): nowDay matches task date. */
export function isNow(t: Pick<BoardTask, "nowDay" | "date">): boolean {
  return !!t.nowDay && t.nowDay === t.date;
}

export function doneOn(t: Pick<BoardTask, "status">): boolean {
  return t.status === "done";
}

export function orderValue(t: BoardTask, field: OrderField): number {
  const v = t[field];
  return v != null ? v : 1000 + (t.order ?? 0);
}

export type BoardGroupAdd = {
  part?: PartKey;
  sphereIds?: string[];
  projectId?: string;
  now?: boolean;
};

export type BoardGroup = {
  key: string;
  title: string;
  items: BoardItem[];
  add: BoardGroupAdd;
  /** Group sphere — header glow tint (spheres mode). */
  sphere?: BoardSphere | null;
  /** UI icon or project icon (parts/now/none/project). */
  icon?: "chevron" | "none" | "now" | "later" | "project";
  projectIcon?: string | null;
  /** "Потом" (Later) group renders dimmed. */
  dim?: boolean;
  /** Day part blocks show collapse chevrons. */
  chev?: boolean;
};

function liveProject(id: string | null | undefined, projects: ReadonlyMap<string, BoardProject>) {
  if (!id) return null;
  const p = projects.get(id);
  return p && !p.deletedAt ? p : null;
}

/** Whether task or habit is in "Сейчас" (prototype: nowOn). */
export function itemNowOn(t: BoardItem, day: Day): boolean {
  if (isBoardHabit(t)) return t.nowDay === day;
  return isNow(t);
}

/** Done state for task or habit (prototype: doneOn; clean quit habits are not marked "done"). */
export function itemDoneOn(
  t: BoardItem,
  day: Day,
  marks?: Parameters<typeof habitDone>[2],
): boolean {
  if (isBoardHabit(t)) {
    if (t.dir === "quit") return false;
    return habitDone({ id: t.id, dir: t.dir, goal: t.goal, kind: t.habitKind }, day, marks ?? []);
  }
  return doneOn(t);
}

/** Group counter done check (prototype today.js:302): counts habitDone for all habits including clean quit habits. */
export function itemDoneForCount(
  t: BoardItem,
  day: Day,
  marks?: Parameters<typeof habitDone>[2],
): boolean {
  if (isBoardHabit(t)) {
    return habitDone({ id: t.id, dir: t.dir, goal: t.goal, kind: t.habitKind }, day, marks ?? []);
  }
  return doneOn(t);
}

function orderValueItem(t: BoardItem, field: OrderField): number {
  const v = t[field];
  return v != null ? v : 1000 + (t.order ?? 0);
}

function sortInGroup(
  mode: GroupMode,
  a: BoardItem,
  b: BoardItem,
  day: Day,
  marks?: Parameters<typeof habitDone>[2],
): number {
  const ok = ORDER_KEY[mode];
  const doneFirst =
    mode === "now" ? Number(itemDoneOn(a, day, marks)) - Number(itemDoneOn(b, day, marks)) : 0;
  return (
    doneFirst ||
    orderValueItem(a, ok) - orderValueItem(b, ok) ||
    timeOf(a.createdAt) - timeOf(b.createdAt)
  );
}

/**
 * Build groups for a grouping mode: day parts / spheres / projects / "Сейчас и Потом" (Now & Later).
 * "Без сферы" / "Без проекта" stay last; in `now`, completed items move to "Потом" (#126).
 * Habits live alongside tasks in the same groups (#125 / P5.12).
 */
export function groupsFor(
  mode: GroupMode,
  items: readonly BoardItem[],
  day: Day,
  spheres: readonly BoardSphere[],
  projects: ReadonlyMap<string, BoardProject>,
  marks?: Parameters<typeof habitDone>[2],
): BoardGroup[] {
  if (mode === "spheres" || mode === "projects") {
    const by = new Map<string, { rec: BoardSphere | BoardProject; items: BoardItem[] }>();
    const none: BoardItem[] = [];
    const liveSp = spheres
      .filter((s) => !s.deletedAt && !s.archived)
      .slice()
      .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));

    for (const t of items) {
      let g: BoardSphere | BoardProject | null = null;
      if (mode === "spheres") {
        for (const id of t.sphereIds) {
          const sp = liveSp.find((s) => s.id === id);
          if (sp) {
            g = sp;
            break;
          }
        }
      } else {
        g = liveProject(t.projectId, projects);
      }
      if (!g) {
        none.push(t);
        continue;
      }
      const cur = by.get(g.id);
      if (cur) cur.items.push(t);
      else by.set(g.id, { rec: g, items: [t] });
    }

    const ranked: { id: string }[] =
      mode === "spheres"
        ? liveSp
        : [...projects.values()]
            .filter((p) => !p.deletedAt)
            .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
    const rank = new Map(ranked.map((x, i) => [x.id, i]));
    const rk = (id: string) => (rank.has(id) ? rank.get(id)! : 999);

    const out: BoardGroup[] = [...by.values()]
      .sort((a, b) => rk(a.rec.id) - rk(b.rec.id))
      .map((x) => ({
        key: x.rec.id,
        title: x.rec.title || "Untitled",
        sphere: mode === "spheres" ? (x.rec as BoardSphere) : null,
        icon: mode === "projects" ? ("project" as const) : undefined,
        projectIcon: mode === "projects" ? ((x.rec as BoardProject).icon ?? null) : null,
        items: x.items,
        add: mode === "spheres" ? { sphereIds: [x.rec.id] } : { projectId: x.rec.id },
      }));

    out.push({
      key: "none",
      title: mode === "spheres" ? "No sphere" : "No project",
      icon: "none",
      items: none,
      add: {},
    });
    return out;
  }

  if (mode === "now") {
    return [
      {
        key: "now",
        title: "Now",
        icon: "now",
        items: items.filter((t) => itemNowOn(t, day) && !itemDoneOn(t, day, marks)),
        add: { now: true },
      },
      {
        key: "later",
        title: "Later",
        icon: "later",
        items: items.filter((t) => !itemNowOn(t, day) || itemDoneOn(t, day, marks)),
        add: {},
        dim: true,
      },
    ];
  }

  return PART_KEYS.map((k, i) => ({
    key: k,
    title: PARTS[i]!,
    icon: "chevron" as const,
    chev: true,
    items: items.filter((t) => (t.dayPart || "any") === k),
    add: { part: k },
  }));
}

/** Sort items inside each group and drop empty groups when habitOnly is set (except now). */
export function prepareGroups(
  mode: GroupMode,
  items: readonly BoardItem[],
  day: Day,
  spheres: readonly BoardSphere[],
  projects: ReadonlyMap<string, BoardProject>,
  habitOnly: boolean,
  marks?: Parameters<typeof habitDone>[2],
): BoardGroup[] {
  let groups = groupsFor(mode, items, day, spheres, projects, marks).map((g) => ({
    ...g,
    items: g.items.slice().sort((a, b) => sortInGroup(mode, a, b, day, marks)),
  }));
  if (habitOnly) {
    groups = !items.length ? [] : mode === "now" ? groups : groups.filter((g) => g.items.length);
  }
  return groups;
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
): Partial<Pick<BoardTask, "dayPart" | "nowDay" | "projectId" | "sphereIds">> {
  if (mode === "parts") return { dayPart: key };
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
