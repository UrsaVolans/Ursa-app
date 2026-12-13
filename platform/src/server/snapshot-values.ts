// Значения из файла «Скачать всё» (формат прототипа) → значения колонок базы (#330).
// Каждая функция берёт что угодно из файла и отдаёт то, что примет база, или запасное.
// Нужны «Загрузить из файла» (snapshot-apply.ts); базу сами не трогают.
import { repeatRule } from "~/data/collections";
import { isDay } from "~/lib/dates";
import { cleanRule, type RepeatRule } from "~/lib/repeat";
import { okId, type ProtoRec } from "~/lib/snapshot";

export const PARTS = ["morning", "day", "evening", "any"] as const;
export type Part = (typeof PARTS)[number];
export const HABIT_KINDS = ["yesno", "time", "count", "amount"] as const;
export type HabitKind = (typeof HABIT_KINDS)[number];
export const HABIT_DIRS = ["build", "quit"] as const;
export type HabitDir = (typeof HABIT_DIRS)[number];
export const OUTBOX_KINDS = ["task_done", "task_cancelled", "milestone", "note"] as const;
export type OutboxKind = (typeof OUTBOX_KINDS)[number];
export const PROJECT_STATUSES = ["active", "frozen", "done", "closed", "cancelled"] as const;
export type ProjectStatus = (typeof PROJECT_STATUSES)[number];
export const TASK_STATUSES = ["open", "done", "cancelled"] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];

export function stamp(v: unknown): Date | null {
  if (v instanceof Date && !Number.isNaN(v.getTime())) return v;
  if (typeof v !== "string" || !v) return null;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? null : d;
}

export function times(rec: ProtoRec, now: Date) {
  const createdAt = stamp(rec.createdAt) ?? stamp(rec.updatedAt) ?? now;
  const updatedAt = stamp(rec.updatedAt) ?? createdAt;
  const deletedAt = rec.deletedAt ? stamp(rec.deletedAt) : null;
  return { createdAt, updatedAt, deletedAt };
}

export function str(v: unknown): string | null {
  return typeof v === "string" ? v : null;
}

export function num(v: unknown): number | null {
  if (typeof v === "number" && Number.isFinite(v)) return v;
  return null;
}

export const SMALLINT_MIN = -32768;
export const SMALLINT_MAX = 32767;
export const INT_MAX = 2147483647;

/** Целое в границах колонки базы; вне границ — null (#326: такое значение база не примет). */
export function intIn(v: unknown, min: number, max: number): number | null {
  const n = num(v);
  if (n == null) return null;
  const r = Math.round(n);
  return r >= min && r <= max ? r : null;
}

export function bool(v: unknown, fallback: boolean): boolean {
  return typeof v === "boolean" ? v : fallback;
}

export function dayOrNull(v: unknown): string | null {
  return isDay(v) ? v : null;
}

export function oneOf<T extends string>(v: unknown, allowed: readonly T[], fallback: T): T {
  return typeof v === "string" && (allowed as readonly string[]).includes(v) ? (v as T) : fallback;
}

export function sphereIdsOf(v: unknown): string[] {
  if (!Array.isArray(v)) return [];
  const out: string[] = [];
  for (const id of v) if (okId(id) && !out.includes(id)) out.push(id);
  return out;
}

export function linksOf(v: unknown): { url: string; title: string }[] {
  if (!Array.isArray(v)) return [];
  const out: { url: string; title: string }[] = [];
  for (const item of v) {
    if (!item || typeof item !== "object") continue;
    const url = str((item as { url?: unknown }).url);
    if (url == null) continue;
    out.push({ url, title: str((item as { title?: unknown }).title) ?? "" });
  }
  return out;
}

export function weekdaysOf(v: unknown): number[] {
  if (!Array.isArray(v)) return [0, 1, 2, 3, 4, 5, 6];
  const out = v.filter((n): n is number => typeof n === "number" && n >= 0 && n <= 6);
  return out.length ? out : [0, 1, 2, 3, 4, 5, 6];
}

/** Правило повтора (#84); неверное — без повтора. */
export function repeatOf(v: unknown): RepeatRule | null {
  const parsed = repeatRule.safeParse(v);
  return parsed.success ? cleanRule(parsed.data) : null;
}

/** Список дней (разы повтора): только настоящие даты, без повторов, по порядку. */
export function daysOf(v: unknown): string[] {
  if (!Array.isArray(v)) return [];
  return [...new Set(v.filter(isDay))].sort();
}
