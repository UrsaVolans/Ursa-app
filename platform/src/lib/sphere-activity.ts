// Activity of a sphere on its screen: the week, month or year around a day, which days were alive,
// "N of M days", the limits of the arrows and the habits kept. What makes a day active comes from
// lib/balance.ts (#150); this file only slices periods.
import { balanceActiveDays, type BalanceData, taskDoneDays } from "./balance";
import { addDays, type Day, diffDays, monthOf, today, weekStart } from "./dates";
import { MONTHS, plural } from "./format";
import { habitPeriod, habitStart, liveHabits, type HabitRecord } from "./habits";

export type ActivityPeriod = "week" | "month" | "year";

export const ACTIVITY_PERIODS: { value: ActivityPeriod; label: string }[] = [
  { value: "week", label: "Week" },
  { value: "month", label: "Month" },
  { value: "year", label: "Year" },
];

export type DayRange = { from: Day; to: Day };

/** First and last day of the period that holds the day. Weeks start on Monday. */
export function activityRange(period: ActivityPeriod, day: Day = today()): DayRange {
  if (period === "week") {
    const from = weekStart(day);
    return { from, to: addDays(from, 6) };
  }
  if (period === "month") {
    const from = `${monthOf(day)}-01`;
    return { from, to: addDays(`${monthOf(addDays(from, 31))}-01`, -1) };
  }
  const year = day.slice(0, 4);
  return { from: `${year}-01-01`, to: `${year}-12-31` };
}

/** The period before (-1) or after (1) the one that holds the day. */
export function shiftActivity(period: ActivityPeriod, day: Day, delta: -1 | 1): DayRange {
  const { from, to } = activityRange(period, day);
  return activityRange(period, delta < 0 ? addDays(from, -1) : addDays(to, 1));
}

const monthName = (day: Day): string => MONTHS[Number(day.slice(5, 7)) - 1] ?? "";

/** "14–20 December", "December 2026", "2026". A week of another year carries it. */
export function activityLabel(
  period: ActivityPeriod,
  { from, to }: DayRange,
  todayDay: Day = today(),
): string {
  if (period === "year") return from.slice(0, 4);
  if (period === "month") return `${monthName(from)} ${from.slice(0, 4)}`;
  const [a, b] = [Number(from.slice(8)), Number(to.slice(8))];
  const [y1, y2] = [from.slice(0, 4), to.slice(0, 4)];
  if (y1 !== y2) return `${a} ${monthName(from)} ${y1} – ${b} ${monthName(to)} ${y2}`;
  const year = y1 === todayDay.slice(0, 4) ? "" : ` ${y1}`;
  return monthOf(from) === monthOf(to)
    ? `${a}–${b} ${monthName(to)}${year}`
    : `${a} ${monthName(from)} – ${b} ${monthName(to)}${year}`;
}

export type ActivityDay = { day: Day; active: boolean; future: boolean };

export type SphereActivity = DayRange & {
  days: ActivityDay[];
  /** Active days of the period. */
  active: number;
  /** Days that have passed; today joins only when it is active. */
  passed: number;
};

export function sphereActivity(sphereId: string, range: DayRange, data: BalanceData) {
  const nowDay = data.today ?? today();
  const { from, to } = range;
  const active = new Set(balanceActiveDays(sphereId, from, to, data).filter((d) => d <= nowDay));
  const days: ActivityDay[] = Array.from({ length: diffDays(from, to) + 1 }, (_, i) => {
    const day = addDays(from, i);
    return { day, active: active.has(day), future: day > nowDay };
  });
  const passed = days.filter((d) => d.day < nowDay || (d.day === nowDay && d.active)).length;
  return { from, to, days, active: active.size, passed } satisfies SphereActivity;
}

/** "of 6 days", "of 1 day". */
export const passedText = (passed: number): string =>
  `of ${passed} ${plural(passed, ["day", "days", "days"])}`;

/**
 * The first active day of a sphere, for the arrow back. Tasks and habits are read from their records;
 * days that count only by logged minutes come from the server (`firstTimed`).
 */
export function firstActiveDay(
  sphereId: string,
  data: BalanceData,
  firstTimed: Day | null,
): Day | null {
  const nowDay = data.today ?? today();
  const starts: Day[] = [];
  for (const t of data.tasks) {
    if (t.sphereIds.includes(sphereId)) starts.push(...taskDoneDays(t));
  }
  for (const h of data.habits) {
    if (!(h.sphereIds ?? []).includes(sphereId)) continue;
    const own = data.habitMarks.filter((m) => m.habitId === h.id && !m.deletedAt);
    const start = habitStart(h, own);
    if (start) starts.push(start);
    starts.push(...own.map((m) => m.day));
  }
  const earliest = starts.sort()[0];
  const counted =
    earliest && earliest <= nowDay
      ? balanceActiveDays(sphereId, earliest, nowDay, { ...data, timeEntries: [] })[0]
      : undefined;
  return [counted, firstTimed ?? undefined].filter((d): d is Day => !!d).sort()[0] ?? null;
}

/**
 * On how many days of the period each habit of the sphere was kept. Archived habits stay only in
 * the periods where they were kept.
 */
export function habitCheckIns<T extends HabitRecord>(
  sphereId: string,
  { from, to }: DayRange,
  habits: readonly T[],
  marks: BalanceData["habitMarks"],
  todayDay: Day = today(),
): { habit: T; days: number }[] {
  const last = to < todayDay ? to : todayDay;
  return (liveHabits(habits) as T[])
    .filter((h) => (h.sphereIds ?? []).includes(sphereId))
    .map((habit) => ({ habit, days: habitPeriod(habit, from, last, marks, todayDay).done }))
    .filter((r) => !r.habit.archived || r.days > 0);
}
