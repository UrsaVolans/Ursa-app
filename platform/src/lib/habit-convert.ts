// Habits written before "Yes / no, Count, Time" with "At least" and "At most" (#657). Used when an
// older file is uploaded; the database was converted once by the migration with the same rules
// (drizzle/0015_convert_habits.sql).
//
// - A yes/no habit for giving something up becomes a usual yes/no habit: every planned day that
//   ended without a slip gets a mark, a slip becomes a day that is not done. Today stays open.
// - A limit of a count or a time keeps its rule; "Quantity" becomes "Count" with the same numbers.
// - Whether a habit counts toward the balance of its spheres stays as it was.
import { addDays, type Day, dayOf, isDay, weekday } from "./dates";

type Old = {
  id: string;
  createdAt?: string | null;
  updatedAt?: string | null;
  deletedAt?: string | null;
  [key: string]: unknown;
};

const dayAt = (v: unknown): Day | "" => {
  if (typeof v !== "string") return "";
  try {
    return dayOf(v);
  } catch {
    return "";
  }
};

/** `at` is the moment of the file: days before its day are over. */
export function convertHabits<H extends Old, M extends Old>(
  habits: readonly H[],
  marks: readonly M[],
  at: string,
): { habits: H[]; habitMarks: M[] } {
  const now = dayAt(at) || dayOf(Date.now());
  const converted = new Map<string, M>();
  const known = new Set(marks.map((m) => m.id));
  const added: M[] = [];

  const byHabit = new Map<unknown, M[]>();
  for (const m of marks) {
    const list = byHabit.get(m.habitId);
    if (list) list.push(m);
    else byHabit.set(m.habitId, [m]);
  }

  const outHabits = habits.map((h): H => {
    const quit = h.dir === "quit";
    if (!quit && h.kind !== "amount") return h;
    const next: Old = { ...h };
    if (h.kind === "amount") next.kind = "count";
    if (quit && typeof h.inBalance !== "boolean") next.inBalance = false;
    if (!quit || h.kind !== "yesno") return next as H;

    next.dir = "build";
    next.goal = 1;
    const own = byHabit.get(h.id) ?? [];
    const byDay = new Map(own.map((m) => [m.day, m]));
    for (const m of own) {
      if (m.slip || (isDay(m.day) && m.day >= now)) {
        converted.set(m.id, { ...m, value: 0, slip: false });
      }
    }
    if (h.deletedAt) return next as H;

    let first = isDay(h.startDate) ? h.startDate : dayAt(h.createdAt);
    if (first && !isDay(h.startDate)) {
      for (const m of own) if (!m.deletedAt && isDay(m.day) && m.day < first) first = m.day;
    }
    let last = addDays(now, -1);
    if (h.archived) {
      const end = isDay(h.endDate) ? h.endDate : dayAt(h.updatedAt);
      if (end && end < last) last = end;
    }
    const days = Array.isArray(h.weekdays) && h.weekdays.length ? h.weekdays : null;
    for (let d = first; d && d <= last; d = addDays(d, 1)) {
      if (days && !days.includes(weekday(d))) continue;
      const mark = byDay.get(d);
      if (mark && !mark.deletedAt && mark.slip) continue;
      if (mark) converted.set(mark.id, { ...mark, value: 1, slip: false, deletedAt: null });
      else {
        const id = `${h.id}_${d}`;
        if (known.has(id)) continue;
        added.push({
          id,
          habitId: h.id,
          day: d,
          value: 1,
          slip: false,
          createdAt: at,
          updatedAt: at,
          deletedAt: null,
        } as unknown as M);
      }
    }
    return next as H;
  });

  return {
    habits: outHabits,
    habitMarks: [...marks.map((m) => converted.get(m.id) ?? m), ...added],
  };
}
