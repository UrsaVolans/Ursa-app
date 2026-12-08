// Подписи и числа — как в прототипе (fmtMin, fmtNum, plural, daysLeft, noteDateText, fmtTime).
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

/** Минуты: «0м», «45м», «1ч», «4ч 52м». */
export function fmtMin(minutes: number | null | undefined): string {
  const m = Math.max(0, Math.round(minutes || 0));
  const h = Math.floor(m / 60);
  const r = m % 60;
  return h ? `${h}ч${r ? ` ${r}м` : ""}` : `${r}м`;
}

/** Число по-русски: «10 000», «2,5». */
export const fmtNum = (v: number | null | undefined): string =>
  (Number(v) || 0).toLocaleString("ru-RU");

/** Форма слова для числа: plural(5, ["день", "дня", "дней"]) → «дней». */
export function plural(n: number, forms: readonly [string, string, string]): string {
  const a = Math.abs(n) % 100;
  const d = a % 10;
  return a > 10 && a < 20 ? forms[2] : d === 1 ? forms[0] : d >= 2 && d <= 4 ? forms[1] : forms[2];
}

const DAYS: [string, string, string] = ["день", "дня", "дней"];

/** Подпись дедлайна проекта: «ещё 3 дня», «дедлайн сегодня», «просрочен на 1 день». */
export function daysLeft(deadline: Day, today: Day): string {
  const n = diffDays(today, deadline);
  if (n === 0) return "дедлайн сегодня";
  return n > 0 ? `ещё ${n} ${plural(n, DAYS)}` : `просрочен на ${-n} ${plural(-n, DAYS)}`;
}

/** Дата заметки: «6 декабря», в другом году — «6 декабря 2025 г.». */
export function dayLabel(day: Day, today: Day): string {
  const opts: Intl.DateTimeFormatOptions = { day: "numeric", month: "long", timeZone: "UTC" };
  if (day.slice(0, 4) !== today.slice(0, 4)) opts.year = "numeric";
  return dayToDate(day).toLocaleDateString("ru-RU", opts);
}

/** Короткая дата во входящих: «6 дек.». */
export const dayLabelShort = (day: Day): string =>
  dayToDate(day).toLocaleDateString("ru-RU", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });

/** Дата в шторке дела: «воскресенье, 6 декабря». */
export const dayLabelLong = (day: Day): string =>
  dayToDate(day).toLocaleDateString("ru-RU", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  });

/** Момент по часам Финляндии: «6 декабря, 14:05». */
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
