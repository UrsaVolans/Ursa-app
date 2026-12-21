// Spheres balance for a week or a month: rows, Stars constellation, period bar and captions.
// Active days: done task, marked habit, or ≥ 15 minutes. The period bar uses the balance share (#507).
// Stars: untouched spheres sit in a small central cluster; active ones extend outward by share.
import {
  balanceActiveDays,
  type BalanceData,
  type BalanceHabit,
  balanceMinutesByDay,
  balanceShares,
  habitInBalance,
  taskDoneDays,
} from "./balance";
import { addDays, type Day, diffDays, monthOf, today, weekStart } from "./dates";
import { fmtMin } from "./format";
import { habitOnDay, habitSlip, type HabitMarkRecord } from "./habits";

export type WheelSphere = { id: string; title: string; color: string };

export type WheelRow = WheelSphere & {
  /** Active days in the period */
  days: number;
  /** Share of the period, % (time + items). Display copy never shows this number. */
  share: number;
  /** Minutes in the period */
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

export type PeriodKind = "week" | "month";

const SHORT_MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

/** Chart geometry shared by the constellation and its tests. */
export const STAR_CENTER = 100;
export const STAR_RADIUS = 88;
/** Untouched spheres rest on this fraction of the outer ring (12–16%). */
export const QUIET_RADIUS_RATIO = 0.14;
/** Most active sphere reaches this fraction of the outer ring, inside the anchor dots. */
export const ACTIVE_REACH_RATIO = 0.78;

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

/** Compact range: "14–20 Dec", or "28 Dec – 3 Jan" when the week crosses a month. */
export function periodLabel(from: Day, to: Day): string {
  const dom = (d: Day) => Number(d.slice(8, 10));
  const mon = (d: Day) => SHORT_MONTHS[Number(d.slice(5, 7)) - 1] ?? "";
  if (from.slice(0, 7) === to.slice(0, 7)) return `${dom(from)}–${dom(to)} ${mon(to)}`;
  if (from.slice(0, 4) === to.slice(0, 4))
    return `${dom(from)} ${mon(from)} – ${dom(to)} ${mon(to)}`;
  return `${dom(from)} ${mon(from)} ${from.slice(0, 4)} – ${dom(to)} ${mon(to)} ${to.slice(0, 4)}`;
}

export type ActivityBand = { id: string; title: string; color: string; weight: number };

/**
 * Hairline weights from the balance share (time and completed items, like Stars, #507),
 * in sphere order. Empty when the period has no activity.
 */
export function activityBands(rows: readonly WheelRow[]): ActivityBand[] {
  const used = rows.filter((r) => r.share > 0);
  const total = used.reduce((sum, r) => sum + r.share, 0);
  if (total <= 0) return [];
  return used.map((r) => ({
    id: r.id,
    title: r.title,
    color: r.color,
    weight: r.share / total,
  }));
}

/**
 * Gentle rhythm line. Active periods stay "N of M days".
 * A quiet period says when the sphere was last touched, never a percentage.
 */
export function rhythmPhrase(days: number, total: number, lastDay: Day | null, today: Day): string {
  if (days > 0) return `${days} of ${total} days`;
  if (!lastDay) return "quiet lately";
  const n = diffDays(lastDay, today);
  if (n <= 0) return "last time today";
  if (n === 1) return "last time 1 day ago";
  return `last time ${n} days ago`;
}

/** Latest active day strictly before `before`, looking back one year. Null if none. */
export function lastActiveDay(sphereId: string, before: Day, data: BalanceData): Day | null {
  const from = addDays(before, -365);
  const until = addDays(before, -1);
  if (until < from) return null;
  return balanceActiveDays(sphereId, from, until, data).at(-1) ?? null;
}

export type StarPoint = { id: string; a: number; r: number; x: number; y: number; size: number };

function pointAt(id: string, a: number, r: number, c: number, size: number): StarPoint {
  return { id, a, r, x: c + r * Math.cos(a), y: c + r * Math.sin(a), size };
}

/**
 * Constellation layout. Angle follows sphere order.
 * Untouched spheres share a small central ring; any touch lifts a star outward,
 * and the largest share of the period reaches ACTIVE_REACH_RATIO of the outer ring.
 * `size` is the diffraction-spike scale.
 */
export function starPoints(
  rows: readonly WheelRow[],
  c = STAR_CENTER,
  R = STAR_RADIUS,
): StarPoint[] {
  const n = rows.length || 1;
  const top = Math.max(1, ...rows.map((r) => r.share));
  const quietR = R * QUIET_RADIUS_RATIO;
  const reach = R * ACTIVE_REACH_RATIO;
  return rows.map((row, i) => {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / n;
    const untouched = row.minutes <= 0 && row.days <= 0 && row.count <= 0;
    const activity = Math.min(1, row.days / 5 + Math.min(row.count, 6) / 8);
    const size = 3.2 + activity * 6;
    if (untouched) return pointAt(row.id, a, quietR, c, size);
    const t = Math.min(1, Math.max(row.share / top, 0.22));
    return pointAt(row.id, a, quietR + (reach - quietR) * t, c, size);
  });
}

export type StarThread = {
  id: string;
  from: string;
  to: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
};

/** Sphere-row caption for the selected period: time, done tasks, and habits. */
export function sphereListLine(minutes: number, tasks: number, habits: number): string {
  const taskLabel = tasks === 1 ? "task" : "tasks";
  const habitLabel = habits === 1 ? "habit" : "habits";
  return `${fmtMin(minutes)} · ${tasks} ${taskLabel} · ${habits} ${habitLabel}`;
}

function habitCountsInPeriod(
  habit: BalanceHabit,
  from: Day,
  to: Day,
  marks: readonly HabitMarkRecord[],
  nowDay: Day,
): boolean {
  const own = marks.filter((mark) => mark.habitId === habit.id && !mark.deletedAt);
  if (habit.dir === "quit") {
    for (let day = from; day <= to; day = addDays(day, 1)) {
      if (day > nowDay) return false;
      if (habitOnDay(habit, day, own) && !habitSlip(own, habit.id, day)) return true;
    }
    return false;
  }
  return own.some(
    (mark) =>
      mark.day >= from &&
      mark.day <= to &&
      (+mark.value || 0) > 0 &&
      habitOnDay(habit, mark.day, own),
  );
}

/** Per-sphere list lines for one week or month. Minutes match the sphere screen (not the split share). */
export function sphereListLines(
  ids: readonly string[],
  from: Day,
  to: Day,
  data: BalanceData,
): Map<string, string> {
  const want = new Set(ids);
  const tasks = new Map<string, number>();
  const habits = new Map<string, number>();
  for (const id of want) {
    tasks.set(id, 0);
    habits.set(id, 0);
  }
  for (const task of data.tasks) {
    const days = taskDoneDaysIn(task, from, to);
    if (!days) continue;
    for (const id of new Set(task.sphereIds)) {
      if (!want.has(id)) continue;
      tasks.set(id, (tasks.get(id) ?? 0) + days);
    }
  }
  const nowDay = data.today ?? today();
  for (const habit of data.habits) {
    if (!habitInBalance(habit)) continue;
    const on = (habit.sphereIds ?? []).filter((id) => want.has(id));
    if (!on.length || !habitCountsInPeriod(habit, from, to, data.habitMarks, nowDay)) continue;
    for (const id of on) habits.set(id, (habits.get(id) ?? 0) + 1);
  }
  const lines = new Map<string, string>();
  for (const id of want) {
    let minutes = 0;
    for (const value of balanceMinutesByDay(id, from, to, data).values()) minutes += value;
    lines.set(id, sphereListLine(Math.round(minutes), tasks.get(id) ?? 0, habits.get(id) ?? 0));
  }
  return lines;
}

function taskDoneDaysIn(task: BalanceData["tasks"][number], from: Day, to: Day): number {
  return taskDoneDays(task).filter((day) => day >= from && day <= to).length;
}

/** Open silhouette: one hairline between neighbors. A pair gets a single thread; three or more close the loop. */
export function starThreads(points: readonly StarPoint[]): StarThread[] {
  if (points.length < 2) return [];
  const n = points.length >= 3 ? points.length : points.length - 1;
  return points.slice(0, n).map((p, i) => {
    const q = points[(i + 1) % points.length]!;
    return { id: `${p.id}-${q.id}`, from: p.id, to: q.id, x1: p.x, y1: p.y, x2: q.x, y2: q.y };
  });
}

const HANDLE_LIMIT = 0.4; // A curve handle never exceeds this share of the shorter adjacent segment

/**
 * Smooth closed curve through the stars (Frosted Light veil, #543): one cubic segment per
 * thread, Catmull-Rom tangents clamped so close stars near the quiet centre never loop.
 * Two stars give one straight segment. Each `d` starts at the thread's `from` star.
 */
export function starCurves(points: readonly StarPoint[]): (StarThread & { d: string })[] {
  const threads = starThreads(points);
  const n = points.length;
  const f = (v: number) => v.toFixed(2);
  if (n < 3) {
    return threads.map((t) => ({ ...t, d: `M${f(t.x1)} ${f(t.y1)}L${f(t.x2)} ${f(t.y2)}` }));
  }
  const at = (i: number) => points[(i + n) % n]!;
  const dist = (p: StarPoint, q: StarPoint) => Math.hypot(q.x - p.x, q.y - p.y);
  // Tangent handle at point i, scaled to fit both neighbouring segments
  const handle = (i: number) => {
    const prev = at(i - 1);
    const next = at(i + 1);
    const hx = (next.x - prev.x) / 6;
    const hy = (next.y - prev.y) / 6;
    const len = Math.hypot(hx, hy);
    const limit = HANDLE_LIMIT * Math.min(dist(prev, at(i)), dist(at(i), next));
    const k = len > limit && len > 0 ? limit / len : 1;
    return { x: hx * k, y: hy * k };
  };
  return threads.map((t, i) => {
    const p = at(i);
    const q = at(i + 1);
    const hp = handle(i);
    const hq = handle(i + 1);
    return {
      ...t,
      d: `M${f(p.x)} ${f(p.y)}C${f(p.x + hp.x)} ${f(p.y + hp.y)} ${f(q.x - hq.x)} ${f(q.y - hq.y)} ${f(q.x)} ${f(q.y)}`,
    };
  });
}
