// Confirmation bottom sheet replacing window.confirm, matching askConfirm() (app/js/settings.js):
//   if (await confirm({ title: "Удалить дело?", text: "…", yes: "Удалить", danger: true })) …
// Cancel triggers on "Отмена", backdrop tap, Escape, or swipe down.
// Callers close any underlying sheet before calling confirm(), matching prototype behavior.
import { Dialog } from "radix-ui";
import { useId, useSyncExternalStore } from "react";
import { Button } from "./button";
import { SheetFrame } from "./sheet";

type Ask = {
  title: string;
  text: string;
  /** Confirm button label; defaults to "Да" (Yes) */
  yes?: string;
  /** Cancel button label; defaults to "Отмена" (Cancel) */
  no?: string;
  /** Red confirm button for destructive actions */
  danger?: boolean;
};

type State = { ask: Ask | null; open: boolean };
let state: State = { ask: null, open: false };
let resolve: ((v: boolean) => void) | null = null;
const listeners = new Set<() => void>();

function set(next: State) {
  state = next;
  for (const l of listeners) l();
}

export function confirm(ask: Ask): Promise<boolean> {
  resolve?.(false);
  return new Promise((res) => {
    resolve = res;
    set({ ask, open: true });
  });
}

function done(v: boolean) {
  const r = resolve;
  resolve = null;
  // Keep text visible while the sheet animates out
  set({ ...state, open: false });
  r?.(v);
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

/** Mounted once at the app root alongside <Toaster />. */
export function ConfirmHost() {
  const s = useSyncExternalStore(
    subscribe,
    () => state,
    () => state,
  );
  const textId = useId();
  const ask = s.ask;
  return (
    <SheetFrame
      open={s.open}
      onOpenChange={(open) => !open && done(false)}
      role="alertdialog"
      describedBy={textId}
    >
      <Dialog.Title asChild>
        <h3 data-grab className="mt-0 mb-sp-5 text-h2 font-extrabold">
          {ask?.title}
        </h3>
      </Dialog.Title>
      <Dialog.Description id={textId} className="m-0 leading-[1.5] text-ink2">
        {ask?.text}
      </Dialog.Description>
      <div className="mt-sp-8 flex gap-sp-5">
        <Button variant="ghost" onClick={() => done(false)}>
          {ask?.no ?? "Отмена"}
        </Button>
        <Button variant={ask?.danger ? "destructive" : "primary"} onClick={() => done(true)}>
          {ask?.yes ?? "Да"}
        </Button>
      </div>
    </SheetFrame>
  );
}
