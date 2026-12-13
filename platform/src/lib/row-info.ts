// Инфографика строк на «Сегодня» (Variant 2): короткие подписи под делом и привычкой.
import type { HabitDir } from "./habits";
import { plural } from "./format";

const DAYS = ["день", "дня", "дней"] as const;

/** «перенесено 3×» — сколько раз дело само переехало на следующий день; 0 — ничего. */
export function carriedText(count: number | null | undefined): string | null {
  const n = Math.floor(count ?? 0);
  return n > 0 ? `перенесено ${n}×` : null;
}

/** «серия 5 дней» (у «бросить» — «без срыва 5 дней»); серия короче двух дней не показывается. */
export function streakShort(current: number, dir: HabitDir): string | null {
  if (current < 2) return null;
  return `${dir === "quit" ? "без срыва" : "серия"} ${current} ${plural(current, DAYS)}`;
}
