// Balance wheel and "Звёзды" (Stars) in the Spheres sheet (Variant 2) — computed from live weekly data.
// Subjective ratings do not exist yet, so wheel sectors show active days per sphere out of 7
// (done task, marked habit, or ≥ 15 minutes, matching balanceActiveDays).
// Stars: distance from center tracks weekly share (balanceShares); size tracks completed items.
import { balanceActiveDays, type BalanceData, balanceShares } from "./balance";
import { type Day } from "./dates";

export type WheelSphere = { id: string; title: string; color: string };

export type WheelRow = WheelSphere & {
  /** Active days this week, 0…7 */
  days: number;
  /** Share of the week, % (time + items, matching Spheres) */
  share: number;
  /** Minutes this week */
  minutes: number;
  /** Completed tasks and marked habit days */
  count: number;
};

export function wheelRows(
  spheres: readonly WheelSphere[],
  from: Day,
  to: Day,
  data: BalanceData,
): WheelRow[] {
  const shares = new Map(balanceShares(from, to, data).map((s) => [s.id, s]));
  return spheres.map((s) => {
    const sh = shares.get(s.id);
    return {
      ...s,
      days: balanceActiveDays(s.id, from, to, data).length,
      share: sh?.share ?? 0,
      minutes: Math.round(sh?.time ?? 0),
      count: Math.round((sh?.count ?? 0) * 10) / 10,
    };
  });
}

/** Mean active days across spheres formatted to 1 decimal place: "4,3". */
export function wheelAverage(rows: readonly WheelRow[]): string {
  if (!rows.length) return "0";
  const avg = rows.reduce((a, r) => a + r.days, 0) / rows.length;
  return (Math.round(avg * 10) / 10).toString().replace(".", ",");
}

const pt = (cx: number, r: number, a: number) =>
  `${(cx + r * Math.sin(a)).toFixed(2)} ${(cx - r * Math.cos(a)).toFixed(2)}`;

/** Annular sector path from r0 to r1 between angles a0…a1 (radians, 0 = up, clockwise). */
export function sectorPath(cx: number, r0: number, r1: number, a0: number, a1: number): string {
  const lg = a1 - a0 > Math.PI ? 1 : 0;
  return `M${pt(cx, r0, a0)}L${pt(cx, r1, a0)}A${r1} ${r1} 0 ${lg} 1 ${pt(cx, r1, a1)}L${pt(cx, r0, a1)}A${r0} ${r0} 0 ${lg} 0 ${pt(cx, r0, a0)}Z`;
}

/** Arc along the outer edge of a sector. */
export function arcPath(cx: number, r: number, a0: number, a1: number): string {
  return `M${pt(cx, r, a0)}A${r} ${r} 0 0 1 ${pt(cx, r, a1)}`;
}

export type StarPoint = { id: string; a: number; r: number; x: number; y: number; size: number };

/** Stars layout: angle follows sphere order, radius scales with top share, size scales with items. */
export function starPoints(rows: readonly WheelRow[], c = 100, R = 88): StarPoint[] {
  const n = rows.length || 1;
  const top = Math.max(1, ...rows.map((r) => r.share));
  return rows.map((row, i) => {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / n;
    const r = 12 + ((R - 12) * row.share) / top;
    return {
      id: row.id,
      a,
      r,
      x: c + r * Math.cos(a),
      y: c + r * Math.sin(a),
      size: 3 + Math.min(6, row.count / 2),
    };
  });
}
