// Подтверждение — маленькая шторка «Точно удалить?» вместо системного confirm,
// как askConfirm() в прототипе (app/js/settings.js). Звать откуда угодно:
//   if (await confirm({ title: "Удалить дело?", text: "…", yes: "Удалить", danger: true })) …
// Ответ «нет» — и «Отмена», и тап мимо, и Escape, и смахнуть вниз.
// В прототипе перед подтверждением закрываются другие шторки — это делает экран сам:
// закрыть свою шторку, потом звать confirm().
import { Dialog } from "radix-ui";
import { useId, useSyncExternalStore } from "react";
import { Button } from "./button";
import { SheetFrame } from "./sheet";

type Ask = {
  title: string;
  text: string;
  /** Надпись на «да», по умолчанию «Да» */
  yes?: string;
  /** Надпись на «нет», по умолчанию «Отмена» */
  no?: string;
  /** Красная кнопка «да» — для удаления */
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
  // Текст остаётся, пока шторка уезжает
  set({ ...state, open: false });
  r?.(v);
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

/** Ставится один раз в корне приложения, рядом с <Toaster />. */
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
