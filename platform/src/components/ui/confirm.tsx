// Confirmation bottom sheet replacing window.confirm, matching askConfirm():
//   if (await confirm({ title: "Удалить дело?", text: "…", yes: "Удалить", danger: true })) …
// Cancel triggers on "Отмена", backdrop tap, Escape, or swipe down.
// Callers close any underlying sheet before calling confirm(). choose() may open above a sheet:
// Cancel returns to it.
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
  /** Confirm button in the attention color, for an action that cannot be undone */
  danger?: boolean;
  /** Several answers stacked above Cancel, instead of one confirm button; see choose() */
  options?: readonly { value: string; label: string }[];
};

type State = { ask: Ask | null; open: boolean };
let state: State = { ask: null, open: false };
let resolve: ((v: string | null) => void) | null = null;
const listeners = new Set<() => void>();

function set(next: State) {
  state = next;
  for (const l of listeners) l();
}

export async function confirm(ask: Omit<Ask, "options">): Promise<boolean> {
  return (await open(ask)) !== null;
}

/** Pick one of several answers; null when cancelled. */
export function choose<T extends string>(
  ask: Pick<Ask, "title" | "text"> & { options: readonly { value: T; label: string }[] },
): Promise<T | null> {
  return open(ask) as Promise<T | null>;
}

function open(ask: Ask): Promise<string | null> {
  resolve?.(null);
  return new Promise((res) => {
    resolve = res;
    set({ ask, open: true });
  });
}

function done(v: string | null) {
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
      onOpenChange={(open) => !open && done(null)}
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
      <Dialog.Description id={textId} className="m-0 text-act leading-[1.4] text-ink2">
        {ask?.text}
      </Dialog.Description>
      {ask?.options ? (
        <div className="mt-sp-8 flex flex-col gap-sp-5">
          {ask.options.map((o) => (
            <Button key={o.value} onClick={() => done(o.value)}>
              {o.label}
            </Button>
          ))}
          <Button variant="ghost" onClick={() => done(null)}>
            Cancel
          </Button>
        </div>
      ) : (
        <div className="mt-sp-8 flex gap-sp-5">
          <Button variant="ghost" onClick={() => done(null)}>
            {ask?.no ?? "Cancel"}
          </Button>
          <Button variant={ask?.danger ? "danger" : "primary"} onClick={() => done("yes")}>
            {ask?.yes ?? "Yes"}
          </Button>
        </div>
      )}
    </SheetFrame>
  );
}
