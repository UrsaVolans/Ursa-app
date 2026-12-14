// Today row info captions (Variant 2): subtle captions under tasks and habits.
import type { HabitDir } from "./habits";
import { plural } from "./format";

const DAYS = ["день", "дня", "дней"] as const;

/** "перенесено 3×" — how many times the task shifted forward automatically; empty when 0. */
export function carriedText(count: number | null | undefined): string | null {
  const n = Math.floor(count ?? 0);
  return n > 0 ? `перенесено ${n}×` : null;
}

/** "серия 5 дней" (quit: "без срыва 5 дней"); omitted when streak < 2 days. */
export function streakShort(current: number, dir: HabitDir): string | null {
  if (current < 2) return null;
  return `${dir === "quit" ? "без срыва" : "серия"} ${current} ${plural(current, DAYS)}`;
}
