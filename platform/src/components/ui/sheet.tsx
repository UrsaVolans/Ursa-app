// Bottom sheet, built on Radix Dialog like shadcn/ui Sheet.
// Parts from top to bottom: drag zone with the handle, header (stays in place), body (scrolls).
// Closes with the close button, a tap on the backdrop, Escape, a pull down or a flick.
// The sheet follows the finger down and resists upward; a short pull springs back.
// With the keyboard open it stands on the keyboard (use-keyboard.ts).
import { Dialog } from "radix-ui";
import { type ComponentProps, type ReactNode, useEffect, useRef, useState } from "react";
import { Icon } from "~/components/icons/icon";
import { useOffline } from "~/data/use-data";
import { cn } from "~/lib/utils";
import { Button, Round } from "./button";
import { useKeyboard } from "./use-keyboard";

type SheetProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Sheet header title */
  title: ReactNode;
  /** Extra header buttons before Close (e.g. sort in Inbox) */
  actions?: ReactNode;
  children?: ReactNode;
  /** Stays under the scrolling body */
  foot?: ReactNode;
  className?: string;
  bodyClassName?: string;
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
  foot,
  className,
  bodyClassName,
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
      split
    >
      <SheetHead title={title} actions={actions} />
      <SheetBody className={bodyClassName}>{children}</SheetBody>
      {foot}
    </SheetFrame>
  );
}

/** Title of a sheet that is not a form, with the close button at the right edge. */
export function SheetHead({ title, actions }: { title: ReactNode; actions?: ReactNode }) {
  return (
    <div
      data-grab
      data-slot="sheet-head"
      className="flex h-btn-l flex-none items-center gap-sp-5 px-sp-8"
    >
      <Dialog.Title asChild>
        <h3 data-slot="sheet-title" className="m-0 flex-1 truncate text-sheet">
          {title}
        </h3>
      </Dialog.Title>
      {actions}
      <Dialog.Close asChild>
        <Round size="s" aria-label="Close">
          <Icon name="close" size={16} stroke={2} />
        </Round>
      </Dialog.Close>
    </div>
  );
}

/**
 * Header of a sheet with a form: Cancel, title in the middle, optional "···", then Save.
 * Goes above SheetBody in a SheetFrame with `split`; stays in place while the body scrolls.
 */
export function FormHead({
  title,
  cancel = "Cancel",
  onCancel,
  save = "Save",
  onSave,
  quiet,
  disabled: blocked,
  local,
  children,
}: {
  title: ReactNode;
  /** The button writes no records (a choice inside a form, a message): it works without a connection */
  local?: boolean;
  /** Label of the button that closes the form without saving */
  cancel?: string;
  /** Instead of closing the sheet: forget a draft, or go back to another content */
  onCancel?: () => void;
  /** Label of the button that saves */
  save?: string;
  onSave: () => void;
  /** Text instead of a filled button: nothing is saved yet */
  quiet?: boolean;
  disabled?: boolean;
  /** The "···" menu */
  children?: ReactNode;
}) {
  const offline = useOffline();
  const disabled = blocked || (offline && !local);
  const left = (
    <button
      type="button"
      data-slot="form-cancel"
      className="h-btn-l text-act text-ink2"
      onClick={onCancel}
    >
      {cancel}
    </button>
  );
  return (
    <div
      data-grab
      data-slot="form-head"
      className="relative flex h-form-head-h flex-none items-center px-sp-8 pb-sp-4"
    >
      {onCancel ? left : <Dialog.Close asChild>{left}</Dialog.Close>}
      <Dialog.Title asChild>
        <h3 data-slot="sheet-title" className="m-0 text-form">
          {title}
        </h3>
      </Dialog.Title>
      <div className="ml-auto flex items-center gap-sp-2">
        {children}
        {quiet ? (
          <button
            type="button"
            data-save=""
            className="h-btn-l text-act font-semibold text-accent disabled:opacity-[0.34]"
            disabled={disabled}
            onClick={onSave}
          >
            {save}
          </button>
        ) : (
          <Button
            data-save=""
            className="min-h-btn-m w-auto px-save-px text-act font-semibold"
            disabled={disabled}
            onClick={onSave}
          >
            {save}
          </Button>
        )}
      </div>
    </div>
  );
}

/** Scrolling part of a sheet. Text fades under the header once the body is scrolled. */
export function SheetBody({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      data-slot="sheet-body"
      onScroll={(e) =>
        e.currentTarget.toggleAttribute("data-scrolled", e.currentTarget.scrollTop > 0)
      }
      className={cn(
        "min-h-0 flex-1 touch-pan-y overflow-auto overscroll-contain px-sp-8 pt-sp-1 pb-[calc(var(--sheet-foot)+var(--sp-9))]",
        className,
      )}
      {...props}
    />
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
  split = false,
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
  /** Children bring their own fixed header and SheetBody; otherwise everything scrolls together */
  split?: boolean;
  onPointerDownOutside?: ComponentProps<typeof Dialog.Content>["onPointerDownOutside"];
}) {
  const [el, setEl] = useState<HTMLDivElement | null>(null);
  useSheetDrag(el, () => onOpenChange(false));
  const closingTap = useClosingTap(el, open);
  useKeyboard(open);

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
            "fixed inset-x-0 bottom-(--sheet-bottom) z-9 mx-auto flex max-h-sheet w-[min(var(--app-width),100%)] flex-col overflow-hidden rounded-t-sheet outline-none transition-[transform,bottom] duration-320 ease-spring data-[state=closed]:animate-sheet-out data-[state=open]:animate-sheet-in",
            className,
          )}
        >
          <div
            data-grab
            data-slot="sheet-grab"
            aria-hidden="true"
            className="grid h-grab-zone flex-none cursor-grab place-items-center"
          >
            <i className="h-grab-h w-grab-w rounded-grab bg-grab" />
          </div>
          {split ? children : <SheetBody>{children}</SheetBody>}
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

// Released further down than this, in px, the sheet closes
const CLOSE_AT = 110;
const SLOP = 6;
// A fast downward flick dismisses even when short (#534): px per ms, and a minimal travel
const FLICK_SPEED = 0.35;
const FLICK_MIN = 40;

/**
 * Vertical drag dismissal via touch (or mouse via handle/header). A pull that starts in the body
 * scrolls it first; a pull that starts on the handle or the header always moves the sheet.
 */
export function useSheetDrag(sh: HTMLDivElement | null, onClose: () => void) {
  // Latest onClose callback without re-binding listeners mid-gesture
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  });

  useEffect(() => {
    if (!sh) return;
    const close = () => closeRef.current();
    let y0: number | null = null;
    // The body when the gesture began inside it
    let scroller: Element | null = null;
    let dragging = false;
    let lastT = 0;
    // Release velocity: offset and time of the previous move sample
    let prevT = 0;
    let prevAt = 0;
    let speed = 0;

    const start = (y: number, from: Element | null) => {
      y0 = y;
      scroller = from?.closest('[data-slot="sheet-body"]') ?? null;
      dragging = false;
      lastT = prevT = prevAt = speed = 0;
    };
    const move = (y: number, e: Event) => {
      if (y0 === null) return;
      const dy = y - y0;
      if (!dragging) {
        if (Math.abs(dy) < SLOP) return;
        // Scroll inner content before dragging the sheet itself
        if (dy > 0 && scroller && scroller.scrollTop > 0) return void (y0 = null);
        const scrollsDown =
          scroller !== null &&
          scroller.scrollHeight > scroller.clientHeight + 2 &&
          scroller.scrollTop + scroller.clientHeight < scroller.scrollHeight - 1;
        if (dy < 0 && scrollsDown) return void (y0 = null);
        dragging = true;
        sh.style.transition = "none";
      }
      prevT = lastT;
      lastT = dy > 0 ? dy : dy * 0.3; // Rubber-band resistance upward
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
        if (flick || lastT > CLOSE_AT) {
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
      const from = e.target as Element | null;
      if (from?.closest("textarea, input, [contenteditable]")) {
        y0 = null;
        return;
      }
      start(e.touches[0]!.clientY, from);
    };
    const onTouchMove = (e: TouchEvent) => move(e.touches[0]!.clientY, e);
    const onPointerDown = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      const from = e.target as Element;
      // A captured pointer would take the click away from a button in the header
      if (!from.closest("[data-grab]") || from.closest("button, a")) return;
      start(e.clientY, from);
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
