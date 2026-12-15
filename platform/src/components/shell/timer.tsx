// Task and timed-habit timer (Variant 2): ▶ in row, floating pill above bottom bar on all screens,
// pause / stop controls. Stopping logs minutes to time_entries for tasks or day check-ins for habits;
// reaching a habit's daily goal records minutes and notifies automatically.
// State persists in localStorage (lib/timer.ts) across navigation and reloads.
import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useEffect, useState, useSyncExternalStore } from "react";
import { Icon } from "~/components/icons/icon";
import { toast } from "~/components/ui/toast";
import { setTaskSpent } from "~/data/today-data";
import { dayTimeQuery } from "~/data/use-today-board";
import { collectionQuery, useRecords } from "~/data/use-data";
import { fmtMin } from "~/lib/format";
import { habitMarkId, markPatch } from "~/lib/habits";
import {
  clockText,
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

  return async (s: TimerState, ms: number, quiet = false) => {
    const min = minutesToRecord(ms);
    if (!min) {
      if (!quiet) toast("Меньше 5 секунд — не записано");
      return;
    }
    try {
      if (s.kind === "task") {
        const entries = await qc.fetchQuery(dayTimeQuery(s.day));
        const cur = entries.find((e) => e.taskId === s.id && !e.deletedAt)?.minutes ?? 0;
        await setTaskSpent({
          data: { taskId: s.id, day: s.day, minutes: Math.min(24 * 60, cur + min) },
        });
        await qc.invalidateQueries({ queryKey: dayTimeQuery(s.day).queryKey });
      } else {
        const [habits, list] = await Promise.all([
          qc.fetchQuery(collectionQuery("habits")),
          qc.fetchQuery(collectionQuery("habitMarks")),
        ]);
        const h = habits.find((x) => x.id === s.id);
        if (!h) return;
        const id = habitMarkId(s.id, s.day);
        const cur = list.find((m) => m.id === id && !m.deletedAt)?.value ?? 0;
        marks.save({ id, habitId: s.id, day: s.day, ...markPatch(h, cur + min) });
      }
      if (!quiet) toast(`${s.title || "Таймер"}: записано +${fmtMin(min)}`);
    } catch (e) {
      console.error(e);
      toast("Не получилось записать время таймера");
    }
  };
}

/** Timer actions shared between row buttons and floating pill. */
export function useTimerControls() {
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
      toast(`Таймер: ${item.title || "без названия"}`);
    },
    pauseResume: () => {
      if (!state) return;
      const now = Date.now();
      setState(state.runningSince === null ? resumeTimer(state, now) : pauseTimer(state, now));
    },
    stop,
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
  const text = `${s.title || "Привычка"}: цель на сегодня набрана ✓`;
  toast(text);
  try {
    navigator.vibrate?.([20, 60, 20]);
  } catch {
    // Vibration unavailable
  }
  try {
    if (typeof Notification !== "undefined" && Notification.permission === "granted") {
      new Notification("Урса", { body: text, tag: "ursa-timer" });
    }
  } catch {
    // Outside Home Screen installation, iOS omits Notifications — toast suffices
  }
}

// ── Row button ──

/** ▶ trigger on open tasks and timed habits; shows elapsed clock and pause when active. */
export function RowTimerButton({ item, className }: { item: TimerItem; className?: string }) {
  const s = useTimer();
  const { toggle } = useTimerControls();
  const mine = !!s && s.kind === item.kind && s.id === item.id;
  const running = mine && s.runningSince !== null;
  const now = useNow(running);
  const label = !mine
    ? `Таймер: ${item.title || "без названия"}`
    : running
      ? "Пауза таймера"
      : "Продолжить таймер";

  return (
    <button
      type="button"
      data-slot="row-timer"
      data-state={!mine ? "idle" : running ? "running" : "paused"}
      aria-label={label}
      className={cn("glass", className)}
      onClick={(e) => {
        e.stopPropagation();
        void toggle(item);
      }}
      onPointerDown={(e) => e.stopPropagation()}
      onKeyDown={(e) => e.stopPropagation()}
    >
      {mine ? (
        <>
          <Icon name={running ? "pause" : "play"} size={14} stroke={2.2} />
          <span data-slot="row-timer-clock">
            {clockText(s.kind === "habit" ? (leftMs(s, now) ?? 0) : elapsedMs(s, now))}
          </span>
        </>
      ) : (
        <Icon name="play" size={16} stroke={2.2} />
      )}
    </button>
  );
}

// ── Floating pill above bottom bar ──

const RING = 2 * Math.PI * 15;

export function TimerPill() {
  const s = useTimer();
  const { pauseResume, stop, finish } = useTimerControls();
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
  const sub = s.kind === "habit" ? "осталось до цели" : running ? "идёт" : "на паузе";
  const p = timerProgress(s, now);

  return (
    <div
      data-slot="timer-pill"
      data-state={running ? "running" : "paused"}
      role="region"
      aria-label="Таймер"
      className="glass-pop"
      style={{ ["--tc" as string]: s.color || "var(--accent)" }}
    >
      <button
        type="button"
        data-slot="timer-go"
        aria-label={`Открыть «Сегодня»: ${s.title}`}
        onClick={() => void navigate({ to: "/" })}
      >
        <svg data-slot="timer-ring" viewBox="0 0 36 36" aria-hidden="true">
          <circle cx="18" cy="18" r="15" />
          <circle cx="18" cy="18" r="15" strokeDasharray={`${(p * RING).toFixed(1)} ${RING}`} />
        </svg>
        <span data-slot="timer-text">
          <b>{s.title || "Без названия"}</b>
          <small>{sub}</small>
        </span>
      </button>
      <span data-slot="timer-clock" aria-live="off">
        {clock}
      </span>
      <button
        type="button"
        data-slot="timer-btn"
        aria-label={running ? "Пауза" : "Продолжить"}
        onClick={pauseResume}
      >
        <Icon name={running ? "pause" : "play"} size={18} stroke={2.2} />
      </button>
      <button
        type="button"
        data-slot="timer-btn"
        aria-label="Стоп и записать"
        onClick={() => void stop()}
      >
        <Icon name="check" size={18} stroke={2.4} />
      </button>
    </div>
  );
}
