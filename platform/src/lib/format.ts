// Labels and numeric formatting matching prototype (fmtMin, fmtNum, plural, daysLeft, noteDateText, fmtTime).
import { type Day, TIME_ZONE, dayToDate, diffDays } from "./dates";

export const MONTHS = [
  "Январь",
  "Февраль",
  "Март",
  "Апрель",
  "Май",
  "Июнь",
  "Июль",
  "Август",
  "Сентябрь",
  "Октябрь",
  "Ноябрь",
  "Декабрь",
] as const;
export const WEEKDAYS_SHORT = ["пн", "вт", "ср", "чт", "пт", "сб", "вс"] as const;

/** Minutes: "0м", "45м", "1ч", "4ч 52м". */
export function fmtMin(minutes: number | null | undefined): string {
  const m = Math.max(0, Math.round(minutes || 0));
  const h = Math.floor(m / 60);
  const r = m % 60;
  return h ? `${h}ч${r ? ` ${r}м` : ""}` : `${r}м`;
}

/** Russian number formatting: "10 000", "2,5". */
export const fmtNum = (v: number | null | undefined): string =>
  (Number(v) || 0).toLocaleString("ru-RU");

/** Russian plural form: plural(5, ["день", "дня", "дней"]) → "дней". */
export function plural(n: number, forms: readonly [string, string, string]): string {
  const a = Math.abs(n) % 100;
  const d = a % 10;
  return a > 10 && a < 20 ? forms[2] : d === 1 ? forms[0] : d >= 2 && d <= 4 ? forms[1] : forms[2];
}

const DAYS: [string, string, string] = ["день", "дня", "дней"];

/** Project deadline caption: "ещё 3 дня", "дедлайн сегодня", "просрочен на 1 день". */
export function daysLeft(deadline: Day, today: Day): string {
  const n = diffDays(today, deadline);
  if (n === 0) return "дедлайн сегодня";
  return n > 0 ? `ещё ${n} ${plural(n, DAYS)}` : `просрочен на ${-n} ${plural(-n, DAYS)}`;
}

/** Project note date: "6 декабря", or "6 декабря 2025 г." in another year. */
export function dayLabel(day: Day, today: Day): string {
  const opts: Intl.DateTimeFormatOptions = { day: "numeric", month: "long", timeZone: "UTC" };
  if (day.slice(0, 4) !== today.slice(0, 4)) opts.year = "numeric";
  return dayToDate(day).toLocaleDateString("ru-RU", opts);
}

/** Short date in Inbox: "6 дек.". */
export const dayLabelShort = (day: Day): string =>
  dayToDate(day).toLocaleDateString("ru-RU", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });

/** Date caption in task sheet: "воскресенье, 6 декабря". */
export const dayLabelLong = (day: Day): string =>
  dayToDate(day).toLocaleDateString("ru-RU", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  });

/** Timestamp in Finland time: "6 декабря, 14:05". */
export function fmtTime(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const date = d.toLocaleDateString("ru-RU", {
    day: "numeric",
    month: "long",
    timeZone: TIME_ZONE,
  });
  const time = d.toLocaleTimeString("ru-RU", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: TIME_ZONE,
  });
  return `${date}, ${time}`;
}
