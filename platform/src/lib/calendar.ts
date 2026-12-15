// Pure month calendar logic (#110): strip months and Monday-first month grid.
// Days go through dates.ts (day rollover at 04:00 Finland time); only month arithmetic lives here.
import { type Day, addDays, isDay, monthOf, weekday } from "./dates";

/** Month string formatted as "2026-12", matching monthOf. */
export type Month = string;

/** Month offset by n months: addMonths("2026-12", 1) → "2027-01". */
export function addMonths(month: Month, n: number): Month {
  const total = Number(month.slice(0, 4)) * 12 + Number(month.slice(5, 7)) - 1 + n;
  const year = Math.floor(total / 12);
  const m = total - year * 12 + 1;
  return `${String(year).padStart(4, "0")}-${String(m).padStart(2, "0")}`;
}

/** All days of a month in order. */
export function monthDays(month: Month): Day[] {
  const out: Day[] = [];
  for (let d = `${month}-01`; monthOf(d) === month; d = addDays(d, 1)) out.push(d);
  return out;
}

export type MonthGrid = {
  /** Leading empty cells before the 1st: weeks start on Monday. */
  lead: number;
  days: Day[];
  /** Number of week rows in the grid. */
  rows: number;
};

/** Month grid: 7 columns, Monday first. */
export function monthGrid(month: Month): MonthGrid {
  const days = monthDays(month);
  const lead = weekday(days[0]!);
  return { lead, days, rows: Math.ceil((lead + days.length) / 7) };
}

/** Earliest valid day from a list; empty and invalid values are skipped. */
export function earliestDay(days: Iterable<string | null | undefined>): Day | null {
  let first: Day | null = null;
  for (const d of days) {
    if (isDay(d) && (first === null || d < first)) first = d;
  }
  return first;
}

/**
 * Strip months: from the earliest task or diary entry month through +12 months from today.
 * Both today's month and the selected day's month are always included.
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
