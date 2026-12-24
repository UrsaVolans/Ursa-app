// Timers of tasks and timed habits (#521, #603, #655). Every task can have its own. The triangle of
// a row becomes a small pill with the running time; the floating panel above the bottom bar shows
// the timer touched last with Pause, Stop and "done", on every screen.
// State persists in localStorage (lib/timer.ts) across navigation and reloads.
import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useEffect, useState, useSyncExternalStore } from "react";
import { Icon } from "~/components/icons/icon";
import { Sheet } from "~/components/ui/sheet";
import { toast } from "~/components/ui/toast";
import { setTaskSpent } from "~/data/today-data";
import { dayTimeQuery } from "~/data/use-today-board";
import { collectionQuery, useRecords } from "~/data/use-data";
import { today } from "~/lib/dates";
import { habitMarkId, habitPlanOn, markPatch } from "~/lib/habits";
import { showToday } from "~/lib/show-today";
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
  timerSegments,
  toggleInPool,
} from "~/lib/timer";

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
        marks.save({
          id,
          habitId: s.id,
          day: s.day,
          ...markPatch(habitPlanOn(h, s.day), cur + min),
        });
      }
      if (!quiet) toast(s.kind === "task" ? "Time saved · Task still open" : "Time saved");
      return { ok: true, min };
    } catch (e) {
      console.error(e);
      toast("Could not log timer time");
      return { ok: false, min: 0 };
    }
  };
}

/** Timer actions shared between rows, the task sheet and the floating panel. */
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
    /** Row ▶ action: pause/resume this item, or start it in parallel without stopping others. */
    toggle: async (item: TimerItem) => {
      const now = Date.now();
      const key = timerKey(item);
      const existed = pool.sessions.some((s) => timerKey(s) === key);
      if (!existed && item.kind === "habit") askNotify();
      setPool(toggleInPool(pool, item, now));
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
    /** The check of the panel: stop focused timer, log elapsed minutes, and mark task done. */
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
        if (recorded.ok) toast(recorded.min ? "Task completed · Time saved" : "Task completed");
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

/** Whole minutes on the clock of a task or habit; null when it has no timer. */
export function useTimedMinutes(kind: TimerItem["kind"], id: string): number | null {
  const s = useTimerPool().sessions.find((x) => x.kind === kind && x.id === id);
  const now = useNow(!!s && s.runningSince !== null);
  return s ? Math.floor(elapsedMs(s, now) / 60_000) : null;
}

/** Clock of one timer, ticking while it runs; `two` keeps two digits for the minutes: "00:42". */
export function useTimerClock(s: TimerState | null, two = false): string {
  const now = useNow(!!s && s.runningSince !== null);
  const text = s ? clockText(elapsedMs(s, now)) : "";
  return two && text.length === 4 ? `0${text}` : text;
}

/** Triangle in the row of a task or a timed habit. With a timer it becomes a pill with the time
    that has passed; a tap pauses and resumes it (#521, #603). */
export function RowTimerButton({ item }: { item: TimerItem }) {
  const timerPool = useTimerPool();
  const { toggle } = useTimerControls();
  const key = timerKey(item);
  const s = timerPool.sessions.find((x) => timerKey(x) === key);
  const running = !!s && s.runningSince !== null;
  const now = useNow(running);
  const clock = s ? clockText(elapsedMs(s, now)) : "";
  const stop = (e: { stopPropagation: () => void }) => e.stopPropagation();

  return (
    <button
      type="button"
      data-slot="row-timer"
      data-state={s ? (running ? "running" : "paused") : "idle"}
      aria-label={
        s ? `${running ? "Pause" : "Resume"} timer: ${clock}` : `Timer: ${item.title || "Untitled"}`
      }
      style={item.kind === "habit" ? { ["--tc" as string]: item.color } : undefined}
      onClick={(e) => {
        e.stopPropagation();
        void toggle(item);
      }}
      onPointerDown={stop}
      onKeyDown={stop}
    >
      {s ? (
        <>
          <Icon name={running ? "pause" : "play"} size={12} stroke={2.4} />
          <span data-slot="row-timer-clock">{clock}</span>
        </>
      ) : (
        <Icon name="play" size={20} stroke={1.55} />
      )}
    </button>
  );
}

// ── Floating panel above the bottom bar ──

/** It fades out for so long before it goes */
const LEAVE_MS = 200;

export function TimerPill() {
  const { sessions } = useTimerPool();
  const s = useTimer();
  const { pauseResume, stop, complete, finish, focus } = useTimerControls();
  const navigate = useNavigate();
  const [choosing, setChoosing] = useState(false);
  const now = useNow(sessions.some((x) => x.runningSince !== null));

  // Auto-finish any running habit timer in the pool that reached its daily goal.
  const finishedHabit = sessions.find((x) => leftMs(x, now) === 0);
  useEffect(() => {
    if (finishedHabit) void finish(finishedHabit);
  }, [finishedHabit, finish]);

  // Flag <html> for bottom spacing so toasts clear the panel (including on initial mount)
  useEffect(() => {
    if (s) document.documentElement.dataset.timing = "";
    else delete document.documentElement.dataset.timing;
  }, [s]);

  // The last timer stays on the panel while it fades out
  const [last, setLast] = useState(s);
  if (s && s !== last) setLast(s);
  useEffect(() => {
    if (s || !last) return;
    const t = window.setTimeout(() => setLast(null), LEAVE_MS);
    return () => window.clearTimeout(t);
  }, [s, last]);

  const on = s ?? last;
  if (!on) return null;
  const running = on.runningSince !== null;
  const several = sessions.length > 1;
  const name = on.title || "Untitled";

  return (
    <>
      <div
        data-slot="timer-pill"
        data-state={running ? "running" : "paused"}
        data-leaving={s ? undefined : ""}
        inert={!s}
        role="region"
        aria-label="Timer"
      >
        <button
          type="button"
          data-slot="timer-go"
          aria-label={several ? `Choose a timer: ${name}` : `Show on Today: ${name}`}
          onClick={() => {
            if (several) return setChoosing(true);
            showToday(on.id);
            void navigate({ to: "/" });
          }}
        >
          <b>
            <span data-slot="timer-clock">{clockText(elapsedMs(on, now))}</span>
            {several ? <Icon name="chevronUp" size={13} stroke={1.55} /> : null}
          </b>
          <span data-slot="timer-title">{name}</span>
        </button>
        <button
          type="button"
          data-slot="timer-btn"
          aria-label={running ? "Pause" : "Resume"}
          onClick={() => pauseResume(on)}
        >
          <Icon name={running ? "pause" : "play"} size={20} stroke={1.55} />
        </button>
        <button
          type="button"
          data-slot="timer-btn"
          aria-label="Stop and save"
          onClick={() => void stop(on)}
        >
          <Icon name="stop" size={19} />
        </button>
        {on.kind === "task" ? (
          <button
            type="button"
            data-slot="timer-btn"
            data-kind="complete"
            aria-label="Complete task"
            onClick={() => void complete()}
          >
            <Icon name="check" size={21} stroke={1.55} />
          </button>
        ) : null}
      </div>

      <Sheet open={choosing && several} onOpenChange={setChoosing} title="Timers">
        <p data-slot="timers-hint">Choose the timer to show on the panel.</p>
        <div role="radiogroup" aria-label="Timers">
          {sessions.map((x) => {
            const shown = timerKey(x) === timerKey(on);
            return (
              <button
                key={timerKey(x)}
                type="button"
                role="radio"
                aria-checked={shown}
                data-slot="timers-row"
                onClick={() => {
                  focus(timerKey(x));
                  setChoosing(false);
                }}
              >
                <span>{x.title || "Untitled"}</span>
                <small>
                  {x.runningSince === null ? "Paused" : "Running"} · {clockText(elapsedMs(x, now))}
                </small>
                {shown ? <Icon name="check" size={18} stroke={1.55} /> : null}
              </button>
            );
          })}
        </div>
      </Sheet>
    </>
  );
}
