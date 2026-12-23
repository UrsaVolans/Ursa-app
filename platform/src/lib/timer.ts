// Timer for tasks and timed habits (Variant 2, product-spec: "remember the counter is running").
// Single global timer. Uses wall clock (Date.now) so it survives route changes, reloads,
// and closed tabs via device localStorage. Pure logic only; UI pill lives in components/shell/timer.
import type { Day } from "./dates";
import { cleanSegments, MAX_SEGMENTS, type TimeSegment } from "./parallel-time";
import { type RepeatRule, seriesOver, toggleDay } from "./repeat";

export const TIMER_KEY = "lifeapp.timer";

/** Shorter runs are ignored on stop (accidental tap). */
export const MIN_RECORD_MS = 5_000;

export type TimerItem = {
  kind: "task" | "habit";
  id: string;
  title: string;
  /** Sphere or habit color — used for the dot in the pill */
  color: string;
  /** Day to credit the logged minutes (start day) */
  day: Day;
  /** Habit: minutes remaining toward goal when started */
  leftMin?: number;
};

export type TimerState = TimerItem & {
  /** Timestamp when the current segment started; null when paused */
  runningSince: number | null;
  /** Accumulated duration prior to the current segment, ms */
  accMs: number;
  /** Finished running stretches, [startMs, endMs] (#618) */
  segs?: TimeSegment[];
  /** Most recent user interaction timestamp (drives floating panel selection in parallel mode, #603). */
  touchedAt?: number;
};

export type TimerPool = {
  sessions: TimerState[];
  focusedKey: string | null;
};

export const EMPTY_POOL: TimerPool = { sessions: [], focusedKey: null };

export function timerKey(item: Pick<TimerItem, "kind" | "id">): string {
  return `${item.kind}:${item.id}`;
}

export function startTimer(item: TimerItem, now: number): TimerState {
  return { ...item, runningSince: now, accMs: 0, touchedAt: now };
}

export function elapsedMs(s: TimerState, now: number): number {
  return s.accMs + (s.runningSince === null ? 0 : Math.max(0, now - s.runningSince));
}

export function pauseTimer(s: TimerState, now: number): TimerState {
  if (s.runningSince === null) return s;
  return { ...s, accMs: elapsedMs(s, now), segs: timerSegments(s, now), runningSince: null };
}

/** All running stretches up to `now`, pauses left out. */
export function timerSegments(s: TimerState, now: number): TimeSegment[] {
  const segs = s.segs ?? [];
  if (s.runningSince === null || now <= s.runningSince) return segs;
  return [...segs, [s.runningSince, now] satisfies TimeSegment].slice(-MAX_SEGMENTS);
}

export function resumeTimer(s: TimerState, now: number): TimerState {
  if (s.runningSince !== null) return s;
  return { ...s, runningSince: now };
}

/** Habit: ms remaining toward goal (clamped at 0); null for tasks. */
export function leftMs(s: TimerState, now: number): number | null {
  if (s.kind !== "habit" || s.leftMin === undefined) return null;
  return Math.max(0, s.leftMin * 60_000 - elapsedMs(s, now));
}

/** Minutes to record: 0 if under 5 seconds, otherwise rounded with a 1-minute minimum. */
export function minutesToRecord(ms: number): number {
  if (ms < MIN_RECORD_MS) return 0;
  return Math.max(1, Math.round(ms / 60_000));
}

/** Ring fill fraction in the pill: goal progress for habits, minute second-hand for tasks. */
export function timerProgress(s: TimerState, now: number): number {
  const ms = elapsedMs(s, now);
  if (s.kind === "habit" && s.leftMin) return Math.min(1, ms / (s.leftMin * 60_000));
  return (ms % 60_000) / 60_000;
}

/** «4:05», «12:00», «1:02:03». */
export function clockText(ms: number): string {
  const total = Math.floor(Math.max(0, ms) / 1000);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const sec = String(total % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${sec}` : `${m}:${sec}`;
}

/** Read from localStorage: invalid or mismatched state returns null. */
export function parseTimer(raw: string | null | undefined): TimerState | null {
  if (!raw) return null;
  try {
    const o = JSON.parse(raw) as Partial<TimerState>;
    if (
      (o.kind !== "task" && o.kind !== "habit") ||
      typeof o.id !== "string" ||
      !o.id ||
      typeof o.day !== "string" ||
      typeof o.accMs !== "number" ||
      !(o.runningSince === null || typeof o.runningSince === "number")
    ) {
      return null;
    }
    return {
      kind: o.kind,
      id: o.id,
      title: typeof o.title === "string" ? o.title : "",
      color: typeof o.color === "string" ? o.color : "",
      day: o.day as Day,
      leftMin: typeof o.leftMin === "number" ? o.leftMin : undefined,
      runningSince: o.runningSince,
      accMs: Math.max(0, o.accMs),
      segs: cleanSegments(o.segs) ?? undefined,
      touchedAt: typeof o.touchedAt === "number" ? o.touchedAt : undefined,
    };
  } catch {
    return null;
  }
}

/**
 * Parse a TimerPool from localStorage; accepts both the new `{ sessions, focusedKey }` format
 * and legacy single-TimerState JSON so existing active timers migrate cleanly (#603).
 */
export function parseTimerPool(raw: string | null | undefined): TimerPool {
  if (!raw) return EMPTY_POOL;
  try {
    const parsed = JSON.parse(raw) as Partial<TimerPool> & Partial<TimerState>;
    if (Array.isArray(parsed.sessions)) {
      const sessions = parsed.sessions
        .map((s) => parseTimer(JSON.stringify(s)))
        .filter((s): s is TimerState => s !== null);
      if (!sessions.length) return EMPTY_POOL;
      const focusedKey =
        typeof parsed.focusedKey === "string" &&
        sessions.some((s) => timerKey(s) === parsed.focusedKey)
          ? parsed.focusedKey
          : timerKey(sessions[sessions.length - 1]!);
      return { sessions, focusedKey };
    }
    const legacy = parseTimer(raw);
    return legacy ? { sessions: [legacy], focusedKey: timerKey(legacy) } : EMPTY_POOL;
  } catch {
    return EMPTY_POOL;
  }
}

/** Focused (last-touched) timer shown on the floating panel, or null when pool is empty. */
export function focusedTimer(pool: TimerPool): TimerState | null {
  if (!pool.sessions.length) return null;
  if (pool.focusedKey) {
    const match = pool.sessions.find((s) => timerKey(s) === pool.focusedKey);
    if (match) return match;
  }
  return pool.sessions[pool.sessions.length - 1] ?? null;
}

/** Start a new timer in parallel (or toggle pause/resume if already in the pool), focusing it (study 152). */
export function toggleInPool(pool: TimerPool, item: TimerItem, now: number): TimerPool {
  const key = timerKey(item);
  const existing = pool.sessions.find((s) => timerKey(s) === key);
  if (existing) {
    const updated: TimerState = {
      ...(existing.runningSince === null ? resumeTimer(existing, now) : pauseTimer(existing, now)),
      touchedAt: now,
    };
    return {
      sessions: pool.sessions.map((s) => (timerKey(s) === key ? updated : s)),
      focusedKey: key,
    };
  }
  return {
    sessions: [...pool.sessions, startTimer(item, now)],
    focusedKey: key,
  };
}

/** Focus another active or paused timer on the floating panel without altering running states. */
export function focusInPool(pool: TimerPool, key: string, now: number): TimerPool {
  if (!pool.sessions.some((s) => timerKey(s) === key)) return pool;
  return {
    sessions: pool.sessions.map((s) => (timerKey(s) === key ? { ...s, touchedAt: now } : s)),
    focusedKey: key,
  };
}

/**
 * Remove a stopped/completed timer from the pool and select the next focused timer (study 152):
 * most recently touched remaining running timer, falling back to most recently touched paused timer.
 */
export function removeFromPool(pool: TimerPool, key: string): TimerPool {
  const remaining = pool.sessions.filter((s) => timerKey(s) !== key);
  if (!remaining.length) return EMPTY_POOL;
  const byRecency = (a: TimerState, b: TimerState) => (b.touchedAt ?? 0) - (a.touchedAt ?? 0);
  const running = remaining.filter((s) => s.runningSince !== null).sort(byRecency);
  const next = running[0] ?? [...remaining].sort(byRecency)[0]!;
  return { sessions: remaining, focusedKey: timerKey(next) };
}

/** Minimal task fields needed to build a completion patch from the floating timer pill. */
export type CompletableTask = {
  date: Day | null;
  status: string;
  doneAt: Date | null;
  repeat?: RepeatRule | null;
  repeatDone?: readonly Day[] | null;
};

export type CompleteTaskPatch = {
  status: "open" | "done";
  doneAt: Date | null;
  repeatDone?: Day[];
};

/**
 * Build an idempotent patch marking a task (or its repeating occurrence on `day`) done
 * when completing directly from the floating timer pill. Returns null if already done.
 */
export function completeTimedTaskPatch(
  task: CompletableTask,
  day: Day,
  nowDay: Day,
  at: Date,
): CompleteTaskPatch | null {
  if (task.repeat) {
    if (task.repeatDone?.includes(day)) return null;
    const repeatDone = toggleDay(task.repeatDone, day);
    const over = seriesOver({ date: task.date, repeat: task.repeat, repeatDone }, nowDay);
    return {
      repeatDone,
      status: over ? "done" : "open",
      doneAt: over ? (task.doneAt ?? at) : null,
    };
  }
  if (task.status === "done") return null;
  return { status: "done", doneAt: at };
}
