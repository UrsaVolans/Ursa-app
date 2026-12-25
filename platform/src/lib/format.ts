// Labels and numeric formatting matching prototype (fmtMin, fmtNum, plural, noteDateText, fmtTime).
import { type Day, TIME_ZONE, dayOf, dayToDate, diffDays } from "./dates";

export const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;
export const WEEKDAYS_SHORT = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;

const MONTHS_SHORT = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

export const WEEKDAYS_LONG = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
] as const;

/** Minutes: "0m", "45m", "1h", "4h 52m". */
export function fmtMin(minutes: number | null | undefined): string {
  const m = Math.max(0, Math.round(minutes || 0));
  const h = Math.floor(m / 60);
  const r = m % 60;
  return h ? `${h}h${r ? ` ${r}m` : ""}` : `${r}m`;
}

/** Minutes in words, as the design writes them: "0 min", "45 min", "6 h", "6 h 40 min". */
export function fmtHours(minutes: number | null | undefined): string {
  const m = Math.max(0, Math.round(minutes || 0));
  const h = Math.floor(m / 60);
  const r = m % 60;
  return [h ? `${h} h` : "", r || !h ? `${r} min` : ""].filter(Boolean).join(" ");
}

/** Number formatting for display: "10,000", "2.5". */
export const fmtNum = (v: number | null | undefined): string =>
  (Number(v) || 0).toLocaleString("en-US");

/** English plural: plural(5, ["day", "days", "days"]) → "days". */
export function plural(n: number, forms: readonly [string, string, string]): string {
  return Math.abs(n) === 1 ? forms[0] : forms[2];
}

function monthDom(day: Day): { dom: number; month: number; year: number } {
  return {
    year: Number(day.slice(0, 4)),
    month: Number(day.slice(5, 7)),
    dom: Number(day.slice(8, 10)),
  };
}

/** Project note date: "December 6", or "December 6, 2025" in another year. */
export function dayLabel(day: Day, today: Day): string {
  const { dom, month, year } = monthDom(day);
  const label = `${MONTHS[month - 1]} ${dom}`;
  if (day.slice(0, 4) !== today.slice(0, 4)) return `${label}, ${year}`;
  return label;
}

/** Short date in Inbox: "Dec 6". */
export const dayLabelShort = (day: Day): string => {
  const { dom, month } = monthDom(day);
  return `${MONTHS_SHORT[month - 1]} ${dom}`;
};

/** Day and month: "31 Dec". */
export const dayMonth = (day: Day): string => {
  const { dom, month } = monthDom(day);
  return `${dom} ${MONTHS_SHORT[month - 1]}`;
};

/** Day, month and year: "19 Dec 2026". */
export const dayMonthYear = (day: Day): string => `${dayMonth(day)} ${day.slice(0, 4)}`;

/** Date line under the Today title: "Sat, 19 Dec". */
export const dayDateLine = (day: Day): string => {
  return `${WEEKDAYS_SHORT[(dayToDate(day).getUTCDay() + 6) % 7]}, ${dayMonth(day)}`;
};

/** Day in a line of dates: "Sat 19 Dec". */
export const dayShort = (day: Day): string =>
  `${WEEKDAYS_SHORT[(dayToDate(day).getUTCDay() + 6) % 7]} ${dayMonth(day)}`;

/** Title of a sheet about one day: "Tue 15 December". */
export const dayFull = (day: Day): string => {
  const { dom, month } = monthDom(day);
  return `${WEEKDAYS_SHORT[(dayToDate(day).getUTCDay() + 6) % 7]} ${dom} ${MONTHS[month - 1]}`;
};

/** Today screen title: Today, Yesterday, Tomorrow, otherwise the weekday. */
export const dayTitle = (day: Day, today: Day): string => {
  const n = diffDays(today, day);
  if (n === 0) return "Today";
  if (n === -1) return "Yesterday";
  if (n === 1) return "Tomorrow";
  return WEEKDAYS_LONG[(dayToDate(day).getUTCDay() + 6) % 7]!;
};

/** Date caption in task sheet: "Sunday, December 6". */
export const dayLabelLong = (day: Day): string => {
  const { dom, month } = monthDom(day);
  const d = dayToDate(day);
  const wd = (d.getUTCDay() + 6) % 7;
  return `${WEEKDAYS_LONG[wd]}, ${MONTHS[month - 1]} ${dom}`;
};

/** Timestamp in Finland time: "December 6, 14:05". */
export function fmtTime(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const parts = new Intl.DateTimeFormat("en-US", {
    day: "numeric",
    month: "long",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: TIME_ZONE,
  }).formatToParts(d);
  const pick = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((p) => p.type === type)?.value ?? "";
  return `${pick("month")} ${pick("day")}, ${pick("hour")}:${pick("minute")}`;
}

/** Recent timestamp in Finland time: "today, 18:15" or "14 Dec, 20:10" (with year if different). */
export function fmtRecentTime(
  value: string | Date | null | undefined,
  now: Date = new Date(),
): string {
  if (!value) return "";
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  const parts = new Intl.DateTimeFormat("en-GB", {
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: TIME_ZONE,
  }).formatToParts(d);
  const pick = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((p) => p.type === type)?.value ?? "";
  const hour = pick("hour") === "24" ? "00" : pick("hour");
  const clock = `${hour}:${pick("minute")}`;
  const dDay = dayOf(d);
  const nowDay = dayOf(now);
  if (dDay === nowDay) return `today, ${clock}`;
  const dom = Number(pick("day"));
  const mon = MONTHS_SHORT[Number(pick("month")) - 1] ?? "";
  const year = pick("year");
  const nowYear = nowDay.slice(0, 4);
  return year === nowYear ? `${dom} ${mon}, ${clock}` : `${dom} ${mon} ${year}, ${clock}`;
}
