// Шторка снизу (.sheet в прототипе) — на Dialog из Radix, как Sheet в shadcn/ui.
// Закрыть: «Закрыть», тап по затемнению, Escape или потянуть вниз за шторку.
// Тянется как в прототипе (app/js/nav.js): вниз — за пальцем, вверх — туго, как резинка;
// отпустила дальше порога — закрывается, иначе мягко возвращается.
import { Dialog } from "radix-ui";
import { type ComponentProps, type ReactNode, useEffect, useRef, useState } from "react";
import { Icon } from "~/components/icons/icon";
import { cn } from "~/lib/utils";
import { Round } from "./button";

type SheetProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Заголовок шторки */
  title: ReactNode;
  /** Кнопки в шапке перед «Закрыть» (сортировка во «Входящих» и т. п.) */
  actions?: ReactNode;
  children?: ReactNode;
  className?: string;
  onEscapeKeyDown?: ComponentProps<typeof Dialog.Content>["onEscapeKeyDown"];
  scrim?: boolean;
  onPointerDownOutside?: ComponentProps<typeof Dialog.Content>["onPointerDownOutside"];
};

export function Sheet({
  open,
  onOpenChange,
  title,
  actions,
  children,
  className,
  onEscapeKeyDown,
  scrim,
  onPointerDownOutside,
}: SheetProps) {
  return (
    <SheetFrame
      open={open}
      onOpenChange={onOpenChange}
      className={className}
      onEscapeKeyDown={onEscapeKeyDown}
      scrim={scrim}
      onPointerDownOutside={onPointerDownOutside}
    >
      <div className="mb-sp-7 flex items-center gap-sp-5">
        <Dialog.Title asChild>
          <h3 data-grab className="m-0 flex-1 text-h2 font-extrabold">
            {title}
          </h3>
        </Dialog.Title>
        {actions}
        <Dialog.Close asChild>
          <Round aria-label="Закрыть">
            <Icon name="close" size={18} stroke={2} />
          </Round>
        </Dialog.Close>
      </div>
      {children}
    </SheetFrame>
  );
}

/** Сама шторка без шапки: затемнение, «ручка», перетаскивание. Шапку рисует тот, кто зовёт. */
export function SheetFrame({
  open,
  onOpenChange,
  className,
  children,
  role,
  describedBy,
  onEscapeKeyDown,
  scrim = true,
  onPointerDownOutside,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  className?: string;
  children: ReactNode;
  role?: "dialog" | "alertdialog";
  /** id текста-пояснения, если он есть (подтверждение) */
  describedBy?: string;
  onEscapeKeyDown?: ComponentProps<typeof Dialog.Content>["onEscapeKeyDown"];
  /** false — шторка поверх шторки: затемнение уже есть у нижней, второго слоя не нужно */
  scrim?: boolean;
  onPointerDownOutside?: ComponentProps<typeof Dialog.Content>["onPointerDownOutside"];
}) {
  const [el, setEl] = useState<HTMLDivElement | null>(null);
  useSheetDrag(el, () => onOpenChange(false));
  const closingTap = useClosingTap(el, open);

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        {scrim ? (
          <Dialog.Overlay className="fixed inset-x-0 top-0 bottom-[calc(-1*var(--screen-gap))] z-8 bg-scrim data-[state=closed]:animate-scrim-out data-[state=open]:animate-scrim-in" />
        ) : null}
        <Dialog.Content
          ref={setEl}
          onEscapeKeyDown={onEscapeKeyDown}
          onPointerDownOutside={(e) => {
            if (e.detail.originalEvent === closingTap.current) return e.preventDefault();
            onPointerDownOutside?.(e);
          }}
          {...(role ? { role } : {})}
          aria-describedby={describedBy}
          data-slot="sheet"
          // Как в прототипе: фокус не прыгает на первую кнопку или поле (иначе на телефоне
          // выскочит клавиатура) — встаёт на саму шторку, чтобы диктор её прочитал.
          onOpenAutoFocus={(e) => {
            e.preventDefault();
            el?.focus();
          }}
          className={cn(
            "fixed inset-x-0 bottom-[calc(-1*var(--screen-gap))] z-9 mx-auto max-h-sheet w-[min(var(--app-width),100%)] touch-pan-y overflow-auto overscroll-contain rounded-t-sheet bg-white px-sp-8 pt-sp-7 pb-[calc(env(safe-area-inset-bottom)+var(--sp-9)+var(--screen-gap))] outline-none transition-transform duration-320 ease-soft data-[state=closed]:animate-sheet-out data-[state=open]:animate-sheet-in",
            className,
          )}
        >
          <div
            data-grab
            aria-hidden="true"
            className="mx-auto mt-0 mb-sp-7 h-grab-h w-grab-w cursor-grab rounded-grab bg-chip"
          />
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

/**
 * Тап, начатый, пока шторка уезжает (#277). Radix держит её на странице до конца анимации
 * и ловит «тап мимо», но срабатывает он только на клике — когда кнопка под пальцем уже
 * открыла шторку снова. Такой тап запоминаем, чтобы не закрыть только что открытую.
 */
function useClosingTap(sh: HTMLDivElement | null, open: boolean) {
  const tap = useRef<PointerEvent | null>(null);
  useEffect(() => {
    if (open || !sh) return; // шторка на странице, но уже закрыта — значит, уезжает
    const doc = sh.ownerDocument;
    const remember = (e: PointerEvent) => void (tap.current = e);
    doc.addEventListener("pointerdown", remember, true);
    return () => doc.removeEventListener("pointerdown", remember, true);
  }, [sh, open]);
  return tap;
}

// Порог «отпустила — закрыть»: 160 px или 28 % высоты шторки, что меньше (как в прототипе).
const CLOSE_AT = 160;
const CLOSE_PART = 0.28;
const SLOP = 6;

/** Перетаскивание шторки пальцем (и мышью — за «ручку» или заголовок). */
function useSheetDrag(sh: HTMLDivElement | null, onClose: () => void) {
  // Свежий onClose без перевешивания слушателей посреди жеста
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  });

  useEffect(() => {
    if (!sh) return;
    const close = () => closeRef.current();
    let y0: number | null = null;
    let dragging = false;
    let lastT = 0;

    const start = (y: number) => {
      y0 = y;
      dragging = false;
    };
    const move = (y: number, e: Event) => {
      if (y0 === null) return;
      const dy = y - y0;
      if (!dragging) {
        if (Math.abs(dy) < SLOP) return;
        // Сначала докручиваем содержимое шторки, потом тянем её саму
        if (dy > 0 && sh.scrollTop > 0) return void (y0 = null);
        const scrollsDown =
          sh.scrollHeight > sh.clientHeight + 2 &&
          sh.scrollTop + sh.clientHeight < sh.scrollHeight - 1;
        if (dy < 0 && scrollsDown) return void (y0 = null);
        dragging = true;
        sh.style.transition = "none";
      }
      lastT = dy > 0 ? dy * 0.85 : dy * 0.3; // вверх — туже, как резинка
      sh.style.transform = `translateY(${lastT}px)`;
      if (e.cancelable) e.preventDefault();
    };
    const end = () => {
      if (dragging) {
        sh.style.transition = "";
        if (lastT > Math.min(CLOSE_AT, sh.offsetHeight * CLOSE_PART)) {
          // Уезжает вниз с того места, где отпустили (у анимации закрытия нет начала)
          close();
          requestAnimationFrame(() => {
            if (sh.dataset.state === "open") sh.style.transform = "";
          });
        } else {
          sh.style.transform = "";
        }
      }
      y0 = null;
      dragging = false;
      lastT = 0;
    };

    const onTouchStart = (e: TouchEvent) => start(e.touches[0]!.clientY);
    const onTouchMove = (e: TouchEvent) => move(e.touches[0]!.clientY, e);
    const onPointerDown = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      if (!(e.target as Element).closest("[data-grab]")) return;
      start(e.clientY);
      sh.setPointerCapture(e.pointerId);
    };
    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType === "mouse") move(e.clientY, e);
    };
    const onPointerUp = (e: PointerEvent) => {
      if (e.pointerType === "mouse") end();
    };

    sh.addEventListener("touchstart", onTouchStart, { passive: true });
    sh.addEventListener("touchmove", onTouchMove, { passive: false });
    sh.addEventListener("touchend", end);
    sh.addEventListener("touchcancel", end);
    sh.addEventListener("pointerdown", onPointerDown);
    sh.addEventListener("pointermove", onPointerMove);
    sh.addEventListener("pointerup", onPointerUp);
    return () => {
      sh.removeEventListener("touchstart", onTouchStart);
      sh.removeEventListener("touchmove", onTouchMove);
      sh.removeEventListener("touchend", end);
      sh.removeEventListener("touchcancel", end);
      sh.removeEventListener("pointerdown", onPointerDown);
      sh.removeEventListener("pointermove", onPointerMove);
      sh.removeEventListener("pointerup", onPointerUp);
    };
  }, [sh]);
}
