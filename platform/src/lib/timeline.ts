// Timeline on Today: the day as one thread. Today the past stands above "Now" at its own time and the
// open tasks and habits below it, under their parts of the day; "Any time" ends the thread.
import { clockTime, dayOf, timeOf, type Day, today } from "./dates";
import { dayLogsOf, type DayLog } from "./day-logs";
import { habitDone, habitMarkId, habitSlip, type HabitMarkRecord } from "./habits";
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
} from "./today-board";

export type TimelineRow =
  | { kind: "label"; id: string; text: string }
  | { kind: "now"; id: "now"; time: string }
  | { kind: "note"; id: string; time: string; log: DayLog }
  /** Completed task or habit; without a time when it was marked on another day */
  | { kind: "done"; id: string; time: string | null; item: BoardItem }
  | { kind: "open"; id: string; item: BoardItem };

export type Timeline = {
  /** Rows on the thread */
  rows: TimelineRow[];
  /** "Any time": stands below the thread */
  anytime: BoardItem[];
};

/** Minutes since the start of the day at 04:00. */
export function ursaMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  return ((h! - 4 + 24) % 24) * 60 + (m || 0);
}

/** Part of the day by the clock: Morning until 12:00, Day until 18:00, then Evening. */
export function partOfMinutes(n: number): Exclude<PartKey, "any"> {
  return n < 480 ? "morning" : n < 840 ? "day" : "evening";
}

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

  for (const t of tasksForDay(input.tasks, input.projects, day, todayDay)) {
    if (cardDone(t) && !kept?.has(t.id)) addDone(t, t.doneAt);
    else open.push(t);
  }
  for (const h of input.habits) {
    const mark = habitMarks.get(habitMarkId(h.id, day));
    // A limit is kept only when the day is over
    const done =
      h.dir === "quit"
        ? day < todayDay && !habitSlip(habitMarks, h.id, day)
        : habitDone({ id: h.id, kind: h.habitKind, dir: h.dir, goal: h.goal }, day, habitMarks);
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
  open.sort(byOrder("order"));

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
      .map((item): TimelineRow => ({ kind: "open", id: item.id, item }));
  const parts = ["morning", "day", "evening"] as const;
  if (isToday) {
    for (const p of parts) section(p, pastOf(p), "past");
    rows.push({ kind: "now", id: "now", time: nowTime });
    for (const p of parts) section(p, openOf(p), "ahead");
  } else for (const p of parts) section(p, [...pastOf(p), ...openOf(p)], "day");

  return { rows, anytime: open.filter((x) => partOf(x) === "any") };
}

/** Whether the row is a habit that is marked with one tap. */
export const isYesNo = (x: BoardItem): boolean => isBoardHabit(x) && x.habitKind === "yesno";
