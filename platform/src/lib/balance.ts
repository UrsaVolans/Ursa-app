// Sphere balance calculations (#150): shared across sphere card, shares, rhythm, wheel, and sphere screen (#5).
// Concept: docs/design-spec.md (Sphere balance). Pure functions only: screens fetch
// records via the data layer (useCollection) and pass them here; tasks already carry sphereIds.
//
// What counts (general rules):
// - spheres belong to the task itself (task_spheres), not the project; a project task counts once;
// - every habit counts; inBalance: false is kept from earlier versions and leaves a habit out (#657);
// - count habits add 1 item per day when value > 0; timed habits also add minutes;
// - tasks and habits without a sphere map to row `none` in shares;
// - archived spheres keep a row in past periods and disappear in the current period.
import { addDays, type Day, dayOf, diffDays, today, weekStart } from "./dates";
import {
  habitOnDay,
  habitPlanOn,
  habitSlip,
  habitValue,
  type HabitMarkRecord,
  type HabitRecord,
} from "./habits";
import type { TimeEntry } from "./today-board";

/** Active day threshold: this many minutes on a sphere's tasks counts even without completion. */
export const ACTIVE_MINUTES = 15;

export const NO_SPHERE = "none";

export type BalanceTask = {
  id: string;
  status: string;
  date: Day | null;
  doneAt?: Date | string | null;
  deletedAt?: Date | string | null;
  sphereIds: readonly string[];
  /** Repeat (#84): when a rule exists, completed occurrences are taken from repeatDone rather than status. */
  repeat?: unknown;
  repeatDone?: readonly Day[] | null;
};

/** Habit; inBalance: false is kept from earlier versions. */
export type BalanceHabit = HabitRecord & { inBalance?: boolean | null };

export type BalanceSphere = {
  id: string;
  order?: number | null;
  archived?: boolean | null;
  deletedAt?: Date | string | null;
};

export type BalanceData = {
  tasks: readonly BalanceTask[];
  timeEntries: readonly TimeEntry[];
  habits: readonly BalanceHabit[];
  habitMarks: readonly HabitMarkRecord[];
  spheres: readonly BalanceSphere[];
  /** Ursa "today"; defaults to now. Overridden in tests. */
  today?: Day;
};

export type BalanceShare = {
  /** Sphere id, or `none` for tasks and habits without a sphere. */
  id: string;
  /** Minutes (a task in two spheres splits evenly, so fractional values occur). */
  time: number;
  /** Items: done tasks and marked habit days (fractional when split across spheres). */
  count: number;
  /** Integer percentage share; all rows sum to exactly 100. */
  share: number;
  /** Archived sphere — rendered muted (past periods only). */
  archived?: true;
};

// ---------- What counts and on which day ----------

/** Day a completed task counts toward: task date, or completion day for dateless tasks. */
export function taskDoneDay(t: Omit<BalanceTask, "sphereIds">): Day | null {
  if (t.deletedAt || t.status !== "done") return null;
  if (t.date) return t.date;
  return t.doneAt ? dayOf(t.doneAt) : null;
}

/**
 * All days a task counts toward (#337): repeating tasks credit each done occurrence on its day
 * regardless of series status; regular tasks credit a single day per taskDoneDay.
 */
export function taskDoneDays(t: Omit<BalanceTask, "sphereIds">): Day[] {
  if (t.deletedAt) return [];
  if (t.repeat && t.date) return [...new Set(t.repeatDone ?? [])];
  const d = taskDoneDay(t);
  return d ? [d] : [];
}

/** Every habit counts toward the balance, unless it was left out in an earlier version. */
export function habitInBalance(h: BalanceHabit): boolean {
  return !h.deletedAt && h.inBalance !== false;
}

type HabitDay = { minutes: number };

/**
 * Habit contribution for a day: null means nothing. "At least" credits when value > 0
 * (timed habits also credit minutes). "At most" credits every planned day within the limit;
 * no minutes are credited, since the time was spent on what is being limited.
 */
function habitDay(
  h: BalanceHabit,
  day: Day,
  marks: readonly HabitMarkRecord[],
  nowDay: Day,
): HabitDay | null {
  if (!habitOnDay(h, day, marks)) return null;
  const plan = habitPlanOn(h, day);
  if (plan.dir === "quit")
    return day <= nowDay && !habitSlip(marks, h.id, day) ? { minutes: 0 } : null;
  const value = habitValue(marks, h.id, day);
  if (value <= 0) return null;
  return { minutes: plan.kind === "time" ? value : 0 };
}

const daysBetween = (from: Day, to: Day): Day[] =>
  from > to ? [] : Array.from({ length: diffDays(from, to) + 1 }, (_, i) => addDays(from, i));

/** Marks indexed by habit id so habitOnDay does not scan unrelated habits. */
function marksByHabit(marks: readonly HabitMarkRecord[]) {
  const by = new Map<string, HabitMarkRecord[]>();
  for (const m of marks) {
    if (m.deletedAt) continue;
    const list = by.get(m.habitId);
    if (list) list.push(m);
    else by.set(m.habitId, [m]);
  }
  return by;
}

/** Single unit of activity: day, spheres, minutes, and item count. */
type Unit = { day: Day; sphereIds: readonly string[]; minutes: number; count: number };

/** All credited entries for days from…to — shared source for shares, rhythm, and active days. */
function units(from: Day, to: Day, data: BalanceData): Unit[] {
  const nowDay = data.today ?? today();
  const inRange = (d: Day) => d >= from && d <= to;
  const out: Unit[] = [];

  const tasks = new Map(data.tasks.filter((t) => !t.deletedAt).map((t) => [t.id, t]));
  for (const t of tasks.values()) {
    for (const d of taskDoneDays(t)) {
      if (inRange(d)) out.push({ day: d, sphereIds: t.sphereIds, minutes: 0, count: 1 });
    }
  }
  // Minutes come from time_entries by entry day (matching Day total). Archived tasks are ignored.
  for (const e of data.timeEntries) {
    if (e.deletedAt || e.minutes <= 0 || !inRange(e.day)) continue;
    const t = tasks.get(e.taskId);
    if (t) out.push({ day: e.day, sphereIds: t.sphereIds, minutes: e.minutes, count: 0 });
  }

  const marks = marksByHabit(data.habitMarks);
  for (const h of data.habits) {
    if (!habitInBalance(h)) continue;
    const own = marks.get(h.id) ?? [];
    // "At least": days with marks only; "At most": every day in range (a day without a mark is kept)
    const limit = h.dir === "quit" || h.pastPlans?.some((p) => p.dir === "quit");
    const days = limit ? daysBetween(from, to) : own.map((m) => m.day).filter(inRange);
    for (const d of new Set(days)) {
      const got = habitDay(h, d, own, nowDay);
      if (got) out.push({ day: d, sphereIds: h.sphereIds ?? [], minutes: got.minutes, count: 1 });
    }
  }
  return out;
}

// ---------- Active day and rhythm ----------

/** Active days of a sphere in a period: completed task, marked habit, or ≥ 15 task minutes. */
export function balanceActiveDays(sphereId: string, from: Day, to: Day, data: BalanceData): Day[] {
  const done = new Set<Day>();
  const minutes = new Map<Day, number>();
  for (const u of units(from, to, data)) {
    // A task in two spheres credits both in full.
    if (!u.sphereIds.includes(sphereId)) continue;
    if (u.count > 0) done.add(u.day);
    if (u.minutes > 0) minutes.set(u.day, (minutes.get(u.day) ?? 0) + u.minutes);
  }
  for (const [d, m] of minutes) if (m >= ACTIVE_MINUTES) done.add(d);
  return [...done].sort();
}

/** Whether a day is active for a sphere. */
export function balanceActiveDay(sphereId: string, day: Day, data: BalanceData): boolean {
  return balanceActiveDays(sphereId, day, day, data).length > 0;
}

/** Rhythm: count of active days for a sphere in a period. */
export function balanceRhythm(sphereId: string, from: Day, to: Day, data: BalanceData): number {
  return balanceActiveDays(sphereId, from, to, data).length;
}

/**
 * Sphere invested minutes by day (sphere screen, #5): minutes from its tasks and timed habits.
 * Multi-sphere tasks give full minutes to each sphere (same as active days). Omits zero-minute days.
 */
export function balanceMinutesByDay(
  sphereId: string,
  from: Day,
  to: Day,
  data: BalanceData,
): Map<Day, number> {
  const out = new Map<Day, number>();
  for (const u of units(from, to, data)) {
    if (u.minutes > 0 && u.sphereIds.includes(sphereId))
      out.set(u.day, (out.get(u.day) ?? 0) + u.minutes);
  }
  return out;
}

// ---------- Shares ----------

/** Integer percentages summing to 100 via largest-remainder rounding. */
function toPercents(values: readonly number[]): number[] {
  const sum = values.reduce((a, b) => a + b, 0);
  if (sum <= 0) return values.map(() => 0);
  const raw = values.map((v) => (v / sum) * 100);
  const out = raw.map(Math.floor);
  let left = 100 - out.reduce((a, b) => a + b, 0);
  const byRest = raw.map((r, i) => [r - Math.floor(r), i] as const).sort((a, b) => b[0] - a[0]);
  for (const [, i] of byRest) {
    if (left <= 0) break;
    out[i]! += 1;
    left -= 1;
  }
  return out;
}

/**
 * Period shares: per sphere minutes, items, and share = average of time share and item share.
 * Multi-sphere tasks split both minutes and item count in half. If a period lacks minutes or items,
 * shares use the available dimension. Ordered largest share first, with `none` last.
 */
export function balanceShares(from: Day, to: Day, data: BalanceData): BalanceShare[] {
  const nowDay = data.today ?? today();
  const current = to >= nowDay;
  const known = new Map(data.spheres.filter((s) => !s.deletedAt).map((s) => [s.id, s]));
  // Archived sphere in the current period behaves as absent: its share goes to the task's other spheres.
  const counted = (id: string) => {
    const s = known.get(id);
    return !!s && !(current && s.archived);
  };

  const rows = new Map<string, { time: number; count: number }>();
  for (const u of units(from, to, data)) {
    const ids = [...new Set(u.sphereIds)].filter(counted);
    const targets = ids.length ? ids : [NO_SPHERE];
    for (const id of targets) {
      const row = rows.get(id) ?? { time: 0, count: 0 };
      row.time += u.minutes / targets.length;
      row.count += u.count / targets.length;
      rows.set(id, row);
    }
  }

  const list = [...rows.entries()].map(([id, r]) => ({ id, ...r }));
  const time = list.reduce((a, r) => a + r.time, 0);
  const count = list.reduce((a, r) => a + r.count, 0);
  const parts = (r: { time: number; count: number }) => {
    const p: number[] = [];
    if (time > 0) p.push(r.time / time);
    if (count > 0) p.push(r.count / count);
    return p.length ? p.reduce((a, b) => a + b, 0) / p.length : 0;
  };
  const percents = toPercents(list.map(parts));
  const order = (id: string) => known.get(id)?.order ?? 0;

  return list
    .map((r, i): BalanceShare => {
      const archived = known.get(r.id)?.archived ? ({ archived: true } as const) : {};
      return { id: r.id, time: r.time, count: r.count, share: percents[i]!, ...archived };
    })
    .sort(
      (a, b) =>
        Number(a.id === NO_SPHERE) - Number(b.id === NO_SPHERE) ||
        b.share - a.share ||
        b.time - a.time ||
        order(a.id) - order(b.id),
    );
}

// ---------- Grown sphere ----------

function sphereMinutes(sphereId: string, from: Day, to: Day, data: BalanceData): number {
  let sum = 0;
  for (const u of units(from, to, data)) if (u.sphereIds.includes(sphereId)) sum += u.minutes;
  return sum;
}

/**
 * Sphere that grew most this week (wheel center): highest active-day gain over the previous week;
 * ties break by minute gain. If none grew, picks the most active days (then minutes). Null if no activity.
 * Weeks start on Monday; weekDay can be any day in that week.
 */
export function balanceGrown(weekDay: Day, data: BalanceData): string | null {
  const mon = weekStart(weekDay);
  const sun = addDays(mon, 6);
  const prevMon = addDays(mon, -7);
  const prevSun = addDays(mon, -1);

  const spheres = data.spheres
    .filter((s) => !s.deletedAt && !s.archived)
    .slice()
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  const stats = spheres.map((s) => {
    const days = balanceRhythm(s.id, mon, sun, data);
    const minutes = sphereMinutes(s.id, mon, sun, data);
    return {
      id: s.id,
      days,
      minutes,
      dayGain: days - balanceRhythm(s.id, prevMon, prevSun, data),
      minuteGain: minutes - sphereMinutes(s.id, prevMon, prevSun, data),
    };
  });

  const best = <T>(list: T[], ...keys: ((x: T) => number)[]): T | undefined =>
    list.reduce<T | undefined>((top, x) => {
      if (!top) return x;
      for (const key of keys) {
        if (key(x) !== key(top)) return key(x) > key(top) ? x : top;
      }
      return top; // exact tie — keep earlier in sphere order
    }, undefined);

  const grown = stats.filter((s) => s.dayGain > 0);
  if (grown.length) {
    return best(
      grown,
      (s) => s.dayGain,
      (s) => s.minuteGain,
    )!.id;
  }
  const active = stats.filter((s) => s.days > 0);
  return (
    best(
      active,
      (s) => s.days,
      (s) => s.minutes,
    )?.id ?? null
  );
}
