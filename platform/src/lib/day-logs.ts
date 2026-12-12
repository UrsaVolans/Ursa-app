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
