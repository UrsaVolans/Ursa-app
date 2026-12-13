// Таймер у дел и привычек «по времени» (Variant 2, product-spec: «не забывать, что счётчик включён»).
// Один на всё приложение. Время считается по часам (Date.now), поэтому таймер не теряется
// при переходах между экранами, при перезагрузке и пока приложение закрыто: состояние
// лежит в localStorage устройства. Здесь только логика без React; пилюля — components/shell/timer.
import type { Day } from "./dates";

export const TIMER_KEY = "lifeapp.timer";

/** Меньше этого — ничего не записываем («нажала случайно»). */
export const MIN_RECORD_MS = 5_000;

export type TimerItem = {
  kind: "task" | "habit";
  id: string;
  title: string;
  /** Цвет сферы или привычки — для точки в пилюле */
  color: string;
  /** День, в который запишутся минуты (день запуска) */
  day: Day;
  /** Привычка: сколько минут оставалось до цели в момент запуска */
  leftMin?: number;
};

export type TimerState = TimerItem & {
  /** Когда пошёл текущий отрезок; null — на паузе */
  runningSince: number | null;
  /** Набранное до текущего отрезка, мс */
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

/** Привычка: сколько осталось до цели, мс (не меньше 0); у дела — null. */
export function leftMs(s: TimerState, now: number): number | null {
  if (s.kind !== "habit" || s.leftMin === undefined) return null;
  return Math.max(0, s.leftMin * 60_000 - elapsedMs(s, now));
}

/** Минуты к записи: меньше 5 секунд — 0, иначе округление, но не меньше 1. */
export function minutesToRecord(ms: number): number {
  if (ms < MIN_RECORD_MS) return 0;
  return Math.max(1, Math.round(ms / 60_000));
}

/** Доля круга в пилюле: у привычки — путь к цели, у дела — секундная стрелка минуты. */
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

/** Из localStorage: битое или чужое — нет таймера. */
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
