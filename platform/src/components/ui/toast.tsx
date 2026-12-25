// Toast — a message above the bottom bar. It slides in, stays 3.2 s and fades.
// Callable anywhere: toast("Text").
// With an action: toast("Note deleted", { action: { label: "Undo", run } }); the action closes it.
// ms changes how long it stays (a message with "Try again" stays 6 s).
import { useSyncExternalStore } from "react";
import { cn } from "~/lib/utils";

const SHOW_MS = 3200;

type ToastAction = { label: string; run: () => void };
type State = { text: string; on: boolean; action?: ToastAction };
let state: State = { text: "", on: false };
let timer: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();

function set(next: State) {
  state = next;
  for (const l of listeners) l();
}

export function toast(text: string, opts?: { action?: ToastAction; ms?: number }) {
  set({ text, on: true, action: opts?.action });
  clearTimeout(timer);
  timer = setTimeout(() => set({ ...state, on: false }), opts?.ms ?? SHOW_MS);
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

/** Mounted once at the app root. */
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
      {...(s.on ? { "data-on": "" } : {})}
      className={cn(
        "pointer-events-none fixed inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+var(--toast-lift))] z-11 mx-auto flex w-[calc(min(var(--app-width),100%)-var(--sp-8)*2)] items-center gap-sp-6 rounded-card px-toast-px py-toast-py text-toast leading-[1.4] text-ink",
        s.on ? "opacity-100" : "translate-y-sp-8 opacity-0",
      )}
    >
      <span className="line-clamp-2 flex-1">{s.text}</span>
      {s.action ? (
        <button
          type="button"
          data-slot="toast-action"
          tabIndex={s.on ? 0 : -1}
          className={cn(
            "relative flex-none font-semibold text-accent after:absolute after:-inset-sp-6 after:content-['']",
            s.on && "pointer-events-auto",
          )}
          onClick={runAction}
        >
          {s.action.label}
        </button>
      ) : null}
    </div>
  );
}
