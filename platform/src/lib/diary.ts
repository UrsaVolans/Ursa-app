// Diary (#158): day feed and empty-entry prompt. One entry per day, keyed by the day string itself.
import { type Day, today } from "./dates";

/** Random prompt shown in an empty entry (the owner will refine them). */
export const DIARY_HINTS = [
  "How was your day?",
  "What do you want to remember from today?",
  "What mattered today?",
  "What do you want to keep from this day?",
  "How are you today?",
] as const;

export function randomHint(rand: () => number = Math.random): string {
  const i = Math.min(DIARY_HINTS.length - 1, Math.floor(rand() * DIARY_HINTS.length));
  return DIARY_HINTS[Math.max(0, i)]!;
}

export type DiaryEntry = {
  id: string;
  day: Day;
  text: string;
  fav: boolean;
  deletedAt: Date | string | null;
};

/** Feed card: a day and its entry (undefined for today's empty prompt card). */
export type DiaryItem<E extends DiaryEntry = DiaryEntry> = { day: Day; entry: E | null };

/**
 * Feed for the selected year, newest day first. In the current year, today's card always
 * leads even if empty. Deleted entries are omitted.
 */
export function diaryFeed<E extends DiaryEntry>(
  entries: readonly E[],
  year: number,
  now: Day = today(),
): DiaryItem<E>[] {
  const live = entries
    .filter((e) => !e.deletedAt && e.day.startsWith(`${year}-`))
    .sort((a, b) => b.day.localeCompare(a.day));
  const items: DiaryItem<E>[] = live.map((entry) => ({ day: entry.day, entry }));
  if (now.startsWith(`${year}-`) && !live.some((e) => e.day === now)) {
    items.unshift({ day: now, entry: null });
  }
  return items;
}

/** Years with at least one entry, for the year strip. */
export function diaryYears(entries: readonly DiaryEntry[]): number[] {
  const years = new Set<number>();
  for (const e of entries) if (!e.deletedAt) years.add(Number(e.day.slice(0, 4)));
  return [...years].sort((a, b) => a - b);
}
