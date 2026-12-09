// Логика привычек (11.1–11.2): типы, срок, отметки, прогресс, подписи.
// Образец — app/js/habits.js. Тепловая карта (11.3+) сюда не входит.
import { addDays, type Day, dayOf, today, weekday, weekStart } from "./dates";
import { fmtMin, fmtNum } from "./format";
import { SPHERE_COLORS } from "./spheres";

export const HABIT_KINDS = {
  yesno: "Да / нет",
  time: "По времени",
  count: "По разам",
  amount: "По количеству",
} as const;

export const HABIT_DIRS = {
  build: "Создать",
  quit: "Бросить",
} as const;

export type HabitKind = keyof typeof HABIT_KINDS;
export type HabitDir = keyof typeof HABIT_DIRS;

export const HABIT_GOALS: Record<HabitKind, number> = {
  yesno: 1,
  time: 15,
  count: 3,
  amount: 10,
};

/** Шаг тапа по умолчанию; у «по количеству» без шага — ручной ввод. */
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
};

export const habitStep = (h: Pick<HabitRecord, "kind" | "step">): number =>
  +h.step! > 0 ? +h.step! : HABIT_STEPS[h.kind] || 0;

export const addStep = (v: number, d: number): number =>
  Math.max(0, Math.round((v + d) * 1000) / 1000);

export const liveHabits = (habits: readonly HabitRecord[]): HabitRecord[] =>
  habits
    .filter((h) => !h.deletedAt)
    .slice()
    .sort(
      (a, b) =>
        (a.order || 0) - (b.order || 0) ||
        String(a.createdAt ?? "").localeCompare(String(b.createdAt ?? "")),
    );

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

/** День Урсы из ISO-метки (как habitDayOf в прототипе). */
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

export const habitEnd = (h: Pick<HabitRecord, "archived" | "endDate" | "updatedAt">): Day | "" =>
  h.archived ? h.endDate || habitDayOf(h.updatedAt) : "";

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
  if (h.dir === "quit" && !habitCounted(h)) return habitSlip(marks, h.id, day) ? "срыв" : "чисто";
  if (h.kind === "yesno") return habitDone(h, day, marks) ? "сделано" : "не сделано";
  if (h.kind === "time") return `${fmtMin(v)} из ${fmtMin(h.goal || 0)}`;
  return `${fmtNum(v)} из ${fmtNum(h.goal || 0)}${h.kind === "amount" && h.unit ? ` ${h.unit}` : ""}`;
}

export function habitWeek(day: Day): Day[] {
  const mon = weekStart(day);
  return Array.from({ length: 7 }, (_, i) => addDays(mon, i));
}

/** Прогресс дня для полоски недели: null — день не по расписанию. */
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

/** Привычки проекта (не удалённые; архивные — по желанию). */
export function projectHabits(
  habits: readonly HabitRecord[],
  projectId: string,
  opts?: { includeArchived?: boolean },
): HabitRecord[] {
  return liveHabits(habits).filter(
    (h) => h.projectId === projectId && (opts?.includeArchived || !h.archived),
  );
}
