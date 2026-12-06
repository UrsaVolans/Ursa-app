// Тост — короткая надпись внизу экрана на 2,4 секунды, как toast() в прототипе (app/js/today.js).
// Звать можно откуда угодно: toast("Текст").
import { useSyncExternalStore } from "react";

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

export function Toaster() {
  const s = useSyncExternalStore(
    subscribe,
    () => state,
    () => state,
  );
  return (
    <div className={s.on ? "toast on" : "toast"} role="status" aria-live="polite">
      {s.text}
    </div>
  );
}
