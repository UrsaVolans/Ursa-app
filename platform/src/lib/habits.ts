// Логика привычек (11.1–11.4): типы, срок, отметки, прогресс, подписи, архив,
// страница привычки (клетки тепловой карты, серия, «N из M дней»). Образец — app/js/habits.js.
import { addDays, type Day, dayOf, monthOf, timeOf, today, weekday, weekStart } from "./dates";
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

/**
 * День старта, который шторка пишет при сохранении (#305). У привычки без него (из прототипа,
 * из файла) — тот же старт, что видят экраны (habitStart), а не «сегодня»: иначе она пропадёт
 * из прошлых дней. Новая привычка — день, на который её создают.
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

// ── Страница привычки (11.4): клетки тепловой карты, серия, «N из M дней» ──

type Marks = ReadonlyMap<string, HabitMarkRecord> | readonly HabitMarkRecord[];

/** Клетка тепловой карты.
 * off — день не по расписанию или вне срока привычки (нейтральная клетка);
 * future — по расписанию, но ещё не наступил;
 * slip — срыв у «бросить» (пустая клетка с отметкой);
 * fill — доля дневной цели 0…1. У «бросить» прошедший день без срыва — 1,
 * сегодня без срыва — 0: день ещё не прожит (как полоска недели на карточке). */
export type HabitCell = { state: "off" | "future" | "slip" | "fill"; share: number };

/** Отметки один раз: список — для срока (habitOnDay), словарь — для поиска по дню. */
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

/** Клетки сразу для многих дней (год, месяцы): отметки разбираются один раз. */
export function habitCellMap(
  h: HabitRecord,
  days: readonly Day[],
  marks: Marks,
  todayDay: Day = today(),
): Map<Day, HabitCell> {
  const { list, map } = marksBoth(marks);
  return new Map(days.map((d) => [d, cellOf(h, d, list, map, todayDay)]));
}

/** День засчитан: цель дня набрана (у «бросить» — прожит без срыва). */
export const habitCellDone = (c: HabitCell): boolean => c.state === "fill" && c.share >= 1;

/** Насколько залить клетку цветом привычки, %: пусто — 0, цель — 100,
 * часть цели — от 25 до 75, чтобы даже маленький шаг был виден. */
export function heatPercent(c: HabitCell): number {
  if (c.state !== "fill" || c.share <= 0) return 0;
  if (c.share >= 1) return 100;
  return Math.round(25 + c.share * 50);
}

/** Первый день привычки для подсчётов: старт, иначе самая ранняя отметка, иначе сегодня. */
function firstDay(h: HabitRecord, list: readonly HabitMarkRecord[], todayDay: Day): Day {
  const start = habitStart(h, list);
  if (start) return start;
  let first = todayDay;
  for (const m of list) if (m.habitId === h.id && !m.deletedAt && m.day < first) first = m.day;
  return first;
}

export type HabitStreak = { current: number; best: number };

/** Серия: дни подряд, когда цель набрана (у «бросить» — без срыва).
 * Дни не по расписанию серию не рвут и не считаются. Сегодня, пока цель не набрана,
 * тоже не рвёт серию — рвёт только срыв. */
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

/** «N из M дней» за период: M — дни по расписанию в сроке привычки (и будущие тоже),
 * N — засчитанные из них. */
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

/** Календарная неделя (с понедельника) дня. */
export const habitWeekPeriod = (h: HabitRecord, marks: Marks, todayDay: Day = today()) =>
  habitPeriod(h, weekStart(todayDay), addDays(weekStart(todayDay), 6), marks, todayDay);

/** Календарный месяц дня. */
export function habitMonthPeriod(h: HabitRecord, marks: Marks, todayDay: Day = today()) {
  const days = monthDays(monthOf(todayDay));
  return habitPeriod(h, days[0]!, days.at(-1)!, marks, todayDay);
}

/** Следующий месяц: «2026-12» → «2027-01». */
export const nextMonth = (month: string): string => addDays(`${month}-28`, 4).slice(0, 7);

/** Все дни месяца «2026-12» по порядку. */
export function monthDays(month: string): Day[] {
  const days: Day[] = [];
  for (let d = `${month}-01`; monthOf(d) === month; d = addDays(d, 1)) days.push(d);
  return days;
}

/** Месяцы для листания: от месяца старта привычки до текущего (если старт впереди — до него). */
export function habitMonths(h: HabitRecord, marks: Marks, todayDay: Day = today()): string[] {
  const { list } = marksBoth(marks);
  const start = monthOf(firstDay(h, list, todayDay));
  const now = monthOf(todayDay);
  const [from, to] = start < now ? [start, now] : [now, start];
  const months: string[] = [];
  for (let m = from; m <= to; m = nextMonth(m)) months.push(m);
  return months;
}

/** Год как у GitHub: понедельники недель-столбцов, последняя — неделя сегодняшнего дня. */
export function heatYearWeeks(todayDay: Day = today(), weeks = 53): Day[] {
  const last = weekStart(todayDay);
  return Array.from({ length: weeks }, (_, i) => addDays(last, (i - weeks + 1) * 7));
}

const DAYS_FORMS = ["день", "дня", "дней"] as const;

/** «12 дней подряд · рекорд 31»; у «бросить» — «12 дней без срыва · рекорд 31». */
export function streakText(s: HabitStreak, dir: HabitDir): string {
  const what = dir === "quit" ? "без срыва" : "подряд";
  return `${s.current} ${plural(s.current, DAYS_FORMS)} ${what} · рекорд ${s.best}`;
}

/** «5 из 7 дней», «20 из 31 дня». */
export const periodText = (p: HabitPeriod): string =>
  `${p.done} из ${p.total} ${plural(p.total, ["дня", "дней", "дней"])}`;
