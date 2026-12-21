// Day summary inside the Today sheet (Variant 2): streak and weekly done count from live data.
// Tasks and Habits rings are computed on screen using day-part rules;
// daily sphere balance uses balanceShares from lib/balance.ts.
import { type BalanceTask, taskDoneDays } from "./balance";
import { addDays, type Day, weekStart } from "./dates";
import type { HabitMarkRecord } from "./habits";

export type SummaryHabit = { id: string; dir: string; deletedAt?: Date | string | null };

/** Days where something was completed: task (or repeating occurrence) or build habit mark > 0. */
export function activeDays(
  tasks: readonly BalanceTask[],
  habits: readonly SummaryHabit[],
  marks: readonly HabitMarkRecord[],
): Set<Day> {
  const days = new Set<Day>();
  for (const t of tasks) for (const d of taskDoneDays(t)) days.add(d);
  const build = new Set(habits.filter((h) => !h.deletedAt && h.dir !== "quit").map((h) => h.id));
  for (const m of marks) {
    if (!m.deletedAt && !m.slip && m.value > 0 && build.has(m.habitId)) days.add(m.day as Day);
  }
  return days;
}

export type SummaryStreak = { current: number; best: number };

/**
 * Streak: consecutive days with completions up through `day` inclusive. Before anything is done
 * today, today does not break the streak (counts from yesterday). `best` is the all-time max streak.
 */
export function summaryStreak(active: ReadonlySet<Day>, day: Day, todayDay: Day): SummaryStreak {
  let current = 0;
  let d = day;
  if (!active.has(d) && d === todayDay) d = addDays(d, -1);
  while (active.has(d)) {
    current++;
    d = addDays(d, -1);
  }
  let best = 0;
  for (const a of active) {
    if (active.has(addDays(a, -1))) continue;
    let run = 0;
    for (let x = a; active.has(x); x = addDays(x, 1)) run++;
    if (run > best) best = run;
  }
  return { current, best: Math.max(best, current) };
}

/** Completions per day across the week of `day` (Mon…Sun): done tasks and build habit marks. */
export function weekDone(
  day: Day,
  tasks: readonly BalanceTask[],
  habits: readonly SummaryHabit[],
  marks: readonly HabitMarkRecord[],
): { day: Day; count: number }[] {
  const mon = weekStart(day);
  const week = Array.from({ length: 7 }, (_, i) => addDays(mon, i));
  const counts = new Map<Day, number>(week.map((d) => [d, 0]));
  const add = (d: Day) => {
    if (counts.has(d)) counts.set(d, counts.get(d)! + 1);
  };
  for (const t of tasks) for (const d of taskDoneDays(t)) add(d);
  const build = new Set(habits.filter((h) => !h.deletedAt && h.dir !== "quit").map((h) => h.id));
  for (const m of marks) {
    if (!m.deletedAt && !m.slip && m.value > 0 && build.has(m.habitId)) add(m.day as Day);
  }
  return week.map((d) => ({ day: d, count: counts.get(d)! }));
}

// ---------- Sheet physics: spring and rubber band ----------

/** Resistance increases when pulling beyond the open bound (rubber band). */
export function rubber(raw: number, max: number): number {
  const rb = (x: number, d: number) => (1 - 1 / ((x * 0.55) / d + 1)) * d;
  if (max <= 0) return 0;
  if (raw > max) return max + rb(raw - max, max * 0.6);
  if (raw < 0) return -rb(-raw, max * 0.25);
  return raw;
}

/** Target position after release, accounting for flick velocity (px/s). */
export function settleTarget(y: number, velocity: number, max: number): number {
  return y + velocity * 0.2 > max / 2 ? max : 0;
}

/** Advance damped spring by one step; dt is in seconds. */
export function springStep(
  y: number,
  v: number,
  target: number,
  dt: number,
  k = 380,
): { y: number; v: number; done: boolean } {
  const c = 2 * Math.sqrt(k) * 0.8;
  let t = dt;
  while (t > 0) {
    const h = Math.min(t, 1 / 240);
    v += (-k * (y - target) - c * v) * h;
    y += v * h;
    t -= h;
  }
  const done = Math.abs(y - target) < 0.3 && Math.abs(v) < 8;
  return done ? { y: target, v: 0, done } : { y, v, done };
}

// ---------- Stage 2: arbitrating Today panel drag vs list scroll ----------

/** State at touch start: summary open, list at top, finger on handle or filter bar. */
export type PullStart = { open: boolean; atTop: boolean; zone: boolean };

/**
 * Initial-pixel decision: "wait" while within slop; "pull" to drag the sheet; "pass" to yield
 * (list scroll or horizontal swipe). When open, any vertical drag moves the sheet; when closed,
 * only downward drags from the filter bar or from a list scrolled to top claim the sheet.
 */
export function pullClaim(
  dx: number,
  dy: number,
  start: PullStart,
  slop = 6,
): "wait" | "pull" | "pass" {
  if (Math.abs(dx) <= slop && Math.abs(dy) <= slop) return "wait";
  if (Math.abs(dx) > Math.abs(dy)) return "pass";
  if (start.open) return "pull";
  return dy > 0 && (start.zone || start.atTop) ? "pull" : "pass";
}

/**
 * Auto-scroll speed (px/s) while dragging a task near the list edges: negative (up) near top,
 * positive (down) near bottom, scaling faster closer to the edge; 0 outside edge bands.
 */
export function edgeSpeed(y: number, top: number, bottom: number, edge: number, max: number) {
  if (bottom - top < edge * 2) return 0;
  if (y < top + edge) return -max * Math.min(1, (top + edge - y) / edge);
  if (y > bottom - edge) return max * Math.min(1, (y - (bottom - edge)) / edge);
  return 0;
}

/** One sphere (or "Other") with its minutes on the day-summary time dial (#538). */
export type DialPart = { id: string; label: string; minutes: number; color: string };
export type DialArc = DialPart & { from: number; to: number };

/**
 * Arcs of the time dial in degrees, clockwise from the top, largest share first.
 * A small gap separates neighbours when there is more than one arc; a single sphere fills the ring.
 */
export function dialArcs(parts: readonly DialPart[], gap = 3.6): DialArc[] {
  const shown = parts.filter((p) => p.minutes > 0).sort((a, b) => b.minutes - a.minutes);
  const total = shown.reduce((sum, p) => sum + p.minutes, 0);
  if (!total) return [];
  const g = shown.length > 1 ? gap : 0;
  const usable = 360 - g * shown.length;
  let at = 0;
  return shown.map((p) => {
    const span = (p.minutes / total) * usable;
    const arc = { ...p, from: at + g / 2, to: at + g / 2 + span };
    at += span + g;
    return arc;
  });
}

/**
 * Legend rows under the dial: up to three spheres are listed in full; from four up the two largest
 * are listed and the rest fold into one "N more spheres" row with their total (study 210).
 */
export function dialLegend(parts: readonly DialPart[]): {
  rows: DialPart[];
  rest: { count: number; minutes: number; parts: DialPart[] } | null;
} {
  const shown = parts.filter((p) => p.minutes > 0).sort((a, b) => b.minutes - a.minutes);
  if (shown.length <= 3) return { rows: shown, rest: null };
  const restParts = shown.slice(2);
  return {
    rows: shown.slice(0, 2),
    rest: {
      count: restParts.length,
      minutes: restParts.reduce((sum, p) => sum + p.minutes, 0),
      parts: restParts,
    },
  };
}
