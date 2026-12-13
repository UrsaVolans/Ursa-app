// Расчёты баланса сфер (#150): общие для карточки сферы, долей, ритма, колеса и экрана сферы (#5).
// Концепция — docs/design-spec.md, «Баланс сфер (06.12)». Только чистые функции: записи берёт
// экран через слой данных (useCollection) и передаёт сюда; дела — уже со своими sphereIds.
//
// Что засчитывается (общее правило):
// - сферы — у самого дела (task_spheres), не у проекта; дело из проекта считается один раз;
// - привычка — только с inBalance !== false (#151); «бросить» — только с явным inBalance: true;
// - привычка с числом — одна штука в день, если значение > 0; «по времени» — ещё и минуты;
// - дела и привычки без сферы — строка `none` в долях;
// - архивная сфера в прошлых периодах — своей строкой, в текущем её нет.
import { addDays, type Day, dayOf, diffDays, today, weekStart } from "./dates";
import {
  habitOnDay,
  habitSlip,
  habitValue,
  type HabitMarkRecord,
  type HabitRecord,
} from "./habits";
import type { TimeEntry } from "./today-board";

/** Активный день: столько минут на дела сферы — уже активность, даже без сделанного дела. */
export const ACTIVE_MINUTES = 15;

export const NO_SPHERE = "none";

export type BalanceTask = {
  id: string;
  status: string;
  date: Day | null;
  doneAt?: Date | string | null;
  deletedAt?: Date | string | null;
  sphereIds: readonly string[];
  /** Повтор (#84): есть правило — сделанные разы считаются по repeatDone, а не по статусу. */
  repeat?: unknown;
  repeatDone?: readonly Day[] | null;
};

/** Привычка; inBalance — переключатель «Учитывать в балансе» (#151), пусто — по направлению. */
export type BalanceHabit = HabitRecord & { inBalance?: boolean | null };

export type BalanceSphere = {
  id: string;
  order?: number | null;
  archived?: boolean | null;
  deletedAt?: Date | string | null;
};

export type BalanceData = {
  tasks: readonly BalanceTask[];
  timeEntries: readonly TimeEntry[];
  habits: readonly BalanceHabit[];
  habitMarks: readonly HabitMarkRecord[];
  spheres: readonly BalanceSphere[];
  /** «Сегодня» по правилам Урсы; без него — сейчас. Тестам — своё. */
  today?: Day;
};

export type BalanceShare = {
  /** id сферы или `none` — дела и привычки без сферы. */
  id: string;
  /** Минуты (дело в двух сферах — пополам, поэтому бывают дробные). */
  time: number;
  /** Штуки: сделанные дела и дни отмеченных привычек (тоже бывают дробные). */
  count: number;
  /** Доля в процентах, целая; у всех строк вместе — ровно 100. */
  share: number;
  /** Сфера в архиве — показать серым (только в прошлых периодах). */
  archived?: true;
};

// ---------- Что и когда засчитывается ----------

/** День, на который засчитано сделанное дело: день дела, а у дела без даты — день отметки. */
export function taskDoneDay(t: BalanceTask): Day | null {
  if (t.deletedAt || t.status !== "done") return null;
  if (t.date) return t.date;
  return t.doneAt ? dayOf(t.doneAt) : null;
}

/**
 * Все дни, на которые засчитано дело (#337): у дела с повтором — каждый сделанный раз своим днём
 * (статус серии не важен), у обычного — один день, как в taskDoneDay.
 */
export function taskDoneDays(t: BalanceTask): Day[] {
  if (t.deletedAt) return [];
  if (t.repeat && t.date) return [...new Set(t.repeatDone ?? [])];
  const d = taskDoneDay(t);
  return d ? [d] : [];
}

/** Учитывается ли привычка в балансе (#151): «бросить» — только если включили явно. */
export function habitInBalance(h: BalanceHabit): boolean {
  if (h.deletedAt) return false;
  return h.dir === "quit" ? h.inBalance === true : h.inBalance !== false;
}

type HabitDay = { minutes: number };

/**
 * Что привычка дала за день: null — ничего. «Создать» — если отмечено больше нуля
 * («по времени» — ещё и минуты). «Бросить» (только с inBalance: true) — прошедший день
 * по расписанию без срыва; минут у «бросить» нет: это время на то, от чего отказываются.
 */
function habitDay(
  h: BalanceHabit,
  day: Day,
  marks: readonly HabitMarkRecord[],
  nowDay: Day,
): HabitDay | null {
  if (!habitOnDay(h, day, marks)) return null;
  if (h.dir === "quit")
    return day <= nowDay && !habitSlip(marks, h.id, day) ? { minutes: 0 } : null;
  const value = habitValue(marks, h.id, day);
  if (value <= 0) return null;
  return { minutes: h.kind === "time" ? value : 0 };
}

const daysBetween = (from: Day, to: Day): Day[] =>
  from > to ? [] : Array.from({ length: diffDays(from, to) + 1 }, (_, i) => addDays(from, i));

/** Отметки по привычкам — чтобы habitOnDay не перебирал чужие. */
function marksByHabit(marks: readonly HabitMarkRecord[]) {
  const by = new Map<string, HabitMarkRecord[]>();
  for (const m of marks) {
    if (m.deletedAt) continue;
    const list = by.get(m.habitId);
    if (list) list.push(m);
    else by.set(m.habitId, [m]);
  }
  return by;
}

/** Одна единица активности: за день, у набора сфер, сколько минут и сколько штук. */
type Unit = { day: Day; sphereIds: readonly string[]; minutes: number; count: number };

/** Всё, что засчитывается за дни from…to, — общий источник для долей, ритма и активного дня. */
function units(from: Day, to: Day, data: BalanceData): Unit[] {
  const nowDay = data.today ?? today();
  const inRange = (d: Day) => d >= from && d <= to;
  const out: Unit[] = [];

  const tasks = new Map(data.tasks.filter((t) => !t.deletedAt).map((t) => [t.id, t]));
  for (const t of tasks.values()) {
    for (const d of taskDoneDays(t)) {
      if (inRange(d)) out.push({ day: d, sphereIds: t.sphereIds, minutes: 0, count: 1 });
    }
  }
  // Минуты — из time_entries, как в итоге дня: день записи, а не день дела. Дело в архиве не считаем.
  for (const e of data.timeEntries) {
    if (e.deletedAt || e.minutes <= 0 || !inRange(e.day)) continue;
    const t = tasks.get(e.taskId);
    if (t) out.push({ day: e.day, sphereIds: t.sphereIds, minutes: e.minutes, count: 0 });
  }

  const marks = marksByHabit(data.habitMarks);
  for (const h of data.habits) {
    if (!habitInBalance(h)) continue;
    const own = marks.get(h.id) ?? [];
    // «Создать» — только дни с отметкой; «бросить» — каждый день периода (чистые дни без отметок).
    const days = h.dir === "quit" ? daysBetween(from, to) : own.map((m) => m.day).filter(inRange);
    for (const d of new Set(days)) {
      const got = habitDay(h, d, own, nowDay);
      if (got) out.push({ day: d, sphereIds: h.sphereIds ?? [], minutes: got.minutes, count: 1 });
    }
  }
  return out;
}

// ---------- Активный день и ритм ----------

/** Активные дни сферы за период: сделано дело, отмечена привычка или ≥ 15 минут на дела. */
export function balanceActiveDays(sphereId: string, from: Day, to: Day, data: BalanceData): Day[] {
  const done = new Set<Day>();
  const minutes = new Map<Day, number>();
  for (const u of units(from, to, data)) {
    // Дело в двух сферах засчитывается обеим — целиком.
    if (!u.sphereIds.includes(sphereId)) continue;
    if (u.count > 0) done.add(u.day);
    if (u.minutes > 0) minutes.set(u.day, (minutes.get(u.day) ?? 0) + u.minutes);
  }
  for (const [d, m] of minutes) if (m >= ACTIVE_MINUTES) done.add(d);
  return [...done].sort();
}

/** Активный ли день у сферы. */
export function balanceActiveDay(sphereId: string, day: Day, data: BalanceData): boolean {
  return balanceActiveDays(sphereId, day, day, data).length > 0;
}

/** Ритм: сколько активных дней у сферы за период. */
export function balanceRhythm(sphereId: string, from: Day, to: Day, data: BalanceData): number {
  return balanceActiveDays(sphereId, from, to, data).length;
}

/**
 * Вложенные минуты сферы по дням (экран сферы, #5): минуты на её дела и привычки «по времени».
 * Дело в двух сферах — каждой целиком, как в активном дне. Дней без минут в ответе нет.
 */
export function balanceMinutesByDay(
  sphereId: string,
  from: Day,
  to: Day,
  data: BalanceData,
): Map<Day, number> {
  const out = new Map<Day, number>();
  for (const u of units(from, to, data)) {
    if (u.minutes > 0 && u.sphereIds.includes(sphereId))
      out.set(u.day, (out.get(u.day) ?? 0) + u.minutes);
  }
  return out;
}

// ---------- Доли ----------

/** Целые проценты с суммой ровно 100: округляем вниз, остаток — самым большим дробным частям. */
function toPercents(values: readonly number[]): number[] {
  const sum = values.reduce((a, b) => a + b, 0);
  if (sum <= 0) return values.map(() => 0);
  const raw = values.map((v) => (v / sum) * 100);
  const out = raw.map(Math.floor);
  let left = 100 - out.reduce((a, b) => a + b, 0);
  const byRest = raw.map((r, i) => [r - Math.floor(r), i] as const).sort((a, b) => b[0] - a[0]);
  for (const [, i] of byRest) {
    if (left <= 0) break;
    out[i]! += 1;
    left -= 1;
  }
  return out;
}

/**
 * Доли за период: у каждой сферы минуты, штуки и доля — среднее из доли времени и доли штук.
 * Дело в двух сферах делится пополам (и минуты, и штука). Если за период нет минут
 * (или штук) — доля считается по тому, что есть. Сначала большие доли, `none` — в конце.
 */
export function balanceShares(from: Day, to: Day, data: BalanceData): BalanceShare[] {
  const nowDay = data.today ?? today();
  const current = to >= nowDay;
  const known = new Map(data.spheres.filter((s) => !s.deletedAt).map((s) => [s.id, s]));
  // Архивная сфера в текущем периоде — как будто её нет: её часть уходит другим сферам дела.
  const counted = (id: string) => {
    const s = known.get(id);
    return !!s && !(current && s.archived);
  };

  const rows = new Map<string, { time: number; count: number }>();
  for (const u of units(from, to, data)) {
    const ids = [...new Set(u.sphereIds)].filter(counted);
    const targets = ids.length ? ids : [NO_SPHERE];
    for (const id of targets) {
      const row = rows.get(id) ?? { time: 0, count: 0 };
      row.time += u.minutes / targets.length;
      row.count += u.count / targets.length;
      rows.set(id, row);
    }
  }

  const list = [...rows.entries()].map(([id, r]) => ({ id, ...r }));
  const time = list.reduce((a, r) => a + r.time, 0);
  const count = list.reduce((a, r) => a + r.count, 0);
  const parts = (r: { time: number; count: number }) => {
    const p: number[] = [];
    if (time > 0) p.push(r.time / time);
    if (count > 0) p.push(r.count / count);
    return p.length ? p.reduce((a, b) => a + b, 0) / p.length : 0;
  };
  const percents = toPercents(list.map(parts));
  const order = (id: string) => known.get(id)?.order ?? 0;

  return list
    .map((r, i): BalanceShare => {
      const archived = known.get(r.id)?.archived ? ({ archived: true } as const) : {};
      return { id: r.id, time: r.time, count: r.count, share: percents[i]!, ...archived };
    })
    .sort(
      (a, b) =>
        Number(a.id === NO_SPHERE) - Number(b.id === NO_SPHERE) ||
        b.share - a.share ||
        b.time - a.time ||
        order(a.id) - order(b.id),
    );
}

// ---------- Которая подросла ----------

function sphereMinutes(sphereId: string, from: Day, to: Day, data: BalanceData): number {
  let sum = 0;
  for (const u of units(from, to, data)) if (u.sphereIds.includes(sphereId)) sum += u.minutes;
  return sum;
}

/**
 * Сфера, которая подросла за неделю (центр колеса): больше всего прибавила активных дней
 * против прошлой недели; при равенстве — где больше прибавилось минут. Никто не подрос —
 * та, у которой больше активных дней (при равенстве — больше минут). Никакой активности — null.
 * Неделя — календарная, с понедельника; weekDay — любой день этой недели.
 */
export function balanceGrown(weekDay: Day, data: BalanceData): string | null {
  const mon = weekStart(weekDay);
  const sun = addDays(mon, 6);
  const prevMon = addDays(mon, -7);
  const prevSun = addDays(mon, -1);

  const spheres = data.spheres
    .filter((s) => !s.deletedAt && !s.archived)
    .slice()
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  const stats = spheres.map((s) => {
    const days = balanceRhythm(s.id, mon, sun, data);
    const minutes = sphereMinutes(s.id, mon, sun, data);
    return {
      id: s.id,
      days,
      minutes,
      dayGain: days - balanceRhythm(s.id, prevMon, prevSun, data),
      minuteGain: minutes - sphereMinutes(s.id, prevMon, prevSun, data),
    };
  });

  const best = <T>(list: T[], ...keys: ((x: T) => number)[]): T | undefined =>
    list.reduce<T | undefined>((top, x) => {
      if (!top) return x;
      for (const key of keys) {
        if (key(x) !== key(top)) return key(x) > key(top) ? x : top;
      }
      return top; // полное равенство — раньше по порядку сфер
    }, undefined);

  const grown = stats.filter((s) => s.dayGain > 0);
  if (grown.length) {
    return best(
      grown,
      (s) => s.dayGain,
      (s) => s.minuteGain,
    )!.id;
  }
  const active = stats.filter((s) => s.days > 0);
  return (
    best(
      active,
      (s) => s.days,
      (s) => s.minutes,
    )?.id ?? null
  );
}
