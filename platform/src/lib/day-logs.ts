// Day notes (#48): brief timestamped notes during the day, separate from the diary (#158).
// In vault sync they become lines under "## Ursa App" in the daily note (handled by the bridge, #8, not here).
import type { Day } from "./dates";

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

/** First non-empty line of a note — used as row preview in the "Заметки" (Notes) filter (Variant 2). */
export function firstLine(text: string): string {
  return (
    text
      .split("\n")
      .map((l) => l.trim())
      .find(Boolean) ?? ""
  );
}

/** Whether the note has additional text after its first line (triggers a trailing "…"). */
export function hasMore(text: string): boolean {
  return (
    text
      .trim()
      .split("\n")
      .filter((l) => l.trim()).length > 1
  );
}
