// Day notes (#48): brief timestamped notes during the day, separate from the diary (#158).
// In vault sync they become lines under "## Ursa App" in the daily note (handled by the bridge, #8, not here).
import { addDays, type Day } from "./dates";
import { dayShort, dayTitle, dayMonth } from "./format";

export type DayLog = {
  id: string;
  day: string;
  time: string;
  text: string;
  createdAt: Date | string;
  deletedAt: Date | string | null;
};

const stamp = (v: Date | string) => (v instanceof Date ? v.getTime() : Date.parse(v) || 0);

/** Day notes for one day excluding deleted: sorted chronologically, newest last (ties preserve insertion order). */
export function dayLogsOf<T extends DayLog>(logs: readonly T[], day: Day): T[] {
  return logs
    .filter((l) => !l.deletedAt && l.day === day)
    .sort((a, b) => a.time.localeCompare(b.time) || stamp(a.createdAt) - stamp(b.createdAt));
}

/** Every day that has notes, newest day first and the newest note of a day first. */
export function noteDays<T extends DayLog>(logs: readonly T[]): { day: Day; notes: T[] }[] {
  const days = [...new Set(logs.filter((l) => !l.deletedAt).map((l) => l.day))].sort().reverse();
  return days.map((day) => ({ day, notes: dayLogsOf(logs, day).reverse() }));
}

/** Heading of a day in Notes: a name, and the date beside it with the year. */
export function noteHeading(day: Day, today: Day): { name: string; date: string } {
  const date = `${dayMonth(day)} ${day.slice(0, 4)}`;
  const near = day === today || day === addDays(today, -1);
  // dayShort is "Fri 18 Dec": its first word is the short weekday
  return near
    ? { name: dayTitle(day, today), date: `${dayShort(day).split(" ")[0]}, ${date}` }
    : { name: dayTitle(day, addDays(day, 7)), date };
}

/** The time in the header of the note editor: a new note says which day it goes to. */
export function newNoteTime(day: Day, today: Day, time: string): string {
  return `${day === today ? "Today" : dayShort(day)} · ${time}`;
}
