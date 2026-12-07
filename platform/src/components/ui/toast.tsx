// Тост — короткая надпись внизу экрана на 2,4 секунды, как toast() в прототипе (app/js/today.js).
// Звать можно откуда угодно: toast("Текст").
import { useSyncExternalStore } from "react";
import { cn } from "~/lib/utils";

const SHOW_MS = 2400;

type State = { text: string; on: boolean };
let state: State = { text: "", on: false };
let timer: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();

function set(next: State) {
  state = next;
  for (const l of listeners) l();
}

export function toast(text: string) {
  set({ text, on: true });
  clearTimeout(timer);
  timer = setTimeout(() => set({ ...state, on: false }), SHOW_MS);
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
    </div>
  );
}
