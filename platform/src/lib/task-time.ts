// Time of a task (#665): a clock time inside the day of its date. The time chooses the part of the
// day, so every writer keeps the two together. Rules: docs/tech-spec.md, 3.3.
import type { Day } from "./dates";
import type { PartKey } from "./today-board";

export const CLOCK_TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

/** Minutes since the start of the day at 04:00. */
export function ursaMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  return ((h! - 4 + 24) % 24) * 60 + (m || 0);
}

/** Part of the day by the clock: Morning until 12:00, Day until 18:00, then Evening. */
export function partOfMinutes(n: number): Exclude<PartKey, "any"> {
  return n < 480 ? "morning" : n < 840 ? "day" : "evening";
}

export const partOfTime = (hhmm: string) => partOfMinutes(ursaMinutes(hhmm));

/** The time that may stay on a task: it needs a date, and it lies in the part of the day of the task. */
export function keptTime(date: Day | null | undefined, part: string, time: unknown): string | null {
  if (typeof time !== "string" || !CLOCK_TIME.test(time)) return null;
  return date && partOfTime(time) === part ? time : null;
}
