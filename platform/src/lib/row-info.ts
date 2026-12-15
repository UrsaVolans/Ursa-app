// Today row info captions (Variant 2): subtle captions under tasks and habits.
import type { HabitDir } from "./habits";
import { plural } from "./format";

const DAYS = ["day", "days", "days"] as const;

/** "carried over 3×" — how many times the task shifted forward automatically; empty when 0. */
export function carriedText(count: number | null | undefined): string | null {
  const n = Math.floor(count ?? 0);
  return n > 0 ? `carried over ${n}×` : null;
}

/** "streak 5 days" (quit: "without a slip 5 days"); omitted when streak < 2 days. */
export function streakShort(current: number, dir: HabitDir): string | null {
  if (current < 2) return null;
  return `${dir === "quit" ? "without a slip" : "streak"} ${current} ${plural(current, DAYS)}`;
}
