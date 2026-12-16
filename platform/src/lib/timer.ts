// Timer for tasks and timed habits (Variant 2, product-spec: "remember the counter is running").
// Single global timer. Uses wall clock (Date.now) so it survives route changes, reloads,
// and closed tabs via device localStorage. Pure logic only; UI pill lives in components/shell/timer.
import type { Day } from "./dates";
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
};

export function startTimer(item: TimerItem, now: number): TimerState {
  return { ...item, runningSince: now, accMs: 0 };
}

export function elapsedMs(s: TimerState, now: number): number {
  return s.accMs + (s.runningSince === null ? 0 : Math.max(0, now - s.runningSince));
}

export function pauseTimer(s: TimerState, now: number): TimerState {
  if (s.runningSince === null) return s;
  return { ...s, accMs: elapsedMs(s, now), runningSince: null };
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
    };
  } catch {
    return null;
  }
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
