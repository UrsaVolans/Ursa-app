// Timeline on Today: the day as one thread. Today the past stands above "Now" at its own time and the
// open tasks and habits below it, under their parts of the day; "Any time" ends the thread.
import { clockTime, dayOf, timeOf, type Day, today } from "./dates";
import { dayLogsOf, type DayLog } from "./day-logs";
import { habitDone, habitMarkId, type HabitMarkRecord } from "./habits";
import { partOfMinutes, ursaMinutes } from "./task-time";
import {
  byOrder,
  cardDone,
  isBoardHabit,
  PART_KEYS,
  partOf,
  PARTS,
  tasksForDay,
  type BoardHabit,
  type BoardItem,
  type BoardProject,
  type BoardTask,
  type PartKey,
  habitRecord,
} from "./today-board";

export type TimelineRow =
  | { kind: "label"; id: string; text: string }
  | { kind: "now"; id: "now"; time: string }
  | { kind: "note"; id: string; time: string; log: DayLog }
  /** Completed task or habit; without a time when it was marked on another day */
  | { kind: "done"; id: string; time: string | null; item: BoardItem }
  /** Open task or habit; an appointment has its time */
  | { kind: "open"; id: string; time: string | null; item: BoardItem };

export type Timeline = {
  /** Rows on the thread */
  rows: TimelineRow[];
  /** "Any time": stands below the thread */
  anytime: BoardItem[];
  /** The nearest open task whose time has not passed yet; on another day there is none */
  next: string | null;
};

/** Where a completed item without its own time stands, in minutes since 04:00. */
const MIDDLE: Record<PartKey, number> = { morning: 300, day: 600, evening: 960, any: 480 };

const stamp = (v: Date | string | null | undefined, day: Day): string | null => {
  if (!v) return null;
  try {
    return dayOf(v) === day ? clockTime(v instanceof Date ? v : Date.parse(v)) : null;
  } catch {
    return null;
  }
};

export function buildTimeline(input: {
  day: Day;
  todayDay?: Day;
  nowMs?: number;
  tasks: readonly BoardTask[];
  habits: readonly BoardHabit[];
  habitMarks: ReadonlyMap<string, HabitMarkRecord>;
  dayLogs: readonly DayLog[];
  projects: ReadonlyMap<string, BoardProject>;
  /** Marked in this very view: these rows stay where they are */
  kept?: ReadonlySet<string>;
}): Timeline {
  const { day, habitMarks, kept } = input;
  const nowMs = input.nowMs ?? Date.now();
  const todayDay = input.todayDay ?? today(nowMs);
  const isToday = day === todayDay;
  const nowTime = clockTime(nowMs);

  const past: { row: TimelineRow; part: PartKey; min: number; tie: number }[] = [];
  const open: BoardItem[] = [];

  const addDone = (item: BoardItem, at: Date | string | null | undefined) => {
    const time = stamp(at, day);
    const min = time ? ursaMinutes(time) : MIDDLE[partOf(item)];
    // A mark without a time never stands ahead of the present
    const place = isToday ? Math.min(min, ursaMinutes(nowTime)) : min;
    past.push({
      row: { kind: "done", id: item.id, time, item },
      part: partOfMinutes(place),
      min: place,
      tie: timeOf(at) || timeOf(item.createdAt),
    });
  };

  for (const t of tasksForDay(input.tasks, input.projects, day)) {
    if (cardDone(t) && !kept?.has(t.id)) addDone(t, t.doneAt);
    else open.push(t);
  }
  for (const h of input.habits) {
    const mark = habitMarks.get(habitMarkId(h.id, day));
    const done = habitDone(habitRecord(h), day, habitMarks, todayDay);
    if (done && !kept?.has(h.id)) addDone(h, mark?.updatedAt ?? mark?.createdAt);
    else open.push(h);
  }
  for (const log of dayLogsOf(input.dayLogs, day)) {
    const min = ursaMinutes(log.time);
    past.push({
      row: { kind: "note", id: log.id, time: log.time, log },
      part: partOfMinutes(min),
      min,
      tie: timeOf(log.createdAt),
    });
  }
  past.sort((a, b) => a.min - b.min || a.tie - b.tie || a.row.id.localeCompare(b.row.id));
  // Tasks with a time stand ahead of the others of their part, by that time
  const atOf = (x: BoardItem) => (isBoardHabit(x) ? null : (x.time ?? null));
  const minOf = (x: BoardItem) => {
    const time = atOf(x);
    return time ? ursaMinutes(time) : Infinity;
  };
  const byTime = (a: BoardItem, b: BoardItem) => (minOf(a) === minOf(b) ? 0 : minOf(a) - minOf(b));
  open.sort(byOrder("order")).sort(byTime);

  const rows: TimelineRow[] = [];
  const section = (key: PartKey, list: TimelineRow[], where: string) => {
    if (list.length)
      rows.push({ kind: "label", id: `${where}-${key}`, text: PARTS[PART_KEYS.indexOf(key)]! });
    rows.push(...list);
  };
  const pastOf = (key: PartKey) => past.filter((x) => x.part === key).map((x) => x.row);
  const openOf = (key: PartKey) =>
    open
      .filter((x) => partOf(x) === key)
      .map((item): TimelineRow => ({ kind: "open", id: item.id, time: atOf(item), item }));
  const parts = ["morning", "day", "evening"] as const;
  if (isToday) {
    for (const p of parts) section(p, pastOf(p), "past");
    rows.push({ kind: "now", id: "now", time: nowTime });
    for (const p of parts) section(p, openOf(p), "ahead");
  } else for (const p of parts) section(p, [...pastOf(p), ...openOf(p)], "day");

  const next = isToday
    ? open.find(
        (x) => atOf(x) && minOf(x) >= ursaMinutes(nowTime) && !(!isBoardHabit(x) && cardDone(x)),
      )
    : null;
  return { rows, anytime: open.filter((x) => partOf(x) === "any"), next: next?.id ?? null };
}

/** Whether the row is a habit that is marked with one tap. */
export const isYesNo = (x: BoardItem): boolean => isBoardHabit(x) && x.habitKind === "yesno";
