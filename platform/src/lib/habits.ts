// Логика привычек (11.1–11.3): типы, срок, отметки, прогресс, подписи, архив.
// Образец — app/js/habits.js. Тепловая карта (11.4) сюда не входит.
import { addDays, type Day, dayOf, today, weekday, weekStart } from "./dates";
import { WEEKDAYS_SHORT, dayLabelShort, fmtMin, fmtNum, plural } from "./format";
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

/** Поля архива при сохранении — шторка («В архив») и «Вернуть» в «Все привычки» (11.3).
 * В архив — привычка видна по сегодня включительно, но не раньше дня старта;
 * уже архивная хранит свой последний день; из архива — конца нет. */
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

/** «Все привычки» (11.3): активные — по порядку; архив — сначала недавно законченные. */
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

/** Дни недели: «каждый день», «по будням», «по выходным», «пн, ср, пт». */
export function habitDaysText(days: readonly number[] | null | undefined): string {
  const list = [...new Set(days ?? [])].filter((d) => d >= 0 && d <= 6).sort((a, b) => a - b);
  if (!list.length || list.length === 7) return "каждый день";
  const key = list.join("");
  if (key === "01234") return "по будням";
  if (key === "56") return "по выходным";
  return list.map((d) => WEEKDAYS_SHORT[d]).join(", ");
}

/** Цель на день: «8 раз», «30м», «10 км»; у «бросить» — «не больше 3 раз»; у да/нет — пусто. */
export function habitGoalText(h: Pick<HabitRecord, "kind" | "dir" | "goal" | "unit">): string {
  if (h.kind === "yesno") return "";
  const g = h.goal || 0;
  const quit = h.dir === "quit";
  if (h.kind === "time") return quit ? `не больше ${fmtMin(g)}` : fmtMin(g);
  if (h.kind === "count") {
    return quit
      ? `не больше ${fmtNum(g)} ${plural(g, ["раза", "раз", "раз"])}`
      : `${fmtNum(g)} ${plural(g, ["раз", "раза", "раз"])}`;
  }
  const v = `${fmtNum(g)}${h.unit ? ` ${h.unit}` : ""}`;
  return quit ? `не больше ${v}` : v;
}

/** Подпись строки в «Все привычки»: «8 раз · по будням», «Бросить · каждый день». */
export function habitPlanText(
  h: Pick<HabitRecord, "kind" | "dir" | "goal" | "unit" | "weekdays">,
): string {
  const goal = habitGoalText(h);
  const parts = [h.dir === "quit" && !goal ? HABIT_DIRS.quit : "", goal, habitDaysText(h.weekdays)];
  const text = parts.filter(Boolean).join(" · ");
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** Подпись архивной привычки: «Закончена 5 дек.». */
export function habitArchivedText(
  h: Pick<HabitRecord, "archived" | "endDate" | "updatedAt">,
): string {
  const end = habitEnd(h);
  return end ? `Закончена ${dayLabelShort(end)}` : "В архиве";
}
