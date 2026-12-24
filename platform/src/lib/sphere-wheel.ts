// Spheres balance for a week or a month (#544): rows, Stars geometry, period and the activity hairline.
// Active days: done task, marked habit, or ≥ 15 minutes. The distance of a star and the length of a
// hairline segment both mean active days, never a share of time.
import { balanceActiveDays, type BalanceData } from "./balance";
import { addDays, type Day, diffDays, monthOf, today, weekStart } from "./dates";
import { MONTHS, dayMonth } from "./format";

export type WheelSphere = { id: string; title: string; color: string };

export type WheelRow = WheelSphere & {
  /** Active days in the period, in calendar order */
  active: readonly Day[];
};

export function wheelRows(
  spheres: readonly WheelSphere[],
  from: Day,
  to: Day,
  data: BalanceData,
): WheelRow[] {
  return spheres.map((s) => ({ ...s, active: balanceActiveDays(s.id, from, to, data) }));
}

/** The sphere with the most active days; the first one when the period is empty or tied. */
export function brightestRow(rows: readonly WheelRow[]): WheelRow | undefined {
  return rows.reduce<WheelRow | undefined>(
    (best, row) => (best && best.active.length >= row.active.length ? best : row),
    undefined,
  );
}

export function activeDaysLabel(days: number): string {
  if (days === 0) return "No days logged";
  return days === 1 ? "1 active day" : `${days} active days`;
}

export type PeriodKind = "week" | "month";

/** Chart geometry shared by the constellation and its tests. */
export const STAR_CENTER = 100;
export const STAR_RADIUS = 98;
/** A sphere without active days rests here; every day active reaches the outer ring. */
export const STAR_QUIET = 24;

/**
 * Denominator for constellation distances: full period length for past/future periods, or elapsed
 * days so far when viewing the current in-progress week/month so stars expand naturally from day 1.
 */
export function constellationScaleDays(
  from: Day,
  to: Day,
  rows: readonly WheelRow[],
  nowDay: Day = today(),
): number {
  const total = Math.max(1, diffDays(from, to) + 1);
  const maxActive = rows.reduce((best, r) => Math.max(best, r.active.length), 0);
  if (nowDay >= from && nowDay <= to) {
    const elapsed = Math.max(1, diffDays(from, nowDay) + 1);
    return Math.min(total, Math.max(elapsed, maxActive));
  }
  return Math.max(total, maxActive);
}

export function periodContaining(kind: PeriodKind, day: Day): { from: Day; to: Day } {
  if (kind === "week") {
    const from = weekStart(day);
    return { from, to: addDays(from, 6) };
  }
  const from = `${monthOf(day)}-01` as Day;
  const nextFirst = `${monthOf(addDays(from, 31))}-01` as Day;
  return { from, to: addDays(nextFirst, -1) };
}

/** Move by whole weeks or calendar months. `from` is the first day of the current period. */
export function shiftPeriod(kind: PeriodKind, from: Day, delta: number): { from: Day; to: Day } {
  if (delta === 0) return periodContaining(kind, from);
  if (kind === "week") return periodContaining("week", addDays(from, delta * 7));
  let cursor = from;
  const step = delta > 0 ? 1 : -1;
  for (let i = 0; i < Math.abs(delta); i++) {
    const bounds = periodContaining("month", cursor);
    cursor = step > 0 ? addDays(bounds.to, 1) : addDays(bounds.from, -1);
  }
  return periodContaining("month", cursor);
}

/** A week is "14–20 Dec" or "28 Dec – 3 Jan"; a month is "December", with the year when it is another one. */
export function periodLabel(kind: PeriodKind, from: Day, to: Day, nowDay: Day = today()): string {
  const year = from.slice(0, 4);
  if (kind === "month") {
    const name = MONTHS[Number(from.slice(5, 7)) - 1] ?? "";
    return year === nowDay.slice(0, 4) ? name : `${name} ${year}`;
  }
  return monthOf(from) === monthOf(to)
    ? `${Number(from.slice(8))}–${dayMonth(to)}`
    : `${dayMonth(from)} – ${dayMonth(to)}`;
}

export type ActivityBand = { id: string; title: string; color: string; weight: number };

/** Hairline weights from active days, in sphere order. Empty when the period has no activity. */
export function activityBands(rows: readonly WheelRow[]): ActivityBand[] {
  return rows
    .filter((r) => r.active.length > 0)
    .map((r) => ({ id: r.id, title: r.title, color: r.color, weight: r.active.length }));
}

export type StarPoint = { id: string; a: number; r: number; x: number; y: number };

/** Rounded: server and browser engines differ in the last digit of cos and hypot, which breaks hydration. */
export const chartUnit = (v: number) => Math.round(v * 100) / 100;

export function starAt(id: string, a: number, r: number): StarPoint {
  const x = chartUnit(STAR_CENTER + r * Math.cos(a));
  const y = chartUnit(STAR_CENTER + r * Math.sin(a));
  return { id, a, r, x, y };
}

/** Constellation layout: a fixed direction per sphere (sphere order), distance = active days. */
export function starPoints(rows: readonly WheelRow[], totalDays: number): StarPoint[] {
  return rows.map((row, i) => {
    const t = Math.min(1, row.active.length / Math.max(1, totalDays));
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / rows.length;
    return starAt(row.id, a, STAR_QUIET + (STAR_RADIUS - STAR_QUIET) * t);
  });
}

const HANDLE_LIMIT = 0.5; // A curve handle never exceeds this share of the shorter adjacent segment
const coord = (v: number) => v.toFixed(2);

/** Straight outline through the stars (Celestial Atlas); closed from three stars on. */
export function starOutline(points: readonly StarPoint[]): string {
  if (points.length < 2) return "";
  const d = points.map((p) => `${coord(p.x)} ${coord(p.y)}`).join("L");
  return `M${d}${points.length > 2 ? "Z" : ""}`;
}

/**
 * Smooth closed curve through the stars (the light veil of Frosted Light): one cubic segment per pair
 * of neighbours, Catmull-Rom tangents clamped so close stars near the quiet centre never loop.
 * Two stars give one straight segment.
 */
export function starVeil(points: readonly StarPoint[]): string {
  const n = points.length;
  if (n < 3) return starOutline(points);
  const at = (i: number) => points[(i + n) % n]!;
  const dist = (p: StarPoint, q: StarPoint) => Math.hypot(q.x - p.x, q.y - p.y);
  // Tangent handle at point i, scaled to fit both neighbouring segments
  const handle = (i: number) => {
    const prev = at(i - 1);
    const next = at(i + 1);
    const hx = (next.x - prev.x) / 5.5;
    const hy = (next.y - prev.y) / 5.5;
    const len = Math.hypot(hx, hy);
    const limit = HANDLE_LIMIT * Math.min(dist(prev, at(i)), dist(at(i), next));
    const k = len > limit && len > 0 ? limit / len : 1;
    return { x: hx * k, y: hy * k };
  };
  let d = `M${coord(at(0).x)} ${coord(at(0).y)}`;
  for (let i = 0; i < n; i++) {
    const p = at(i);
    const q = at(i + 1);
    const hp = handle(i);
    const hq = handle(i + 1);
    d += `C${coord(p.x + hp.x)} ${coord(p.y + hp.y)} ${coord(q.x - hq.x)} ${coord(q.y - hq.y)} ${coord(q.x)} ${coord(q.y)}`;
  }
  return `${d}Z`;
}
