// Заметки дня (#48): короткие записи в течение дня, отдельно от дневника (#158).
// В хранилище они уйдут строками со временем в «## Ursa App» дейлика — это мостик (#8), не здесь.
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

/** Заметки одного дня без удалённых: по времени, свежая снизу (при одном времени — как записаны). */
export function dayLogsOf<T extends DayLog>(logs: readonly T[], day: Day): T[] {
  return logs
    .filter((l) => !l.deletedAt && l.day === day)
    .sort((a, b) => a.time.localeCompare(b.time) || stamp(a.createdAt) - stamp(b.createdAt));
}

/** Первая непустая строка заметки — для строки в фильтре «Заметки» (Variant 2). */
export function firstLine(text: string): string {
  return (
    text
      .split("\n")
      .map((l) => l.trim())
      .find(Boolean) ?? ""
  );
}

/** Есть ли у заметки ещё текст после первой строки (тогда в строке — «…»). */
export function hasMore(text: string): boolean {
  return (
    text
      .trim()
      .split("\n")
      .filter((l) => l.trim()).length > 1
  );
}
