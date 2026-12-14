// Активность сферы на её экране (#5): период (неделя · месяц · год), дни с минутами и активностью,
// «N из M дней». Что считается активным днём и минутами — только из lib/balance.ts (#150), здесь
// лишь нарезка на периоды. Неделя календарная, с понедельника; месяц и год — календарные.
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
 * Чтобы снять переключатель: оставить один вид здесь и в sphere-activity.tsx.
 */
export type ActivityView = "bars" | "line" | "map";

export const ACTIVITY_VIEWS: { value: ActivityView; label: string }[] = [
  { value: "bars", label: "Столбики" },
  { value: "line", label: "Линия" },
  { value: "map", label: "Карта" },
];

/** Первый и последний день периода, в который попадает сегодня. */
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

/** Дни, которые нужно загрузить, чтобы хватило на все три периода (неделя бывает на стыке лет). */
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
  /** Вложенные минуты — высота столбика и точка линии */
  minutes: number;
  /** Активный день сферы (#150): сделано дело, отмечена привычка или ≥ 15 минут */
  active: boolean;
  /** День ещё впереди */
  future: boolean;
};

export type SphereActivity = {
  from: Day;
  to: Day;
  days: ActivityDay[];
  /** Сколько активных дней */
  active: number;
  /** Сколько дней в периоде */
  total: number;
  /** Самый большой день по минутам (0 — минут нет) — масштаб столбиков */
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

/** «3 из 7 дней», «12 из 31 дня», «40 из 365 дней» — «из» требует родительного падежа. */
export function activityText(active: number, total: number): string {
  const one = total % 10 === 1 && total % 100 !== 11;
  return `${active} из ${total} ${one ? "дня" : "дней"}`;
}
