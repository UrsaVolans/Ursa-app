// Сводка дня в шторке «Сегодня» (Variant 2): серия и «сделано за неделю» по настоящим данным.
// Кольца «Дела» и «Привычки» считает экран по тем же правилам, что счётчики частей дня;
// баланс сфер за день — balanceShares из lib/balance.ts.
import { type BalanceTask, taskDoneDays } from "./balance";
import { addDays, type Day, weekStart } from "./dates";
import type { HabitMarkRecord } from "./habits";

export type SummaryHabit = { id: string; dir: string; deletedAt?: Date | string | null };

/** Дни, когда что-то сделано: дело (и раз повтора) или отметка привычки «создать» больше нуля. */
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
 * Серия: дни подряд с чем-то сделанным, по день `day` включительно. Сегодня, пока ничего
 * не сделано, серию не рвёт (считаем со вчера). best — самая длинная серия за всё время.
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

/** Сколько сделано по дням недели дня `day` (пн…вс): дела и отметки привычек «создать». */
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

// ---------- Шторка: пружина и «резинка» (как в прототипе «шторка со сводкой дня») ----------

/** Тянут дальше края — сопротивление растёт (резинка). */
export function rubber(raw: number, max: number): number {
  const rb = (x: number, d: number) => (1 - 1 / ((x * 0.55) / d + 1)) * d;
  if (max <= 0) return 0;
  if (raw > max) return max + rb(raw - max, max * 0.6);
  if (raw < 0) return -rb(-raw, max * 0.25);
  return raw;
}

/** Куда доехать после отпускания: с учётом скорости броска (px/с). */
export function settleTarget(y: number, velocity: number, max: number): number {
  return y + velocity * 0.2 > max / 2 ? max : 0;
}

/** Один шаг пружины (полузатухающей), dt в секундах. */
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

// ---------- Этап 2: чей жест на панели «Сегодня» — шторки или прокрутки списка ----------

/** Что было при касании: сводка открыта, список у самого верха, палец на ручке или фильтре. */
export type PullStart = { open: boolean; atTop: boolean; zone: boolean };

/**
 * Решение по первым пикселям: «wait» — палец ещё не сдвинулся дальше slop; «pull» — тянем
 * шторку; «pass» — не наш жест (прокрутка списка или свайп вбок). Открытую сводку двигает
 * любой вертикальный жест; закрытую — только вниз и только с фильтра или со списка у верха.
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
 * Скорость автопрокрутки списка (px/с), пока дело тащат у края: у верхнего края — вверх
 * (минус), у нижнего — вниз; чем ближе к краю, тем быстрее. Вне полос у краёв — 0.
 */
export function edgeSpeed(y: number, top: number, bottom: number, edge: number, max: number) {
  if (bottom - top < edge * 2) return 0;
  if (y < top + edge) return -max * Math.min(1, (top + edge - y) / edge);
  if (y > bottom - edge) return max * Math.min(1, (y - (bottom - edge)) / edge);
  return 0;
}
