// Habit logic (11.1–11.4): types, range, marks, progress, labels, archive, and
// habit page (heat-map cells, streak, "N of M days"). Based on prototype
import { addDays, type Day, dayOf, monthOf, timeOf, today, weekday, weekStart } from "./dates";
import { WEEKDAYS_SHORT, dayLabelShort, fmtMin, fmtNum, plural } from "./format";
import { SPHERE_COLORS } from "./spheres";

export const HABIT_KINDS = {
  yesno: "Yes / no",
  time: "Time",
  count: "Count",
  amount: "Quantity",
} as const;

export const HABIT_DIRS = {
  build: "Build",
  quit: "Quit",
} as const;

export type HabitKind = keyof typeof HABIT_KINDS;
export type HabitDir = keyof typeof HABIT_DIRS;

export const HABIT_GOALS: Record<HabitKind, number> = {
  yesno: 1,
  time: 15,
  count: 3,
  amount: 10,
};

/** Default tap step; count habits without a step prompt manual input. */
export const HABIT_STEPS: Partial<Record<HabitKind, number>> = {
  time: 15,
  count: 1,
};

export type HabitRecord = {
  id: string;
  title: string;
  kind: HabitKind;
  dir: HabitDir;
  goal: number;
  unit?: string | null;
  step?: number | null;
  weekdays?: number[] | null;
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

export const habitStep = (h: Pick<HabitRecord, "kind" | "step">): number =>
  +h.step! > 0 ? +h.step! : HABIT_STEPS[h.kind] || 0;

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

export const habitWeekday = weekday;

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

export function habitOnDay(
  h: HabitRecord,
  day: Day,
  marks: readonly HabitMarkRecord[] = [],
): boolean {
  const start = habitStart(h, marks);
  const end = habitEnd(h);
  if (start && day < start) return false;
  if (h.archived && (!end || day > end)) return false;
  const days = h.weekdays;
  return !days || !days.length || days.includes(habitWeekday(day));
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

export function habitDone(
  h: Pick<HabitRecord, "id" | "dir" | "goal" | "kind">,
  day: Day,
  marks: ReadonlyMap<string, HabitMarkRecord> | readonly HabitMarkRecord[],
): boolean {
  if (h.dir === "quit") return !habitSlip(marks, h.id, day);
  return habitValue(marks, h.id, day) >= (h.goal || 1);
}

export function habitCount(
  h: Pick<HabitRecord, "id" | "kind" | "dir" | "goal" | "unit">,
  day: Day,
  marks: ReadonlyMap<string, HabitMarkRecord> | readonly HabitMarkRecord[],
): string {
  const v = habitValue(marks, h.id, day);
  if (h.dir === "quit" && !habitCounted(h)) return habitSlip(marks, h.id, day) ? "slip" : "clear";
  if (h.kind === "yesno") return habitDone(h, day, marks) ? "done" : "not done";
  if (h.kind === "time") return `${fmtMin(v)} of ${fmtMin(h.goal || 0)}`;
  return `${fmtNum(v)} of ${fmtNum(h.goal || 0)}${h.kind === "amount" && h.unit ? ` ${h.unit}` : ""}`;
}

export function habitWeek(day: Day): Day[] {
  const mon = weekStart(day);
  return Array.from({ length: 7 }, (_, i) => addDays(mon, i));
}

/** Day progress for the week strip: null when day is unscheduled. */
export function habitDayPercent(
  h: HabitRecord,
  d: Day,
  marks: ReadonlyMap<string, HabitMarkRecord> | readonly HabitMarkRecord[],
  todayDay: Day = today(),
): number | null {
  if (!habitOnDay(h, d, Array.isArray(marks) ? marks : [...marks.values()])) return null;
  if (h.dir === "quit") {
    if (habitSlip(marks, h.id, d)) return 100;
    return d < todayDay ? 100 : 0;
  }
  if (d > todayDay) return 0;
  return Math.min(100, Math.round((habitValue(marks, h.id, d) / (h.goal || 1)) * 100));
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

/** "Все привычки" (All habits, 11.3): active in order; archived sorted most recently ended first. */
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

/** Quiet live rhythm summary for the Habit sheet weekdays header ("Every day", "Weekdays", "Weekends", "3 d/wk"). */
export function habitWeekdaysSummary(days: readonly number[] | ReadonlySet<number>): string {
  const list = [...new Set(days)].filter((d) => d >= 0 && d <= 6).sort((a, b) => a - b);
  if (!list.length) return "None";
  if (list.length === 7) return "Every day";
  const key = list.join("");
  if (key === "01234") return "Weekdays";
  if (key === "56") return "Weekends";
  return `${list.length} d/wk`;
}

/** Weekdays summary: "every day", "weekdays", "weekends", "Mon, Wed, Fri". */
export function habitDaysText(days: readonly number[] | null | undefined): string {
  const list = [...new Set(days ?? [])].filter((d) => d >= 0 && d <= 6).sort((a, b) => a - b);
  if (!list.length || list.length === 7) return "every day";
  const key = list.join("");
  if (key === "01234") return "weekdays";
  if (key === "56") return "weekends";
  return list.map((d) => WEEKDAYS_SHORT[d]).join(", ");
}

/** Daily goal summary: "8 раз", "30м", "10 км"; quit "не больше 3 раз"; empty for yes/no. */
export function habitGoalText(h: Pick<HabitRecord, "kind" | "dir" | "goal" | "unit">): string {
  if (h.kind === "yesno") return "";
  const g = h.goal || 0;
  const quit = h.dir === "quit";
  if (h.kind === "time") return quit ? `at most ${fmtMin(g)}` : fmtMin(g);
  if (h.kind === "count") {
    return quit
      ? `at most ${fmtNum(g)} ${plural(g, ["time", "times", "times"])}`
      : `${fmtNum(g)} ${plural(g, ["time", "times", "times"])}`;
  }
  const v = `${fmtNum(g)}${h.unit ? ` ${h.unit}` : ""}`;
  return quit ? `at most ${v}` : v;
}

/** Row subtitle in All habits: "8 раз · по будням", "Бросить · каждый день". */
export function habitPlanText(
  h: Pick<HabitRecord, "kind" | "dir" | "goal" | "unit" | "weekdays">,
): string {
  const goal = habitGoalText(h);
  const parts = [h.dir === "quit" && !goal ? HABIT_DIRS.quit : "", goal, habitDaysText(h.weekdays)];
  const text = parts.filter(Boolean).join(" · ");
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** Subtitle for an archived habit: "Закончена 5 дек.". */
export function habitArchivedText(
  h: Pick<HabitRecord, "archived" | "endDate" | "updatedAt">,
): string {
  const end = habitEnd(h);
  return end ? `Ended ${dayLabelShort(end)}` : "Archived";
}

// ── Habit page (11.4): heat-map cells, streak, "N of M days" ──

type Marks = ReadonlyMap<string, HabitMarkRecord> | readonly HabitMarkRecord[];

/** Heat-map cell state:
 * off — unscheduled or outside habit date range (neutral cell);
 * future — scheduled day that has not arrived yet;
 * slip — quit habit slip (hollow cell with mark);
 * fill — daily goal fraction 0…1. For quit habits, past day without slip is 1,
 * while today without slip is 0 because the day is still in progress (matches card week bar). */
export type HabitCell = { state: "off" | "future" | "slip" | "fill"; share: number };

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
  if (h.dir === "quit") {
    if (habitSlip(map, h.id, day)) return { state: "slip", share: 0 };
    return { state: "fill", share: day < todayDay ? 1 : 0 };
  }
  return { state: "fill", share: Math.min(1, habitValue(map, h.id, day) / (h.goal || 1)) };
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

/** Whether a day counts as achieved: goal reached (or clean day for quit habits). */
export const habitCellDone = (c: HabitCell): boolean => c.state === "fill" && c.share >= 1;

/** Cell color fill percentage: empty = 0, goal reached = 100,
 * partial progress scales between 25 and 75 so small progress remains visible. */
export function heatPercent(c: HabitCell): number {
  if (c.state !== "fill" || c.share <= 0) return 0;
  if (c.share >= 1) return 100;
  return Math.round(25 + c.share * 50);
}

/** First day of a habit for stats: startDate, else earliest mark, else today. */
function firstDay(h: HabitRecord, list: readonly HabitMarkRecord[], todayDay: Day): Day {
  const start = habitStart(h, list);
  if (start) return start;
  let first = todayDay;
  for (const m of list) if (m.habitId === h.id && !m.deletedAt && m.day < first) first = m.day;
  return first;
}

export type HabitStreak = { current: number; best: number };

/** Streak: consecutive achieved days (or clean days for quit habits).
 * Unscheduled days neither count nor break streaks. Incomplete today leaves the streak intact —
 * only a break or slip ends it. */
export function habitStreak(h: HabitRecord, marks: Marks, todayDay: Day = today()): HabitStreak {
  const { list, map } = marksBoth(marks);
  const start = firstDay(h, list, todayDay);
  let run = 0;
  let best = 0;
  for (let d = start; d <= todayDay; d = addDays(d, 1)) {
    const c = cellOf(h, d, list, map, todayDay);
    if (c.state === "off") continue;
    if (habitCellDone(c)) {
      run++;
      if (run > best) best = run;
    } else if (!(d === todayDay && c.state !== "slip")) {
      run = 0;
    }
  }
  return { current: run, best };
}

export type HabitPeriod = { done: number; total: number };

/** "N of M days" for a range: M = scheduled days within habit bounds (including future days),
 * N = achieved days among them. */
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
    if (c.state === "off") continue;
    total++;
    if (habitCellDone(c)) done++;
  }
  return { done, total };
}

/** Calendar week (Monday-start) containing the given day. */
export const habitWeekPeriod = (h: HabitRecord, marks: Marks, todayDay: Day = today()) =>
  habitPeriod(h, weekStart(todayDay), addDays(weekStart(todayDay), 6), marks, todayDay);

/** Calendar month of the given day. */
export function habitMonthPeriod(h: HabitRecord, marks: Marks, todayDay: Day = today()) {
  const days = monthDays(monthOf(todayDay));
  return habitPeriod(h, days[0]!, days.at(-1)!, marks, todayDay);
}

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

/** GitHub-style year grid: Monday dates of week columns ending on current week. */
export function heatYearWeeks(todayDay: Day = today(), weeks = 53): Day[] {
  const last = weekStart(todayDay);
  return Array.from({ length: weeks }, (_, i) => addDays(last, (i - weeks + 1) * 7));
}

const DAYS_FORMS = ["day", "days", "days"] as const;

/** "12 days in a row · best 31"; quit: "12 days without a slip · best 31". */
export function streakText(s: HabitStreak, dir: HabitDir): string {
  const what = dir === "quit" ? "without a slip" : "in a row";
  return `${s.current} ${plural(s.current, DAYS_FORMS)} ${what} · best ${s.best}`;
}

/** "5 of 7 days", "20 of 31 days". */
export const periodText = (p: HabitPeriod): string =>
  `${p.done} of ${p.total} ${plural(p.total, ["day", "days", "days"])}`;

/** Seven Monday-first days of the week containing the given day (#463). */
export function habitWeekDays(day: Day = today()): Day[] {
  const mon = weekStart(day);
  return Array.from({ length: 7 }, (_, i) => addDays(mon, i));
}

/** Whether a #RRGGBB habit color is bright enough that dark ink gives better contrast on a filled orb (#463). */
export function habitOrbLight(hex: string): boolean {
  const clean = hex.trim().replace(/^#/, "");
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return false;
  const ch = (i: number) => {
    const s = parseInt(clean.slice(i, i + 2), 16) / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  const lum = 0.2126 * ch(0) + 0.7152 * ch(2) + 0.0722 * ch(4);
  return lum >= 0.42;
}

/** Compact weekly summary line under the Week circular orbs (#463):
 * e.g. "3 of 7 days · avg 5 / 8" for quantified build habits, or "3 of 7 days this week". */
export function habitWeekSummary(h: HabitRecord, marks: Marks, todayDay: Day = today()): string {
  const days = habitWeekDays(todayDay);
  const period = habitPeriod(h, days[0]!, days[6]!, marks, todayDay);
  const base = periodText(period);
  if (h.kind === "yesno" || h.dir === "quit") {
    return h.dir === "quit" ? `${base} clean` : `${base} this week`;
  }
  const { list, map } = marksBoth(marks);
  let sum = 0;
  let logged = 0;
  for (const d of days) {
    if (d > todayDay || !habitOnDay(h, d, list)) continue;
    const v = habitValue(map, h.id, d);
    if (v > 0) {
      sum += v;
      logged++;
    }
  }
  if (!logged) return `${base} this week`;
  const avg = sum / logged;
  const avgText =
    h.kind === "time"
      ? fmtMin(Math.round(avg))
      : `${fmtNum(Math.round(avg * 10) / 10)}${h.unit ? ` ${h.unit}` : ""}`;
  return `${base} · avg ${avgText}`;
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

const PART_SECTIONS: readonly { key: string; title: string }[] = [
  { key: "morning", title: "Morning" },
  { key: "day", title: "Day" },
  { key: "evening", title: "Evening" },
  { key: "any", title: "Anytime" },
];

/** Group active habits by part of day (studies 133, 136). */
export function groupHabitsByPart(active: readonly HabitRecord[]): HabitListSection[] {
  const buckets = new Map<string, HabitRecord[]>();
  for (const h of active) {
    const part =
      h.dayPart === "morning" || h.dayPart === "day" || h.dayPart === "evening" ? h.dayPart : "any";
    const list = buckets.get(part) ?? [];
    list.push(h);
    buckets.set(part, list);
  }
  const sections: HabitListSection[] = [];
  for (const s of PART_SECTIONS) {
    const items = buckets.get(s.key);
    if (!items?.length) continue;
    sections.push({
      key: s.key,
      title: s.title,
      items: items.map((habit) => ({ habit, alsoIn: [] })),
    });
  }
  return sections;
}

/**
 * Group active habits by sphere (studies 133, 135 A): shared habits appear under every linked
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
