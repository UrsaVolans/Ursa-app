// Дни Урсы. День — строка «2026-11-27» по времени Финляндии; новый день начинается в 4:00 (решение 29.11).
// В прототипе «сегодня» считалось по часам телефона; здесь — явно по Финляндии, одинаково на сервере и в браузере.

export type Day = string;

export const TIME_ZONE = "Europe/Helsinki";
export const DAY_START_H = 4;

const DAY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

const wallClock = new Intl.DateTimeFormat("en-CA", {
  timeZone: TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  hourCycle: "h23",
});

export function isDay(value: unknown): value is Day {
  if (typeof value !== "string") return false;
  const m = DAY_RE.exec(value);
  if (!m) return false;
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  return d.getUTCFullYear() === +m[1] && d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3];
}

/** День Урсы для момента времени: по часам Финляндии, до 4:00 — ещё вчера. */
export function dayOf(moment: Date | number | string): Day {
  const t =
    moment instanceof Date
      ? moment.getTime()
      : typeof moment === "number"
        ? moment
        : Date.parse(moment);
  if (Number.isNaN(t)) throw new RangeError(`Не дата: ${String(moment)}`);
  const parts = Object.fromEntries(wallClock.formatToParts(t).map((p) => [p.type, p.value]));
  const day = `${parts.year}-${parts.month}-${parts.day}`;
  return Number(parts.hour) < DAY_START_H ? addDays(day, -1) : day;
}

/** Сегодня по правилам Урсы. */
export const today = (now: Date | number = Date.now()): Day => dayOf(now);

function utcNoon(day: Day): Date {
  const m = DAY_RE.exec(day);
  if (!m || !isDay(day)) throw new RangeError(`Не день: ${day}`);
  return new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], 12));
}

/** Полдень дня по UTC — для форматирования дня без сдвигов часовых поясов. */
export const dayToDate = utcNoon;

export function addDays(day: Day, n: number): Day {
  const d = utcNoon(day);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** Сколько дней от a до b (b позже — больше нуля). */
export const diffDays = (a: Day, b: Day): number =>
  Math.round((utcNoon(b).getTime() - utcNoon(a).getTime()) / 864e5);

/** День недели: 0 = пн … 6 = вс (как weekdays у привычек). */
export const weekday = (day: Day): number => (utcNoon(day).getUTCDay() + 6) % 7;

/** Понедельник недели, в которой лежит день. */
export const weekStart = (day: Day): Day => addDays(day, -weekday(day));

/** Месяц дня: «2026-11». */
export const monthOf = (day: Day): string => day.slice(0, 7);

const clock = new Intl.DateTimeFormat("en-GB", {
  timeZone: TIME_ZONE,
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

/** Время по часам Финляндии: «14:32» (заметки дня, #48). */
export function clockTime(moment: Date | number = Date.now()): string {
  const parts = Object.fromEntries(clock.formatToParts(moment).map((p) => [p.type, p.value]));
  return `${parts.hour}:${parts.minute}`;
}

/**
 * Момент записи (createdAt, doneAt, updatedAt…) как число для сортировки.
 * С сервера время приходит объектом Date, а String(date) — это «Sat Dec 12 …»:
 * такое сравнение шло бы по дню недели. Пусто или непонятно — 0.
 */
export function timeOf(moment: Date | string | null | undefined): number {
  if (!moment) return 0;
  return new Date(moment).getTime() || 0;
}
