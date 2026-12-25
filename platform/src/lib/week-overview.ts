// Week overview of the Calendar (#474): the tasks of each day from Monday to Sunday and how full the
// day is next to the others. A repeating task counts on each of its days; habits do not count.
import { addDays, type Day, weekStart } from "./dates";
import { dayMonth, plural } from "./format";
import {
  type BoardProject,
  type BoardTask,
  byOrder,
  PART_KEYS,
  partOf,
  tasksForDay,
} from "./today-board";

/** Longest list of titles on one card; the rest is `+N more`. */
export const WEEK_PREVIEW = 3;

export type WeekDay = {
  day: Day;
  /** Tasks of the day in the order of its parts, those with a time first in their part */
  tasks: BoardTask[];
  done: number;
  /** 0–1 of the fullest day of the week */
  load: number;
};

const place = byOrder("order");
function byPart(a: BoardTask, b: BoardTask): number {
  const part = PART_KEYS.indexOf(partOf(a)) - PART_KEYS.indexOf(partOf(b));
  if (part) return part;
  // The day goes on after midnight: 01:00 stands after 23:00
  const clock = (t: BoardTask) => (t.time ? (t.time < "04:00" ? `~${t.time}` : t.time) : "~~");
  const [x, y] = [clock(a), clock(b)];
  return x < y ? -1 : x > y ? 1 : place(a, b);
}

export function weekOverview(
  tasks: readonly BoardTask[],
  projects: ReadonlyMap<string, BoardProject>,
  day: Day,
): WeekDay[] {
  const monday = weekStart(day);
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = addDays(monday, i);
    return { day: d, tasks: tasksForDay(tasks, projects, d).sort(byPart) };
  });
  const most = Math.max(1, ...days.map((d) => d.tasks.length));
  return days.map((d) => ({
    ...d,
    done: d.tasks.filter((t) => t.status === "done").length,
    load: d.tasks.length / most,
  }));
}

/** "3 tasks", with completed ones "1 of 3 done"; an empty day says so. */
export function loadText({ tasks, done }: Pick<WeekDay, "tasks" | "done">): string {
  const n = tasks.length;
  if (!n) return "Nothing planned";
  if (done) return `${done} of ${n} done`;
  return `${n} ${plural(n, ["task", "tasks", "tasks"])}`;
}

/** "21 – 27 Dec", "28 Dec – 3 Jan"; a week of another year names it. */
export function weekTitle(day: Day, today: Day): string {
  const from = weekStart(day);
  const to = addDays(from, 6);
  const start =
    from.slice(0, 7) === to.slice(0, 7) ? String(Number(from.slice(8))) : dayMonth(from);
  const year = to.slice(0, 4) === today.slice(0, 4) || from.slice(0, 4) === today.slice(0, 4);
  return `${start} – ${dayMonth(to)}${year ? "" : ` ${to.slice(0, 4)}`}`;
}
