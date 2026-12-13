// Тост — короткая надпись внизу экрана на 2,4 секунды, как toast() в прототипе (app/js/today.js).
// Звать можно откуда угодно: toast("Текст").
// С отменой: toast("Заметка удалена", { action: { label: "Вернуть", run } }) — висит дольше.
import { useSyncExternalStore } from "react";
import { cn } from "~/lib/utils";

const SHOW_MS = 2400;
const ACTION_MS = 4800;

type ToastAction = { label: string; run: () => void };
type State = { text: string; on: boolean; action?: ToastAction };
let state: State = { text: "", on: false };
let timer: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();

function set(next: State) {
  state = next;
  for (const l of listeners) l();
}

export function toast(text: string, opts?: { action?: ToastAction }) {
  set({ text, on: true, action: opts?.action });
  clearTimeout(timer);
  timer = setTimeout(() => set({ ...state, on: false }), opts?.action ? ACTION_MS : SHOW_MS);
}

function runAction() {
  const a = state.action;
  clearTimeout(timer);
  set({ ...state, on: false, action: undefined });
  a?.run();
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

/** Ставится один раз в корне приложения. */
export function Toaster() {
  const s = useSyncExternalStore(
    subscribe,
    () => state,
    () => state,
  );
  return (
    <div
      role="status"
      aria-live="polite"
      data-slot="toast"
      className={cn(
        "pointer-events-none fixed bottom-[calc(env(safe-area-inset-bottom)+var(--toast-lift))] left-1/2 z-11 max-w-[calc(100%-var(--sp-8)*2)] rounded-md bg-ink px-sp-7 py-sp-6 text-center text-ui text-white transition-all duration-250",
        s.on ? "-translate-x-1/2 opacity-100" : "-translate-x-1/2 translate-y-sp-8 opacity-0",
      )}
    >
      {s.text}
      {s.action ? (
        <button
          type="button"
          data-slot="toast-action"
          tabIndex={s.on ? 0 : -1}
          className={cn("ml-sp-6 font-bold text-white underline", s.on && "pointer-events-auto")}
          onClick={runAction}
        >
          {s.action.label}
        </button>
      ) : null}
    </div>
  );
}
