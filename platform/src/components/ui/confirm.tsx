// Confirmation bottom sheet replacing window.confirm, like:
//   if (await confirm({ title: "Delete note?", text: "…", yes: "Delete", danger: true })) …
// "Cancel", a tap outside, Escape and a pull down all answer no.
// It may open above a sheet: Cancel returns to it.
import { Dialog } from "radix-ui";
import { useId, useSyncExternalStore } from "react";
import { Button } from "./button";
import { SheetFrame } from "./sheet";

type Ask = {
  title: string;
  text: string;
  /** Confirm button label; defaults to "Yes" */
  yes?: string;
  /** Cancel button label; defaults to "Cancel" */
  no?: string;
  /** Confirm button in the attention color, for an action that cannot be undone */
  danger?: boolean;
};

type State = { ask: Ask | null; open: boolean };
let state: State = { ask: null, open: false };
let resolve: ((yes: boolean) => void) | null = null;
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

function done(yes: boolean) {
  const r = resolve;
  resolve = null;
  // Keep text visible while the sheet animates out
  set({ ...state, open: false });
  r?.(yes);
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
      onTop
      describedBy={textId}
    >
      <Dialog.Title asChild>
        <h3
          data-grab
          data-slot="sheet-title"
          className="mt-0 mb-sp-4 text-sheet leading-[1.25] [overflow-wrap:anywhere]"
        >
          {ask?.title}
        </h3>
      </Dialog.Title>
      <Dialog.Description
        id={textId}
        className="m-0 text-act leading-[1.4] whitespace-pre-line text-ink2"
      >
        {ask?.text}
      </Dialog.Description>
      <div className="mt-sp-8 flex gap-sp-5">
        <Button variant="ghost" onClick={() => done(false)}>
          {ask?.no ?? "Cancel"}
        </Button>
        <Button variant={ask?.danger ? "danger" : "primary"} onClick={() => done(true)}>
          {ask?.yes ?? "Yes"}
        </Button>
      </div>
    </SheetFrame>
  );
}
