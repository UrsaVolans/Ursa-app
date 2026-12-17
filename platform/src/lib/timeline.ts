// Timeline mode for Today: a compressed chronological story of a day.
import { clockTime, dayOf, timeOf, type Day, today } from "./dates";
import { dayLogsOf, type DayLog } from "./day-logs";
import {
  cardDone,
  tasksForDay,
  type BoardHabit,
  type BoardItem,
  type BoardProject,
  type BoardTask,
  type DayFilter,
} from "./today-board";
import { habitDone, habitMarkId, type HabitMarkRecord } from "./habits";

export type TimelinePeriod = "morning" | "day" | "evening";
type Anchor = {
  kind: "anchor";
  id: string;
  period: TimelinePeriod;
  label: "Morning" | "Day" | "Evening";
};
export type TimelineNode =
  | Anchor
  | { kind: "now"; id: "now"; timeLabel: string }
  | { kind: "done-task"; id: string; task: BoardTask; timeLabel: string | null; sortMin: number }
  | { kind: "note"; id: string; log: DayLog; timeLabel: string; sortMin: number }
  | {
      kind: "done-habit";
      id: string;
      habit: BoardHabit;
      mark: HabitMarkRecord | undefined;
      timeLabel: string | null;
      sortMin: number;
      completed: boolean;
    }
  | { kind: "open-task"; id: string; task: BoardTask; period: TimelinePeriod }
  | { kind: "open-habit"; id: string; habit: BoardHabit; period: TimelinePeriod };
export type TimelineData = {
  nodes: TimelineNode[];
  anytime: BoardItem[];
  isToday: boolean;
  isPast: boolean;
  isFuture: boolean;
};
export function ursaMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  return ((h! - 4 + 24) % 24) * 60 + (m || 0);
}
export function periodOfMinutes(n: number): TimelinePeriod {
  return n < 480 ? "morning" : n < 840 ? "day" : "evening";
}
const labels = { morning: "Morning", day: "Day", evening: "Evening" } as const;
const fallback = (part: string) =>
  part === "morning" ? 300 : part === "day" ? 600 : part === "evening" ? 960 : 480;
const timestamp = (v: Date | string | null | undefined, day: Day) => {
  if (!v) return null;
  try {
    return dayOf(v) === day ? clockTime(v instanceof Date ? v : Date.parse(v)) : null;
  } catch {
    return null;
  }
};
const orderItems = <T extends BoardItem>(a: T, b: T) =>
  (a.order ?? Infinity) - (b.order ?? Infinity) || timeOf(a.createdAt) - timeOf(b.createdAt);
export function buildTimeline(input: {
  day: Day;
  todayDay?: Day;
  nowMs?: number;
  filter: DayFilter;
  tasks: readonly BoardTask[];
  habits: readonly BoardHabit[];
  habitMarks: ReadonlyMap<string, HabitMarkRecord>;
  dayLogs: readonly DayLog[];
  projects: ReadonlyMap<string, BoardProject>;
}): TimelineData {
  const { day, filter, habitMarks } = input,
    todayDay = input.todayDay ?? today(input.nowMs ?? Date.now()),
    isToday = day === todayDay,
    isPast = day < todayDay,
    isFuture = day > todayDay;
  const nowLabel = clockTime(input.nowMs ?? Date.now()),
    nowMin = isToday ? ursaMinutes(nowLabel) : null;
  const tasks = filter === "habits" ? [] : tasksForDay(input.tasks, input.projects, day, todayDay),
    habits = filter === "tasks" ? [] : input.habits;
  const story: Array<{
    node: Extract<TimelineNode, { kind: "done-task" | "note" | "done-habit" }>;
    tie: number;
    period: TimelinePeriod;
  }> = [];
  const opens: Record<
    TimelinePeriod,
    Array<Extract<TimelineNode, { kind: "open-task" | "open-habit" }>>
  > = { morning: [], day: [], evening: [] };
  const anytime: BoardItem[] = [];
  const pushOpen = (item: BoardItem) => {
    const p = item.dayPart;
    if (p === "morning" || p === "day" || p === "evening")
      opens[p].push(
        item.itemKind === "habit"
          ? { kind: "open-habit", id: item.id, habit: item, period: p }
          : { kind: "open-task", id: item.id, task: item, period: p },
      );
    else anytime.push(item);
  };
  for (const t of tasks)
    if (cardDone(t)) {
      const stamp = timestamp(t.doneAt, day),
        min = stamp ? ursaMinutes(stamp) : fallback(t.dayPart),
        sortMin = isToday ? Math.min(min, nowMin!) : min;
      story.push({
        node: { kind: "done-task", id: t.id, task: t, timeLabel: stamp, sortMin },
        tie: timeOf(t.doneAt) || timeOf(t.createdAt),
        period: periodOfMinutes(sortMin),
      });
    } else pushOpen(t);
  if (filter === "all")
    for (const log of dayLogsOf(input.dayLogs, day)) {
      const sortMin = ursaMinutes(log.time);
      story.push({
        node: { kind: "note", id: log.id, log, timeLabel: log.time, sortMin },
        tie: timeOf(log.createdAt),
        period: periodOfMinutes(sortMin),
      });
    }
  for (const h of habits) {
    const done = habitDone(
        { id: h.id, kind: h.habitKind, dir: h.dir, goal: h.goal },
        day,
        habitMarks,
      ),
      mark = habitMarks.get(habitMarkId(h.id, day));
    const stamp = timestamp(mark?.updatedAt ?? mark?.createdAt, day);
    if (done || (isPast && !!mark && (mark.value > 0 || mark.slip))) {
      const min = stamp ? ursaMinutes(stamp) : fallback(h.dayPart),
        sortMin = isToday ? Math.min(min, nowMin!) : min;
      story.push({
        node: {
          kind: "done-habit",
          id: h.id,
          habit: h,
          mark,
          timeLabel: stamp,
          sortMin,
          completed: done,
        },
        tie: timeOf(mark?.updatedAt ?? mark?.createdAt) || timeOf(h.createdAt),
        period: periodOfMinutes(sortMin),
      });
    } else pushOpen(h);
  }
  story.sort(
    (a, b) =>
      a.node.sortMin - b.node.sortMin || a.tie - b.tie || a.node.id.localeCompare(b.node.id),
  );
  anytime.sort(orderItems);
  const nodes: TimelineNode[] = [],
    anchored = new Set<TimelinePeriod>();
  const anchor = (p: TimelinePeriod) => {
    if (!anchored.has(p)) {
      nodes.push({ kind: "anchor", id: p, period: p, label: labels[p] });
      anchored.add(p);
    }
  };
  for (const x of story) {
    anchor(x.period);
    nodes.push(x.node);
  }
  if (isToday) nodes.push({ kind: "now", id: "now", timeLabel: nowLabel });
  const current = nowMin === null ? null : periodOfMinutes(nowMin);
  for (const p of ["morning", "day", "evening"] as const) {
    const list = opens[p];
    if (!list.length) continue;
    if (
      !anchored.has(p) ||
      (isToday &&
        current !== null &&
        ["morning", "day", "evening"].indexOf(p) > ["morning", "day", "evening"].indexOf(current))
    )
      anchor(p);
    list.sort((a, b) =>
      orderItems(
        a.kind === "open-task" ? a.task : a.habit,
        b.kind === "open-task" ? b.task : b.habit,
      ),
    );
    nodes.push(...list);
  }
  return { nodes, anytime, isToday, isPast, isFuture };
}
