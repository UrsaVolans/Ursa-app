// Bottom sheet (.sheet in prototype) — built on Radix Dialog like shadcn/ui Sheet.
// Close via "Закрыть" (Close), backdrop tap, Escape, or dragging downward.
// Drag physics match prototype: follows finger down, rubber-bands upward;
// releasing past threshold dismisses, otherwise springs back smoothly.
import { Dialog } from "radix-ui";
import { type ComponentProps, type ReactNode, useEffect, useRef, useState } from "react";
import { Icon } from "~/components/icons/icon";
import { cn } from "~/lib/utils";
import { Round } from "./button";

type SheetProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Sheet header title */
  title: ReactNode;
  /** Extra header buttons before Close (e.g. sort in Inbox) */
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
          <h3 data-grab className="m-0 flex-1 text-h2 font-bold tracking-[-0.015em]">
            {title}
          </h3>
        </Dialog.Title>
        {actions}
        <Dialog.Close asChild>
          <Round aria-label="Close">
            <Icon name="close" size={18} stroke={2} />
          </Round>
        </Dialog.Close>
      </div>
      {children}
    </SheetFrame>
  );
}

/** Bare sheet frame without header: backdrop scrim, handle, and drag gesture. Caller renders header. */
export function SheetFrame({
  open,
  onOpenChange,
  className,
  children,
  role,
  describedBy,
  onEscapeKeyDown,
  scrim = true,
  onTop = false,
  onPointerDownOutside,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  className?: string;
  children: ReactNode;
  role?: "dialog" | "alertdialog";
  /** Optional description element ID (used for confirmations) */
  describedBy?: string;
  onEscapeKeyDown?: ComponentProps<typeof Dialog.Content>["onEscapeKeyDown"];
  /** false when stacked atop another sheet that already renders the backdrop scrim */
  scrim?: boolean;
  /** The scrim also covers a sheet that is already open underneath */
  onTop?: boolean;
  onPointerDownOutside?: ComponentProps<typeof Dialog.Content>["onPointerDownOutside"];
}) {
  const [el, setEl] = useState<HTMLDivElement | null>(null);
  useSheetDrag(el, () => onOpenChange(false));
  const closingTap = useClosingTap(el, open);

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        {scrim ? (
          <Dialog.Overlay
            className={cn(
              "fixed inset-x-0 top-0 bottom-[calc(-1*var(--screen-gap))] bg-scrim data-[state=closed]:animate-scrim-out data-[state=open]:animate-scrim-in",
              onTop ? "z-9" : "z-8",
            )}
          />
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
          // Match prototype: avoid auto-focusing the first button or input (which triggers mobile
          // keyboard); focus the sheet container instead for screen readers.
          onOpenAutoFocus={(e) => {
            e.preventDefault();
            el?.focus();
          }}
          className={cn(
            "fixed inset-x-0 bottom-[calc(-1*var(--screen-gap))] z-9 mx-auto max-h-sheet w-[min(var(--app-width),100%)] touch-pan-y overflow-auto overscroll-contain rounded-t-sheet bg-card px-sp-8 pt-sp-7 pb-[calc(env(safe-area-inset-bottom)+var(--sp-9)+var(--screen-gap))] outline-none transition-transform duration-320 ease-soft data-[state=closed]:animate-sheet-out data-[state=open]:animate-sheet-in",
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
 * Pointer press started while the sheet is animating out (#277). Radix keeps it mounted until
 * exit transition ends and defers outside dismissal until click — by which time tapping the
 * trigger has already reopened the sheet. Remember those presses so they do not dismiss it.
 */
function useClosingTap(sh: HTMLDivElement | null, open: boolean) {
  const tap = useRef<PointerEvent | null>(null);
  useEffect(() => {
    if (open || !sh) return; // Still mounted while closed means it is animating out
    const doc = sh.ownerDocument;
    const remember = (e: PointerEvent) => void (tap.current = e);
    doc.addEventListener("pointerdown", remember, true);
    return () => doc.removeEventListener("pointerdown", remember, true);
  }, [sh, open]);
  return tap;
}

// Dismiss threshold: 160 px or 28% of sheet height, whichever is smaller (matching prototype).
const CLOSE_AT = 160;
const CLOSE_PART = 0.28;
const SLOP = 6;
// A fast downward flick dismisses even when short (#534): px per ms, and a minimal travel
const FLICK_SPEED = 0.35;
const FLICK_MIN = 40;

/** Vertical drag dismissal via touch (or mouse via handle/header). */
function useSheetDrag(sh: HTMLDivElement | null, onClose: () => void) {
  // Latest onClose callback without re-binding listeners mid-gesture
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
    // Release velocity: offset and time of the previous move sample
    let prevT = 0;
    let prevAt = 0;
    let speed = 0;

    const start = (y: number) => {
      y0 = y;
      dragging = false;
      lastT = prevT = prevAt = speed = 0;
    };
    const move = (y: number, e: Event) => {
      if (y0 === null) return;
      const dy = y - y0;
      if (!dragging) {
        if (Math.abs(dy) < SLOP) return;
        // Scroll inner content before dragging the sheet itself
        if (dy > 0 && sh.scrollTop > 0) return void (y0 = null);
        const scrollsDown =
          sh.scrollHeight > sh.clientHeight + 2 &&
          sh.scrollTop + sh.clientHeight < sh.scrollHeight - 1;
        if (dy < 0 && scrollsDown) return void (y0 = null);
        dragging = true;
        sh.style.transition = "none";
      }
      prevT = lastT;
      lastT = dy > 0 ? dy * 0.85 : dy * 0.3; // Rubber-band resistance upward
      const now = performance.now();
      if (prevAt) speed = (lastT - prevT) / Math.max(1, now - prevAt);
      prevAt = now;
      sh.style.transform = `translateY(${lastT}px)`;
      if (e.cancelable) e.preventDefault();
    };
    const end = () => {
      if (dragging) {
        sh.style.transition = "";
        const flick = speed > FLICK_SPEED && lastT > FLICK_MIN;
        if (flick || lastT > Math.min(CLOSE_AT, sh.offsetHeight * CLOSE_PART)) {
          // Slides out from the release offset (close animation has no starting keyframe)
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

    // Touches inside a text field place the caret, select or scroll the field: never drag the sheet
    // from there, or the caret jumps while typing (#500).
    const onTouchStart = (e: TouchEvent) => {
      if ((e.target as Element | null)?.closest("textarea, input, [contenteditable]")) {
        y0 = null;
        return;
      }
      start(e.touches[0]!.clientY);
    };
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
