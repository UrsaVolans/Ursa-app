// Task and timed-habit timer: ▶ in idle row collapses to a compact pulsing dot + elapsed time
// badge while active; Pause/Resume, Stop & save, and quick-complete (✓) live in the floating
// pill above the bottom bar across all screens.
// State persists in localStorage (lib/timer.ts) across navigation and reloads.
import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useEffect, useState, useSyncExternalStore } from "react";
import { Icon } from "~/components/icons/icon";
import { toast } from "~/components/ui/toast";
import { setTaskSpent } from "~/data/today-data";
import { dayTimeQuery } from "~/data/use-today-board";
import { collectionQuery, useRecords } from "~/data/use-data";
import { today } from "~/lib/dates";
import { fmtMin } from "~/lib/format";
import { habitMarkId, markPatch } from "~/lib/habits";
import { spentAfter } from "~/lib/task-save";
import {
  clockText,
  completeTimedTaskPatch,
  elapsedMs,
  leftMs,
  minutesToRecord,
  parseTimer,
  pauseTimer,
  resumeTimer,
  startTimer,
  TIMER_KEY,
  type TimerItem,
  timerProgress,
  type TimerState,
} from "~/lib/timer";
import { cn } from "~/lib/utils";

// ── Shared state: single timer per browser, synced across tabs via storage ──

let state: TimerState | null = null;
let loaded = false;
const listeners = new Set<() => void>();

function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try {
    state = parseTimer(localStorage.getItem(TIMER_KEY));
  } catch {
    state = null;
  }
  window.addEventListener("storage", (e) => {
    if (e.key !== TIMER_KEY) return;
    state = parseTimer(e.newValue);
    emit();
  });
}

function emit() {
  if (typeof document !== "undefined") {
    if (state) document.documentElement.dataset.timing = "";
    else delete document.documentElement.dataset.timing;
  }
  for (const l of listeners) l();
}

function setState(next: TimerState | null) {
  state = next;
  try {
    if (next) localStorage.setItem(TIMER_KEY, JSON.stringify(next));
    else localStorage.removeItem(TIMER_KEY);
  } catch {
    // Private browsing mode: timer still lives for the current tab session
  }
  emit();
}

const subscribe = (l: () => void) => {
  load();
  listeners.add(l);
  return () => listeners.delete(l);
};

/** Current running/paused timer (none during SSR). */
export function useTimer(): TimerState | null {
  return useSyncExternalStore(
    subscribe,
    () => (load(), state),
    () => null,
  );
}

/** Clock ticker updating while the timer is actively running. */
function useNow(running: boolean): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!running) return;
    const t = window.setInterval(() => setNow(Date.now()), 500);
    return () => window.clearInterval(t);
  }, [running]);
  return now;
}

// ── Minute logging ──

function useRecorder() {
  const qc = useQueryClient();
  const marks = useRecords("habitMarks");

  return async (
    s: TimerState,
    ms: number,
    quiet = false,
  ): Promise<{ ok: boolean; min: number }> => {
    const min = minutesToRecord(ms);
    if (!min) {
      if (!quiet) toast("Under 5 seconds — not recorded");
      return { ok: true, min: 0 };
    }
    try {
      if (s.kind === "task") {
        const entries = await qc.fetchQuery({ ...dayTimeQuery(s.day), staleTime: 0 });
        const cur = entries.find((e) => e.taskId === s.id && !e.deletedAt)?.minutes ?? 0;
        await setTaskSpent({
          data: { taskId: s.id, day: s.day, minutes: spentAfter(cur, min) },
        });
        await Promise.all([
          qc.invalidateQueries({ queryKey: dayTimeQuery(s.day).queryKey }),
          qc.invalidateQueries({ queryKey: ["time-range"] }),
          qc.invalidateQueries({ queryKey: ["project-time"] }),
        ]);
      } else {
        const [habits, list] = await Promise.all([
          qc.fetchQuery(collectionQuery("habits")),
          qc.fetchQuery(collectionQuery("habitMarks")),
        ]);
        const h = habits.find((x) => x.id === s.id);
        if (!h) return { ok: false, min: 0 };
        const id = habitMarkId(s.id, s.day);
        const cur = list.find((m) => m.id === id && !m.deletedAt)?.value ?? 0;
        marks.save({ id, habitId: s.id, day: s.day, ...markPatch(h, cur + min) });
      }
      if (!quiet) toast(`${s.title || "Timer"}: logged +${fmtMin(min)}`);
      return { ok: true, min };
    } catch (e) {
      console.error(e);
      toast("Could not log timer time");
      return { ok: false, min: 0 };
    }
  };
}

/** Timer actions shared between row buttons and floating pill. */
export function useTimerControls() {
  const qc = useQueryClient();
  const tasks = useRecords("tasks");
  const record = useRecorder();
  const stop = async () => {
    const s = state;
    if (!s) return;
    const ms = elapsedMs(s, Date.now());
    setState(null);
    await record(s, ms);
  };
  return {
    /** Row ▶ action: pause/resume active item, or record previous timer before starting new one. */
    toggle: async (item: TimerItem) => {
      const now = Date.now();
      if (state && state.kind === item.kind && state.id === item.id) {
        setState(state.runningSince === null ? resumeTimer(state, now) : pauseTimer(state, now));
        return;
      }
      if (state) await stop();
      if (item.kind === "habit") askNotify();
      setState(startTimer(item, now));
      toast(`Timer: ${item.title || "Untitled"}`);
    },
    pauseResume: () => {
      if (!state) return;
      const now = Date.now();
      setState(state.runningSince === null ? resumeTimer(state, now) : pauseTimer(state, now));
    },
    stop,
    /** Quick-complete from floating pill: stop timer, log elapsed minutes, and mark task done. */
    complete: async () => {
      const s = state;
      if (!s || s.kind !== "task") return;
      const ms = elapsedMs(s, Date.now());
      setState(null);
      const recorded = await record(s, ms, true);
      try {
        const list = await qc.fetchQuery(collectionQuery("tasks"));
        const task = list.find((t) => t.id === s.id && !t.deletedAt);
        if (task) {
          const patch = completeTimedTaskPatch(task, s.day, today(), new Date());
          if (patch) {
            if (!tasks.cloud.ok) {
              tasks.save({ id: task.id, ...patch });
              return;
            }
            tasks.save({ id: task.id, ...patch });
          }
        }
        const name = s.title || "Task";
        if (recorded.ok) {
          toast(recorded.min > 0 ? `${name}: done · +${fmtMin(recorded.min)}` : `${name}: done`);
        }
      } catch (e) {
        console.error(e);
        toast("Could not complete task");
      }
    },
    /** Habit goal reached: record exact remaining minutes to target and notify. */
    finish: async (s: TimerState) => {
      setState(null);
      await record(s, (s.leftMin ?? 0) * 60_000, true);
      notifyGoal(s);
    },
  };
}

// ── Goal completion alerts ──

function askNotify() {
  try {
    if (typeof Notification !== "undefined" && Notification.permission === "default") {
      void Notification.requestPermission();
    }
  } catch {
    // Safe to ignore: toast and vibration remain as fallback
  }
}

function notifyGoal(s: TimerState) {
  const text = `${s.title || "Habit"}: today's goal reached ✓`;
  toast(text);
  try {
    navigator.vibrate?.([20, 60, 20]);
  } catch {
    // Vibration unavailable
  }
  try {
    if (typeof Notification !== "undefined" && Notification.permission === "granted") {
      new Notification("Ursa", { body: text, tag: "ursa-timer" });
    }
  } catch {
    // Outside Home Screen installation, iOS omits Notifications — toast suffices
  }
}

// ── Row button ──

/** ▶ trigger on open tasks and timed habits; when active, a compact glowing badge whose tap pauses or resumes (#521). */
export function RowTimerButton({ item, className }: { item: TimerItem; className?: string }) {
  const s = useTimer();
  const { toggle } = useTimerControls();
  const mine = !!s && s.kind === item.kind && s.id === item.id;
  const running = mine && s.runningSince !== null;
  const now = useNow(running);
  const stop = (e: { stopPropagation: () => void }) => e.stopPropagation();

  if (mine) {
    const clock = clockText(s.kind === "habit" ? (leftMs(s, now) ?? 0) : elapsedMs(s, now));
    return (
      <button
        type="button"
        data-slot="row-timer"
        data-state={running ? "running" : "paused"}
        aria-label={running ? `Pause timer: ${clock}` : `Resume timer: ${clock}`}
        className={className}
        style={{ ["--tc" as string]: s.color || "var(--accent)" }}
        onClick={(e) => {
          e.stopPropagation();
          void toggle(item);
        }}
        onPointerDown={stop}
        onKeyDown={stop}
      >
        <span data-slot="row-timer-icon" aria-hidden="true">
          <Icon name={running ? "pause" : "play"} size={14} stroke={2.4} />
        </span>
        <span data-slot="row-timer-clock">{clock}</span>
      </button>
    );
  }

  return (
    <button
      type="button"
      data-slot="row-timer"
      data-state="idle"
      aria-label={`Timer: ${item.title || "Untitled"}`}
      className={cn("glass", className)}
      onClick={(e) => {
        e.stopPropagation();
        void toggle(item);
      }}
      onPointerDown={stop}
      onKeyDown={stop}
    >
      <Icon name="play" size={16} stroke={2.2} />
    </button>
  );
}

// ── Floating pill above bottom bar ──

const RING = 2 * Math.PI * 15;

export function TimerPill() {
  const s = useTimer();
  const { pauseResume, stop, complete, finish } = useTimerControls();
  const navigate = useNavigate();
  const running = !!s && s.runningSince !== null;
  const now = useNow(running);
  const left = s ? leftMs(s, now) : null;
  const goalReached = !!s && left !== null && left <= 0;

  useEffect(() => {
    // finish clears the timer immediately so this will not fire twice
    if (s && goalReached) void finish(s);
  }, [goalReached, s, finish]);

  // Flag <html> for bottom spacing so toasts clear the pill (including on initial mount)
  useEffect(() => {
    if (s) document.documentElement.dataset.timing = "";
    else delete document.documentElement.dataset.timing;
  }, [s]);

  if (!s) return null;
  const clock = clockText(left ?? elapsedMs(s, now));
  const sub = s.kind === "habit" ? "left to goal" : running ? "running" : "paused";
  const p = timerProgress(s, now);

  return (
    <div
      data-slot="timer-pill"
      data-state={running ? "running" : "paused"}
      role="region"
      aria-label="Timer"
      className="glass-pop"
      style={{ ["--tc" as string]: s.color || "var(--accent)" }}
    >
      <button
        type="button"
        data-slot="timer-go"
        aria-label={`Open Today: ${s.title}`}
        onClick={() => void navigate({ to: "/" })}
      >
        <svg data-slot="timer-ring" viewBox="0 0 36 36" aria-hidden="true">
          <circle cx="18" cy="18" r="15" />
          <circle cx="18" cy="18" r="15" strokeDasharray={`${(p * RING).toFixed(1)} ${RING}`} />
        </svg>
        <span data-slot="timer-text">
          <b>{s.title || "Untitled"}</b>
          <small data-slot="timer-sub">
            <span data-slot="timer-clock" aria-live="off">
              {clock}
            </span>
            <span aria-hidden="true">·</span>
            <span>{sub}</span>
          </small>
        </span>
      </button>
      <div data-slot="timer-acts">
        <button
          type="button"
          data-slot="timer-btn"
          aria-label={running ? "Pause" : "Resume"}
          onClick={pauseResume}
        >
          <Icon name={running ? "pause" : "play"} size={18} stroke={2.2} />
        </button>
        <button
          type="button"
          data-slot="timer-btn"
          aria-label="Stop and save"
          onClick={() => void stop()}
        >
          <Icon name="stop" size={16} stroke={2.2} />
        </button>
        {s.kind === "task" ? (
          <button
            type="button"
            data-slot="timer-btn"
            data-kind="complete"
            aria-label="Complete task"
            onClick={() => void complete()}
          >
            <Icon name="check" size={18} stroke={2.4} />
          </button>
        ) : null}
      </div>
    </div>
  );
}
