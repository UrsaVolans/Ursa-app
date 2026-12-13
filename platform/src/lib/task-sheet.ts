// Логика шторки дела (П5.5) — как openTaskEd / paintEd / saveTask в app/js/task-card.js.
import { addDays, type Day, today } from "./dates";
import type { PartKey } from "./today-board";
import { PART_KEYS, PARTS } from "./today-board";

export type WhenKey = "today" | "tomorrow" | "none" | "custom";

export const PART_NAMES: Record<PartKey, string> = {
  morning: PARTS[0]!,
  day: PARTS[1]!,
  evening: PARTS[2]!,
  any: PARTS[3]!,
};

export function whenKeyOf(date: Day | null, now: Day = today()): WhenKey {
  if (!date) return "none";
  if (date === now) return "today";
  if (date === addDays(now, 1)) return "tomorrow";
  return "custom";
}

export function dateForWhen(key: Exclude<WhenKey, "custom">, now: Day = today()): Day | null {
  if (key === "today") return now;
  if (key === "tomorrow") return addDays(now, 1);
  return null;
}

/** 3 последние сферы + выбранные + добор по порядку (recentSpheres / orderSpheres). */
export function orderSheetSpheres(
  liveIds: readonly string[],
  selected: ReadonlySet<string>,
  recentFromTasks: readonly string[],
): { shown: Set<string>; order: string[] } {
  const recent = new Set<string>();
  for (const id of recentFromTasks) {
    if (recent.size >= 3) break;
    if (!liveIds.includes(id) || selected.has(id)) continue;
    recent.add(id);
  }
  for (const id of liveIds) {
    if (recent.size >= 3) break;
    if (selected.has(id) || recent.has(id)) continue;
    recent.add(id);
  }
  const shown = new Set([...selected, ...recent]);
  const order = [...shown, ...liveIds.filter((id) => !shown.has(id))];
  return { shown, order };
}

/** Сферы для компактного ряда: выбранные + shown, иначе все. */
export function visibleSheetSpheres(
  liveIds: readonly string[],
  selected: ReadonlySet<string>,
  shown: ReadonlySet<string>,
  allOpen: boolean,
  order: readonly string[],
): string[] {
  const place = (id: string) => {
    const i = order.indexOf(id);
    return i < 0 ? order.length : i;
  };
  const sorted = [...liveIds].sort((a, b) => place(a) - place(b));
  if (allOpen) return sorted;
  return sorted.filter((id) => shown.has(id) || selected.has(id));
}

export function nextOrderInPart(
  tasks: readonly {
    id: string;
    date: string | null;
    dayPart: string;
    order: number | null;
    deletedAt: unknown;
  }[],
  date: Day | null,
  part: PartKey,
  exceptId?: string,
): number {
  let max = 0;
  for (const t of tasks) {
    if (t.deletedAt) continue;
    if (exceptId && t.id === exceptId) continue;
    if (t.date !== date) continue;
    if ((t.dayPart || "any") !== part) continue;
    max = Math.max(max, t.order || 0);
  }
  return 1 + max;
}

export { PART_KEYS, PARTS };

/** Длина названия дела — как в Zod-схеме tasks.title. */
export const TASK_TITLE_MAX = 200;

/**
 * Текст из другой шторки («Заметка → Дело», #338) — в название и описание дела, ничего не теряя:
 * первая строка (до 200 знаков) — название, остальное — описание.
 */
export function taskPresetFromText(text: string): { title: string; note: string } {
  const clean = text.trim();
  const nl = clean.indexOf("\n");
  const firstLine = (nl === -1 ? clean : clean.slice(0, nl)).trimEnd();
  const title = firstLine.slice(0, TASK_TITLE_MAX).trimEnd();
  const note = clean.slice(title.length).trim();
  return { title, note };
}
