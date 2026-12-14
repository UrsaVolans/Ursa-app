// Дневник (#158): лента дней, подсказка в пустой записи. Одна запись на день, номер — сам день.
import { type Day, today } from "./dates";

/** Подсказка в пустой записи — случайная из списка (the owner will refine them). */
export const DIARY_HINTS = [
  "Как прошёл день?",
  "Что запомнилось сегодня?",
  "Что сегодня было важным?",
  "Что хочется сохранить из этого дня?",
  "Как ты сегодня?",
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

/** Карточка ленты: день и его запись (пусто — сегодняшняя карточка без записи). */
export type DiaryItem<E extends DiaryEntry = DiaryEntry> = { day: Day; entry: E | null };

/**
 * Лента выбранного года: свежий день сверху. В текущем году сегодняшняя карточка — всегда
 * наверху, даже пустая. Удалённые записи не показываются.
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

/** Годы, в которых есть записи, — для полосы годов. */
export function diaryYears(entries: readonly DiaryEntry[]): number[] {
  const years = new Set<number>();
  for (const e of entries) if (!e.deletedAt) years.add(Number(e.day.slice(0, 4)));
  return [...years].sort((a, b) => a - b);
}
