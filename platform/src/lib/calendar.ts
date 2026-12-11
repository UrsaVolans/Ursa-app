// Календарь месяца (#110) без экрана: месяцы ленты и сетка месяца с понедельника.
// Дни — только через dates.ts (день с 4:00 по Финляндии), здесь лишь счёт месяцев.
import { type Day, addDays, isDay, monthOf, weekday } from "./dates";

/** Месяц — строка «2026-12», как monthOf. */
export type Month = string;

/** Месяц через n месяцев: addMonths("2026-12", 1) → «2027-01». */
export function addMonths(month: Month, n: number): Month {
  const total = Number(month.slice(0, 4)) * 12 + Number(month.slice(5, 7)) - 1 + n;
  const year = Math.floor(total / 12);
  const m = total - year * 12 + 1;
  return `${String(year).padStart(4, "0")}-${String(m).padStart(2, "0")}`;
}

/** Все дни месяца по порядку. */
export function monthDays(month: Month): Day[] {
  const out: Day[] = [];
  for (let d = `${month}-01`; monthOf(d) === month; d = addDays(d, 1)) out.push(d);
  return out;
}

export type MonthGrid = {
  /** Пустые клетки перед 1-м числом: неделя начинается с понедельника */
  lead: number;
  days: Day[];
  /** Сколько строк-недель в сетке */
  rows: number;
};

/** Сетка месяца: 7 столбцов, понедельник первым. */
export function monthGrid(month: Month): MonthGrid {
  const days = monthDays(month);
  const lead = weekday(days[0]!);
  return { lead, days, rows: Math.ceil((lead + days.length) / 7) };
}

/** Самый ранний день из списка; пустые и кривые значения пропускаются. */
export function earliestDay(days: Iterable<string | null | undefined>): Day | null {
  let first: Day | null = null;
  for (const d of days) {
    if (isDay(d) && (first === null || d < first)) first = d;
  }
  return first;
}

/**
 * Месяцы ленты: от месяца самого раннего дела или записи дневника до +12 месяцев от сегодня.
 * Месяц сегодня и месяц выбранного дня — всегда в ленте.
 */
export function calendarMonths({
  earliest,
  today,
  selected,
}: {
  earliest: Day | null;
  today: Day;
  selected: Day;
}): Month[] {
  const now = monthOf(today);
  const sel = monthOf(selected);
  let from = sel < now ? sel : now;
  if (earliest && monthOf(earliest) < from) from = monthOf(earliest);
  let to = addMonths(now, 12);
  if (sel > to) to = sel;
  const out: Month[] = [];
  for (let m = from; m <= to; m = addMonths(m, 1)) out.push(m);
  return out;
}
