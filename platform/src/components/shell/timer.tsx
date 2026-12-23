// Task and timed-habit timer (#521, studies 151 A, 152, #603):
// Supports independent parallel task/habit timers. ▶ in idle row collapses to a compact pulsing
// dot + elapsed time badge while active; Pause/Resume, Stop & save, and quick-complete (✓) live
// in the floating pill above the bottom bar across all screens (no count badges on the pill).
// State persists in localStorage (lib/timer.ts) across navigation and reloads.
import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useEffect, useState, useSyncExternalStore } from "react";
import { Icon } from "~/components/icons/icon";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "~/components/ui/menu";
import { toast } from "~/components/ui/toast";
import { setTaskSpent } from "~/data/today-data";
import { dayTimeQuery } from "~/data/use-today-board";
import { collectionQuery, useRecords } from "~/data/use-data";
import { today } from "~/lib/dates";
import { fmtMin } from "~/lib/format";
import { habitMarkId, markPatch } from "~/lib/habits";
import { spentAfter } from "~/lib/task-save";
import {
  EMPTY_POOL,
  TIMER_KEY,
  type TimerItem,
  type TimerPool,
  type TimerState,
  clockText,
  completeTimedTaskPatch,
  elapsedMs,
  focusInPool,
  focusedTimer,
  leftMs,
  minutesToRecord,
  parseTimerPool,
  removeFromPool,
  timerKey,
  timerProgress,
  timerSegments,
  toggleInPool,
} from "~/lib/timer";
import { cn } from "~/lib/utils";

// ── Shared state: parallel timer pool per browser, synced across tabs via storage ──

let pool: TimerPool = EMPTY_POOL;
let loaded = false;
const listeners = new Set<() => void>();

function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try {
    pool = parseTimerPool(localStorage.getItem(TIMER_KEY));
  } catch {
    pool = EMPTY_POOL;
  }
  window.addEventListener("storage", (e) => {
    if (e.key !== TIMER_KEY) return;
    pool = parseTimerPool(e.newValue);
    emit();
  });
}

function emit() {
  if (typeof document !== "undefined") {
    if (pool.sessions.length > 0) document.documentElement.dataset.timing = "";
    else delete document.documentElement.dataset.timing;
  }
  for (const l of listeners) l();
}

function setPool(next: TimerPool) {
  pool = next;
  try {
    if (next.sessions.length === 0) localStorage.removeItem(TIMER_KEY);
    else if (next.sessions.length === 1) {
      localStorage.setItem(TIMER_KEY, JSON.stringify(next.sessions[0]));
    } else {
      localStorage.setItem(TIMER_KEY, JSON.stringify(next));
    }
  } catch {
    // Private browsing mode: timers still live for the current tab session
  }
  emit();
}

const subscribe = (l: () => void) => {
  load();
  listeners.add(l);
  return () => listeners.delete(l);
};

/** Full parallel timer pool (empty during SSR). */
export function useTimerPool(): TimerPool {
  return useSyncExternalStore(
    subscribe,
    () => (load(), pool),
    () => EMPTY_POOL,
  );
}

/** Currently focused (last-touched) running/paused timer (none during SSR). */
export function useTimer(): TimerState | null {
  return focusedTimer(useTimerPool());
}

/** Clock ticker updating while any relevant timer is actively running. */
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
    at = Date.now(),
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
          data: {
            taskId: s.id,
            day: s.day,
            minutes: spentAfter(cur, min),
            segments: timerSegments(s, at),
          },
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

  const stop = async (target?: TimerState) => {
    const s = target ?? focusedTimer(pool);
    if (!s) return;
    const at = Date.now();
    setPool(removeFromPool(pool, timerKey(s)));
    await record(s, elapsedMs(s, at), false, at);
  };

  return {
    /** Row ▶ action: pause/resume this item, or start it in parallel without stopping others (study 152). */
    toggle: async (item: TimerItem) => {
      const now = Date.now();
      const key = timerKey(item);
      const existed = pool.sessions.some((s) => timerKey(s) === key);
      if (!existed && item.kind === "habit") askNotify();
      setPool(toggleInPool(pool, item, now));
      if (!existed) toast(`Timer: ${item.title || "Untitled"}`);
    },
    pauseResume: (target?: TimerState) => {
      const s = target ?? focusedTimer(pool);
      if (!s) return;
      setPool(toggleInPool(pool, s, Date.now()));
    },
    focus: (key: string) => {
      setPool(focusInPool(pool, key, Date.now()));
    },
    stop,
    /** Quick-complete from floating pill: stop focused timer, log elapsed minutes, and mark task done. */
    complete: async () => {
      const s = focusedTimer(pool);
      if (!s || s.kind !== "task") return;
      const at = Date.now();
      setPool(removeFromPool(pool, timerKey(s)));
      const recorded = await record(s, elapsedMs(s, at), true, at);
      try {
        const list = await qc.fetchQuery(collectionQuery("tasks"));
        const task = list.find((t) => t.id === s.id && !t.deletedAt);
        if (task) {
          const patch = completeTimedTaskPatch(task, s.day, today(), new Date());
          if (patch) tasks.save({ id: task.id, ...patch });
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
      setPool(removeFromPool(pool, timerKey(s)));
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

/** ▶ trigger on open tasks and timed habits; when active, a compact glowing badge whose tap pauses or resumes (#521, #603). */
export function RowTimerButton({ item, className }: { item: TimerItem; className?: string }) {
  const timerPool = useTimerPool();
  const { toggle } = useTimerControls();
  const key = timerKey(item);
  const s = timerPool.sessions.find((x) => timerKey(x) === key) ?? null;
  const running = !!s && s.runningSince !== null;
  const now = useNow(running);
  const stop = (e: { stopPropagation: () => void }) => e.stopPropagation();

  if (s) {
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
  const timerPool = useTimerPool();
  const s = focusedTimer(timerPool);
  const { pauseResume, stop, complete, finish, focus } = useTimerControls();
  const navigate = useNavigate();
  const anyRunning = timerPool.sessions.some((x) => x.runningSince !== null);
  const running = !!s && s.runningSince !== null;
  const now = useNow(anyRunning);

  // Auto-finish any running habit timer in the pool that reached its daily goal.
  const finishedHabit = timerPool.sessions.find((x) => {
    const rem = leftMs(x, now);
    return rem !== null && rem <= 0;
  });

  useEffect(() => {
    if (finishedHabit) void finish(finishedHabit);
  }, [finishedHabit, finish]);

  // Flag <html> for bottom spacing so toasts clear the pill (including on initial mount)
  useEffect(() => {
    if (s) document.documentElement.dataset.timing = "";
    else delete document.documentElement.dataset.timing;
  }, [s]);

  if (!s) return null;
  const left = leftMs(s, now);
  const clock = clockText(left ?? elapsedMs(s, now));
  const sub = s.kind === "habit" ? "left to goal" : running ? "running" : "paused";
  const p = timerProgress(s, now);
  const multi = timerPool.sessions.length > 1;

  const titleButton = (
    <button
      type="button"
      data-slot="timer-go"
      aria-label={multi ? `Switch timer: ${s.title}` : `Open Today: ${s.title}`}
      onClick={multi ? undefined : () => void navigate({ to: "/" })}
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
  );

  return (
    <div
      data-slot="timer-pill"
      data-state={running ? "running" : "paused"}
      role="region"
      aria-label="Timer"
      className="glass-pop"
      style={{ ["--tc" as string]: s.color || "var(--accent)" }}
    >
      {multi ? (
        <Menu>
          <MenuTrigger asChild>{titleButton}</MenuTrigger>
          <MenuContent label="Active timers" size="s" align="start">
            {timerPool.sessions.map((item) => {
              const k = timerKey(item);
              const itemLeft = leftMs(item, now);
              const itemClock = clockText(itemLeft ?? elapsedMs(item, now));
              const isFocused = k === timerKey(s);
              return (
                <MenuItem key={k} onSelect={() => focus(k)}>
                  <span className="flex-1 truncate">{item.title || "Untitled"}</span>
                  <small className="text-small text-ink3">
                    {itemClock} {item.runningSince === null ? "· paused" : ""}
                  </small>
                  {isFocused ? <Icon name="check" size={14} stroke={2.4} /> : null}
                </MenuItem>
              );
            })}
            <MenuItem onSelect={() => void navigate({ to: "/" })}>
              <span>Open Today</span>
            </MenuItem>
          </MenuContent>
        </Menu>
      ) : (
        titleButton
      )}
      <div data-slot="timer-acts">
        <button
          type="button"
          data-slot="timer-btn"
          aria-label={running ? "Pause" : "Resume"}
          onClick={() => pauseResume(s)}
        >
          <Icon name={running ? "pause" : "play"} size={18} stroke={2.2} />
        </button>
        <button
          type="button"
          data-slot="timer-btn"
          aria-label="Stop and save"
          onClick={() => void stop(s)}
        >
          <Icon name="stop" size={16} stroke={2.2} />
        </button>
        {s.kind === "task" ? (
          <button
            type="button"
            data-slot="timer-btn"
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
