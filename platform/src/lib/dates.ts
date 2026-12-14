// Ursa days. A day is a string like "2026-11-27" in Finland time; each new day starts at 04:00.
// The prototype computed "today" using device local time; here it explicitly uses Finland time across server and client.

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

/** Ursa day for a timestamp: Finland local time, before 04:00 still counts as yesterday. */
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

/** Current Ursa day. */
export const today = (now: Date | number = Date.now()): Day => dayOf(now);

function utcNoon(day: Day): Date {
  const m = DAY_RE.exec(day);
  if (!m || !isDay(day)) throw new RangeError(`Не день: ${day}`);
  return new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], 12));
}

/** Noon UTC for a day string — used for formatting without timezone shifts. */
export const dayToDate = utcNoon;

export function addDays(day: Day, n: number): Day {
  const d = utcNoon(day);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** Days elapsed from a to b (positive when b is later). */
export const diffDays = (a: Day, b: Day): number =>
  Math.round((utcNoon(b).getTime() - utcNoon(a).getTime()) / 864e5);

/** Weekday index: 0 = Monday … 6 = Sunday (matches habit weekdays). */
export const weekday = (day: Day): number => (utcNoon(day).getUTCDay() + 6) % 7;

/** Monday of the week containing day. */
export const weekStart = (day: Day): Day => addDays(day, -weekday(day));

/** Month prefix of a day: "2026-11". */
export const monthOf = (day: Day): string => day.slice(0, 7);

const clock = new Intl.DateTimeFormat("en-GB", {
  timeZone: TIME_ZONE,
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

/** Finland wall-clock time: "14:32" (day notes, #48). */
export function clockTime(moment: Date | number = Date.now()): string {
  const parts = Object.fromEntries(clock.formatToParts(moment).map((p) => [p.type, p.value]));
  return `${parts.hour}:${parts.minute}`;
}

/**
 * Record timestamp (createdAt, doneAt, updatedAt…) as a sortable number.
 * Server values arrive as Date objects whose String(date) starts with "Sat Dec 12 …"
 * and would otherwise sort alphabetically by weekday name. Empty or invalid values return 0.
 */
export function timeOf(moment: Date | string | null | undefined): number {
  if (!moment) return 0;
  return new Date(moment).getTime() || 0;
}
