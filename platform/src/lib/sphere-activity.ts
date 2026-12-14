// Sphere activity on the sphere screen (#5): periods (week · month · year), days with minutes and active
// flags, "N of M days". Active-day and minute rules come strictly from lib/balance.ts (#150); this file
// only slices periods. Weeks are Monday-first calendar weeks; months and years are calendar periods.
import { balanceActiveDays, balanceMinutesByDay, type BalanceData } from "./balance";
import { addDays, type Day, diffDays, monthOf, today, weekStart } from "./dates";

export type ActivityPeriod = "week" | "month" | "year";

export const ACTIVITY_PERIODS: { value: ActivityPeriod; label: string }[] = [
  { value: "week", label: "Неделя" },
  { value: "month", label: "Месяц" },
  { value: "year", label: "Год" },
];

/**
 * The chart view is a TEMPORARY choice (#5): the owner will choose on live data and the surplus is removed.
 * To remove the toggle: keep a single view here and in sphere-activity.tsx.
 */
export type ActivityView = "bars" | "line" | "map";

export const ACTIVITY_VIEWS: { value: ActivityView; label: string }[] = [
  { value: "bars", label: "Столбики" },
  { value: "line", label: "Линия" },
  { value: "map", label: "Карта" },
];

/** First and last day of the period containing today. */
export function activityRange(
  period: ActivityPeriod,
  todayDay: Day = today(),
): { from: Day; to: Day } {
  if (period === "week") {
    const from = weekStart(todayDay);
    return { from, to: addDays(from, 6) };
  }
  if (period === "month") {
    const from = `${monthOf(todayDay)}-01`;
    const next = addDays(from, 31);
    return { from, to: addDays(`${monthOf(next)}-01`, -1) };
  }
  const year = todayDay.slice(0, 4);
  return { from: `${year}-01-01`, to: `${year}-12-31` };
}

/** Date range to load so all three periods have data (a week can span two years). */
export function activityLoadRange(todayDay: Day = today()): { from: Day; to: Day } {
  const ranges = ACTIVITY_PERIODS.map((p) => activityRange(p.value, todayDay));
  return {
    from: ranges.map((r) => r.from).sort()[0]!,
    to: ranges
      .map((r) => r.to)
      .sort()
      .at(-1)!,
  };
}

export type ActivityDay = {
  day: Day;
  /** Invested minutes — determines bar height and line point */
  minutes: number;
  /** Active sphere day (#150): completed task, marked habit, or ≥ 15 minutes */
  active: boolean;
  /** Future day */
  future: boolean;
};

export type SphereActivity = {
  from: Day;
  to: Day;
  days: ActivityDay[];
  /** Active days count */
  active: number;
  /** Total days in period */
  total: number;
  /** Peak daily minutes in period (0 if none) — bar scaling baseline */
  maxMinutes: number;
};

export function sphereActivity(
  sphereId: string,
  period: ActivityPeriod,
  data: BalanceData,
): SphereActivity {
  const nowDay = data.today ?? today();
  const { from, to } = activityRange(period, nowDay);
  const active = new Set(balanceActiveDays(sphereId, from, to, data));
  const minutes = balanceMinutesByDay(sphereId, from, to, data);
  const total = diffDays(from, to) + 1;
  const days = Array.from({ length: total }, (_, i) => {
    const day = addDays(from, i);
    return { day, minutes: minutes.get(day) ?? 0, active: active.has(day), future: day > nowDay };
  });
  return {
    from,
    to,
    days,
    active: active.size,
    total,
    maxMinutes: Math.max(0, ...days.map((d) => d.minutes)),
  };
}

/** "3 из 7 дней", "12 из 31 дня", "40 из 365 дней" — genitive plural required by "из". */
export function activityText(active: number, total: number): string {
  const one = total % 10 === 1 && total % 100 !== 11;
  return `${active} из ${total} ${one ? "дня" : "дней"}`;
}
