// Habits: which days belong to a habit, marks, goals, labels, groups of the list, year and month
// of the habit page. "quit" in `dir` is a limit ("At most"); it exists for counts and time only.
import { addDays, type Day, dayOf, monthOf, timeOf, today, weekday, weekStart } from "./dates";
import { WEEKDAYS_LONG, WEEKDAYS_SHORT, dayMonth, fmtNum, plural } from "./format";
import { SPHERE_COLORS } from "./spheres";

export const HABIT_KINDS = {
  yesno: "Yes / no",
  count: "Count",
  time: "Time",
} as const;

export type HabitKind = keyof typeof HABIT_KINDS;
/** "build" is "At least", "quit" is "At most" */
export type HabitDir = "build" | "quit";

/** What the form suggests when the tracking is chosen. */
export const HABIT_GOALS: Record<HabitKind, number> = { yesno: 1, count: 3, time: 20 };

/** What a habit asks for on a day; a change of it counts from today on. */
export type HabitPlanFields = {
  kind: HabitKind;
  dir: HabitDir;
  goal: number;
  unit: string;
  weekdays: number[];
};

/** An earlier plan and the last day it was used. */
export type HabitPlan = HabitPlanFields & { until: Day };

export type HabitRecord = {
  id: string;
  title: string;
  kind: HabitKind;
  dir: HabitDir;
  goal: number;
  unit?: string | null;
  step?: number | null;
  weekdays?: number[] | null;
  /** Earlier plans, oldest first; the fields above are the plan of today */
  pastPlans?: HabitPlan[] | null;
  dayPart?: string | null;
  color: string;
  icon?: string | null;
  sphereIds?: string[] | null;
  projectId?: string | null;
  archived?: boolean | null;
  order?: number | null;
  orderS?: number | null;
  orderP?: number | null;
  orderN?: number | null;
  nowDay?: string | null;
  startDate?: string | null;
  endDate?: string | null;
  createdAt?: Date | string | null;
  updatedAt?: Date | string | null;
  deletedAt?: Date | string | null;
};

export type HabitMarkRecord = {
  id: string;
  habitId: string;
  day: string;
  value: number;
  slip?: boolean | null;
  deletedAt?: Date | string | null;
  createdAt?: Date | string | null;
  updatedAt?: Date | string | null;
};

export const addStep = (v: number, d: number): number =>
  Math.max(0, Math.round((v + d) * 1000) / 1000);

export const liveHabits = (habits: readonly HabitRecord[]): HabitRecord[] =>
  habits
    .filter((h) => !h.deletedAt)
    .slice()
    .sort((a, b) => (a.order || 0) - (b.order || 0) || timeOf(a.createdAt) - timeOf(b.createdAt));

export const habitOf = (
  habits: ReadonlyMap<string, HabitRecord> | readonly HabitRecord[],
  id: string | null | undefined,
): HabitRecord | null => {
  if (!id) return null;
  const h =
    habits instanceof Map
      ? habits.get(id)
      : Array.isArray(habits)
        ? habits.find((x) => x.id === id)
        : null;
  return h && !h.deletedAt ? h : null;
};

export const habitMarkId = (habitId: string, day: Day): string => `${habitId}_${day}`;

export const habitMarkOf = (
  marks: ReadonlyMap<string, HabitMarkRecord> | readonly HabitMarkRecord[],
  habitId: string,
  day: Day,
): HabitMarkRecord | null => {
  const id = habitMarkId(habitId, day);
  const m =
    marks instanceof Map
      ? marks.get(id)
      : Array.isArray(marks)
        ? marks.find((x) => x.id === id)
        : null;
  return m && !m.deletedAt ? m : null;
};

/** Ursa day from ISO timestamp (matches habitDayOf in prototype). */
export function habitDayOf(iso: string | Date | null | undefined): Day | "" {
  if (!iso) return "";
  try {
    return dayOf(iso);
  } catch {
    return "";
  }
}

export function habitStart(
  h: Pick<HabitRecord, "startDate" | "createdAt" | "id">,
  marks: readonly HabitMarkRecord[] = [],
): Day | "" {
  if (h.startDate) return h.startDate;
  let s = habitDayOf(h.createdAt);
  if (s) {
    for (const m of marks) {
      if (m.habitId === h.id && !m.deletedAt && m.day < s) s = m.day;
    }
  }
  return s;
}

/**
 * Start date written by the sheet on save (#305). Legacy habits without startDate (from prototype
 * or snapshot import) keep the start visible on screen (habitStart) instead of "today", otherwise
 * they vanish from past days. New habits take the day they are created on.
 */
export function habitStartToSave(
  editing: Pick<HabitRecord, "startDate" | "createdAt" | "id"> | null | undefined,
  marks: readonly HabitMarkRecord[],
  newDay: Day,
): Day {
  if (!editing) return newDay;
  return habitStart(editing, marks) || newDay;
}

export const habitEnd = (h: Pick<HabitRecord, "archived" | "endDate" | "updatedAt">): Day | "" =>
  h.archived ? h.endDate || habitDayOf(h.updatedAt) : "";

/** Archive fields on save — sheet ("В архив") and "Вернуть" (Restore) in All habits (11.3).
 * Archiving keeps the habit visible through today inclusive (not earlier than startDate);
 * already archived habits keep their endDate; restoring clears endDate. */
export function habitArchiveFields(
  h: Pick<HabitRecord, "archived" | "endDate" | "updatedAt"> | null | undefined,
  archived: boolean,
  startDate: string | null | undefined,
  todayDay: Day = today(),
): { archived: boolean; endDate: Day | null } {
  if (!archived) return { archived: false, endDate: null };
  const lastDay = startDate && startDate > todayDay ? startDate : todayDay;
  return { archived: true, endDate: (h?.archived && habitEnd(h)) || lastDay };
}

// ── Plans: a changed goal and changed days count from today on ──

/** After every real day: the plan of today among the earlier ones. */
const STILL = "9999-12-31";

const planFields = (h: Pick<HabitRecord, keyof HabitPlanFields>): HabitPlanFields => ({
  kind: h.kind,
  dir: h.dir,
  goal: h.goal,
  unit: h.kind === "count" ? (h.unit ?? "") : h.kind === "time" ? "min" : "",
  weekdays: h.weekdays?.length ? h.weekdays : [0, 1, 2, 3, 4, 5, 6],
});

const samePlan = (a: HabitPlanFields, b: HabitPlanFields): boolean =>
  a.kind === b.kind &&
  a.dir === b.dir &&
  a.goal === b.goal &&
  a.unit === b.unit &&
  [...a.weekdays].sort().join() === [...b.weekdays].sort().join();

/** The habit with the plan it had on the day. The result can be asked about any other day too. */
export function habitPlanOn<H extends object>(h: H, day: Day): H {
  const plans = (h as Partial<HabitRecord>).pastPlans;
  const plan = plans?.find((p) => day <= p.until);
  if (!plans || !plan) return h;
  const { until: _, ...fields } = plan;
  const all =
    plans.at(-1)!.until === STILL
      ? plans
      : [...plans, { until: STILL, ...planFields(h as unknown as HabitRecord) }];
  return { ...h, ...fields, pastPlans: all };
}

/** Earlier plans to save with a changed one: the days before today keep what they had. */
export function habitPlansToSave(
  h: HabitRecord,
  next: HabitPlanFields,
  start: Day | "",
  todayDay: Day = today(),
): HabitPlan[] | null {
  const past = h.pastPlans ?? [];
  const now = planFields(h);
  if (samePlan(now, next)) return h.pastPlans ?? null;
  const yesterday = addDays(todayDay, -1);
  const last = past.at(-1);
  // Changed once more on the same day: yesterday already has its plan
  if (last && last.until >= yesterday) return samePlan(last, next) ? past.slice(0, -1) : past;
  if (!start || start > yesterday) return h.pastPlans ?? null;
  return [...past, { until: yesterday, ...now }];
}

export function habitOnDay(
  h: HabitRecord,
  day: Day,
  marks: readonly HabitMarkRecord[] = [],
): boolean {
  const start = habitStart(h, marks);
  const end = habitEnd(h);
  if (start && day < start) return false;
  if (h.archived && (!end || day > end)) return false;
  const days = habitPlanOn(h, day).weekdays;
  return !days || !days.length || days.includes(weekday(day));
}

export const habitValue = (
  marks: ReadonlyMap<string, HabitMarkRecord> | readonly HabitMarkRecord[],
  id: string,
  day: Day,
): number => {
  const m = habitMarkOf(marks, id, day);
  return m ? +m.value || 0 : 0;
};

export const habitSlip = (
  marks: ReadonlyMap<string, HabitMarkRecord> | readonly HabitMarkRecord[],
  id: string,
  day: Day,
): boolean => {
  const m = habitMarkOf(marks, id, day);
  return !!(m && m.slip);
};

export const habitCounted = (h: Pick<HabitRecord, "kind">): boolean => h.kind !== "yesno";

export const markPatch = (
  h: Pick<HabitRecord, "dir" | "goal">,
  value: number,
): { value: number; slip: boolean } => ({
  value,
  slip: h.dir === "quit" && value > (h.goal || 0),
});

/** The goal of the day is reached. A limit is kept only when its day is over. */
export function habitDone(
  h: Pick<HabitRecord, "id" | "dir" | "goal" | "kind">,
  day: Day,
  marks: ReadonlyMap<string, HabitMarkRecord> | readonly HabitMarkRecord[],
  todayDay: Day = today(),
): boolean {
  const plan = habitPlanOn(h, day);
  if (plan.dir === "quit") return day < todayDay && !habitSlip(marks, h.id, day);
  return habitValue(marks, h.id, day) >= (plan.goal || 1);
}

export function habitWeek(day: Day): Day[] {
  const mon = weekStart(day);
  return Array.from({ length: 7 }, (_, i) => addDays(mon, i));
}

/** Progress of the day as numbers: "3/6", for time "12 / 20" (minutes). */
export function habitAmount(
  h: Pick<HabitRecord, "id" | "kind" | "goal">,
  day: Day,
  marks: ReadonlyMap<string, HabitMarkRecord> | readonly HabitMarkRecord[],
): string {
  const parts = [habitValue(marks, h.id, day), h.goal || 0].map(fmtNum);
  return parts.join(h.kind === "time" ? " / " : "/");
}

export function nextHabitColor(habits: readonly HabitRecord[]): string {
  const used = new Set(liveHabits(habits).map((h) => h.color));
  return (
    SPHERE_COLORS.find((c) => !used.has(c)) ??
    SPHERE_COLORS[liveHabits(habits).length % SPHERE_COLORS.length]!
  );
}

/** Habits belonging to a project (non-deleted; archived optional). */
export function projectHabits(
  habits: readonly HabitRecord[],
  projectId: string,
  opts?: { includeArchived?: boolean },
): HabitRecord[] {
  return liveHabits(habits).filter(
    (h) => h.projectId === projectId && (opts?.includeArchived || !h.archived),
  );
}

/** All habits: active in order; archived sorted most recently ended first. */
export function habitListGroups(habits: readonly HabitRecord[]): {
  active: HabitRecord[];
  archived: HabitRecord[];
} {
  const live = liveHabits(habits);
  return {
    active: live.filter((h) => !h.archived),
    archived: live.filter((h) => h.archived).sort((a, b) => habitEnd(b).localeCompare(habitEnd(a))),
  };
}

const dayList = (days: readonly number[] | null | undefined): number[] => {
  const list = [...new Set(days ?? [])].filter((d) => d >= 0 && d <= 6).sort((a, b) => a - b);
  return list.length ? list : [0, 1, 2, 3, 4, 5, 6];
};

/** Days of the plan: "Every day", "Weekdays", "Mon, Wed, Fri", "Sundays". */
export function habitDaysText(days: readonly number[] | null | undefined): string {
  const list = dayList(days);
  const key = list.join("");
  if (list.length === 7) return "Every day";
  if (key === "01234") return "Weekdays";
  if (key === "56") return "Weekends";
  if (list.length === 1) return `${WEEKDAYS_LONG[list[0]!]}s`;
  return list.map((d) => WEEKDAYS_SHORT[d]).join(", ");
}

/** Under the days of the form: "Every day", "Weekdays", "3 days a week". */
export function habitDaysCount(days: readonly number[]): string {
  const list = dayList(days);
  if (list.length === 7 || list.join("") === "01234") return habitDaysText(list);
  return `${list.length} ${plural(list.length, ["day", "days", "days"])} a week`;
}

type Goal = Pick<HabitRecord, "kind" | "dir" | "goal" | "unit">;

/** Unit of the goal: "glasses", "min"; a count without a unit is "times". */
export const habitUnit = (h: Goal): string =>
  h.kind === "time" ? "min" : h.unit?.trim() || plural(h.goal || 0, ["time", "times", "times"]);

/** Goal of a day: "6 glasses", "15 min", "At most 2 cups"; nothing for yes/no. */
export function habitGoalText(h: Goal): string {
  if (h.kind === "yesno") return "";
  const goal = `${fmtNum(h.goal || 0)} ${habitUnit(h)}`;
  return h.dir === "quit" ? `At most ${goal}` : goal;
}

/** Plan of a habit: "Every day · 6 glasses", "Mon, Wed, Fri". */
export const habitPlanText = (h: Goal & Pick<HabitRecord, "weekdays">): string =>
  [habitDaysText(h.weekdays), habitGoalText(h)].filter(Boolean).join(" · ");

/** Under the name on the habit page: "Every day · 6 glasses", "Every day · Morning". */
export const habitPageText = (h: HabitRecord): string => {
  const part = PART_SECTIONS.find((s) => s.key === partOfHabit(h))!.title;
  return `${habitDaysText(h.weekdays)} · ${habitGoalText(h) || part}`;
};

/** An ended habit: "Ended 5 Dec". */
export function habitArchivedText(
  h: Pick<HabitRecord, "archived" | "endDate" | "updatedAt">,
): string {
  const end = habitEnd(h);
  return end ? `Ended ${dayMonth(end)}` : "Archived";
}

// ── Habit page: days of the year and the month, "N of M days" ──

type Marks = ReadonlyMap<string, HabitMarkRecord> | readonly HabitMarkRecord[];

/** A day of a habit:
 * off — not planned, or outside the days of the habit;
 * future — planned, still ahead;
 * done — the goal is reached, or the day of a limit ended within it;
 * part — a share of the goal;
 * used — a limit today: the share of it that is used, the day is still open;
 * none — nothing done, or a limit exceeded. */
export type HabitCell = {
  state: "off" | "future" | "done" | "part" | "used" | "none";
  share: number;
};

/** Index marks once: array for range checks (habitOnDay) and map for per-day lookups. */
function marksBoth(marks: Marks): { list: readonly HabitMarkRecord[]; map: Marks } {
  if (Array.isArray(marks)) {
    const list = marks as readonly HabitMarkRecord[];
    return { list, map: new Map(list.map((m) => [m.id, m])) };
  }
  const map = marks as ReadonlyMap<string, HabitMarkRecord>;
  return { list: [...map.values()], map };
}

function cellOf(
  h: HabitRecord,
  day: Day,
  list: readonly HabitMarkRecord[],
  map: Marks,
  todayDay: Day,
): HabitCell {
  if (!habitOnDay(h, day, list)) return { state: "off", share: 0 };
  if (day > todayDay) return { state: "future", share: 0 };
  const plan = habitPlanOn(h, day);
  const share = Math.min(1, habitValue(map, h.id, day) / (plan.goal || 1));
  if (plan.dir === "quit") {
    if (habitSlip(map, h.id, day)) return { state: "none", share: 0 };
    if (day < todayDay) return { state: "done", share: 1 };
    return share > 0 ? { state: "used", share } : { state: "none", share: 0 };
  }
  if (share >= 1) return { state: "done", share: 1 };
  return share > 0 ? { state: "part", share } : { state: "none", share: 0 };
}

export function habitCell(
  h: HabitRecord,
  day: Day,
  marks: Marks,
  todayDay: Day = today(),
): HabitCell {
  const { list, map } = marksBoth(marks);
  return cellOf(h, day, list, map, todayDay);
}

/** Build cells across many days at once (year, months): marks are indexed once. */
export function habitCellMap(
  h: HabitRecord,
  days: readonly Day[],
  marks: Marks,
  todayDay: Day = today(),
): Map<Day, HabitCell> {
  const { list, map } = marksBoth(marks);
  return new Map(days.map((d) => [d, cellOf(h, d, list, map, todayDay)]));
}

/** One dot of the week: done, part of the goal, nothing (also on a day off), or still ahead. */
export type HabitDot = "done" | "part" | "none" | "ahead";

/** Seven dots of the week that holds the day, Monday first. A limit is kept when its day is over. */
export function habitWeekDots(
  h: HabitRecord,
  day: Day,
  marks: Marks,
  todayDay: Day = today(),
): { day: Day; dot: HabitDot }[] {
  return [...habitCellMap(h, habitWeek(day), marks, todayDay)].map(([d, c]) => ({
    day: d,
    dot: d > todayDay ? "ahead" : c.state === "done" ? "done" : c.share > 0 ? "part" : "none",
  }));
}

/** First day of a habit for stats: startDate, else earliest mark, else today. */
function firstDay(h: HabitRecord, list: readonly HabitMarkRecord[], todayDay: Day): Day {
  const start = habitStart(h, list);
  if (start) return start;
  let first = todayDay;
  for (const m of list) if (m.habitId === h.id && !m.deletedAt && m.day < first) first = m.day;
  return first;
}

export type HabitPeriod = { done: number; total: number };

/** "N of M days": M is the planned days up to today, N the days whose goal is reached.
 * Today joins both only when its goal is reached. */
export function habitPeriod(
  h: HabitRecord,
  from: Day,
  to: Day,
  marks: Marks,
  todayDay: Day = today(),
): HabitPeriod {
  const { list, map } = marksBoth(marks);
  let done = 0;
  let total = 0;
  for (let d = from; d <= to; d = addDays(d, 1)) {
    const c = cellOf(h, d, list, map, todayDay);
    if (c.state === "off" || c.state === "future") continue;
    if (c.state === "done") done++;
    else if (d === todayDay) continue;
    total++;
  }
  return { done, total };
}

/** Calendar week (Monday-start) containing the given day. */
export const habitWeekPeriod = (h: HabitRecord, marks: Marks, todayDay: Day = today()) =>
  habitPeriod(h, weekStart(todayDay), addDays(weekStart(todayDay), 6), marks, todayDay);

/** Next month: "2026-12" → "2027-01". */
export const nextMonth = (month: string): string => addDays(`${month}-28`, 4).slice(0, 7);

/** All days in month "2026-12" in order. */
export function monthDays(month: string): Day[] {
  const days: Day[] = [];
  for (let d = `${month}-01`; monthOf(d) === month; d = addDays(d, 1)) days.push(d);
  return days;
}

/** Months available for paging: from start month through current month (or start month if future). */
export function habitMonths(h: HabitRecord, marks: Marks, todayDay: Day = today()): string[] {
  const { list } = marksBoth(marks);
  const start = monthOf(firstDay(h, list, todayDay));
  const now = monthOf(todayDay);
  const [from, to] = start < now ? [start, now] : [now, start];
  const months: string[] = [];
  for (let m = from; m <= to; m = nextMonth(m)) months.push(m);
  return months;
}

/** "5 of 7 days", "20 of 31 days". */
export const periodText = (p: HabitPeriod): string =>
  `${p.done} of ${p.total} ${plural(p.total, ["day", "days", "days"])}`;

/** Beside the name of a month: "8 of 18 days", "Starts today", "No planned days". Nothing while its
 * planned days are only today and later. */
export function habitMonthText(
  h: HabitRecord,
  month: string,
  marks: Marks,
  todayDay: Day = today(),
): string {
  const days = monthDays(month);
  const period = habitPeriod(h, days[0]!, days.at(-1)!, marks, todayDay);
  if (period.total) return periodText(period);
  const { list } = marksBoth(marks);
  if (!days.some((d) => habitOnDay(h, d, list))) return "No planned days";
  return habitStart(h, list) === todayDay && days.includes(todayDay) ? "Starts today" : "";
}

export type HabitListGroupMode = "part" | "spheres";

export type HabitSphereLite = {
  id: string;
  title: string;
  color: string;
  order?: number | null;
  archived?: boolean | null;
  deletedAt?: Date | string | null;
};

export type HabitListSection = {
  key: string;
  title: string;
  color?: string;
  items: { habit: HabitRecord; alsoIn: string[] }[];
};

/** Order for a new or a restored habit: after all the others. */
export const lastHabitOrder = (habits: readonly HabitRecord[]): number =>
  1 + Math.max(0, ...liveHabits(habits).map((h) => h.order || 0));

const PART_SECTIONS: readonly { key: HabitPart; title: string }[] = [
  { key: "morning", title: "Morning" },
  { key: "day", title: "Day" },
  { key: "evening", title: "Evening" },
  { key: "any", title: "Any time" },
];

const partOfHabit = (h: Pick<HabitRecord, "dayPart">): HabitPart =>
  PART_SECTIONS.find((s) => s.key === h.dayPart)?.key ?? "any";

/** Active habits by part of day, all four parts: one without habits is a place to move a habit to. */
export function groupHabitsByPart(active: readonly HabitRecord[]): HabitListSection[] {
  return PART_SECTIONS.map(({ key, title }) => ({
    key,
    title,
    items: active
      .filter((h) => partOfHabit(h) === key)
      .map((habit) => ({ habit, alsoIn: [] as string[] })),
  }));
}

export type HabitPart = "morning" | "day" | "evening" | "any";
export type HabitMove = { id: string; order: number; dayPart?: HabitPart };

/**
 * A habit moved to a place among the habits of a part of the day; `index` does not count the habit
 * itself. It stands between its neighbours without touching them (tasks of Today share the order);
 * only when there is no room between them the habits of the part are numbered anew.
 */
export function habitMove(
  active: readonly HabitRecord[],
  id: string,
  part: HabitPart,
  index: number,
): HabitMove[] {
  const moved = active.find((h) => h.id === id);
  if (!moved) return [];
  const others = active.filter((h) => h.id !== id && partOfHabit(h) === part);
  const place = partOfHabit(moved) === part ? {} : { dayPart: part };
  const was = active.filter((h) => partOfHabit(h) === part).findIndex((h) => h.id === id);
  if (was === index) return [];
  const before = others[index - 1];
  const after = others[index];
  const lo = before ? before.order || 0 : null;
  const hi = after ? after.order || 0 : null;
  if (lo === null && hi === null) return [{ id, order: moved.order || 0, ...place }];
  if (lo === null) return [{ id, order: hi! - 1, ...place }];
  if (hi === null) return [{ id, order: lo + 1, ...place }];
  if (lo < hi) return [{ id, order: (lo + hi) / 2, ...place }];
  const next = [...others.slice(0, index), moved, ...others.slice(index)];
  return next.map((h, i) => ({ id: h.id, order: lo + i + 1, ...(h.id === id ? place : {}) }));
}

/**
 * Group active habits by sphere: shared habits appear under every linked
 * sphere with `alsoIn` listing the other sphere names; unlinked habits go under "No sphere".
 */
export function groupHabitsBySphere(
  active: readonly HabitRecord[],
  spheres: readonly HabitSphereLite[],
): HabitListSection[] {
  const live = spheres
    .filter((s) => !s.deletedAt && !s.archived)
    .sort((a, b) => (a.order ?? 999) - (b.order ?? 999));
  const byId = new Map(live.map((s) => [s.id, s]));
  const buckets = new Map<string, { habit: HabitRecord; alsoIn: string[] }[]>();
  const unlinked: { habit: HabitRecord; alsoIn: string[] }[] = [];

  for (const habit of active) {
    const linked = (habit.sphereIds ?? [])
      .map((id) => byId.get(id))
      .filter((s): s is HabitSphereLite => Boolean(s));
    if (!linked.length) {
      unlinked.push({ habit, alsoIn: [] });
      continue;
    }
    for (const sp of linked) {
      const others = linked.filter((o) => o.id !== sp.id).map((o) => o.title.trim() || "Untitled");
      const list = buckets.get(sp.id) ?? [];
      list.push({ habit, alsoIn: others });
      buckets.set(sp.id, list);
    }
  }

  const sections: HabitListSection[] = [];
  for (const sp of live) {
    const items = buckets.get(sp.id);
    if (!items?.length) continue;
    sections.push({
      key: sp.id,
      title: sp.title.trim() || "Untitled",
      color: sp.color,
      items,
    });
  }
  if (unlinked.length) {
    sections.push({ key: "none", title: "No sphere", items: unlinked });
  }
  return sections;
}
