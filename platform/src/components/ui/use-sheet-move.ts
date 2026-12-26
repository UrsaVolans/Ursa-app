// Movement of a sheet and of the menu of a sphere (#723): it comes from below, follows the finger down and
// stretches a little when pulled up, can be caught while it comes in, goes on with the speed it was let go
// with, and its backdrop lightens on the way. The movement is the one of the summary panels (lib/glide.ts). The sheet stays mounted until it has
// left. With Reduce Motion it follows the finger and changes at once otherwise.
import { type RefCallback, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  FLICK,
  type Finger,
  type Glide,
  SLOP,
  fingerSpeed,
  glide,
  glideFrames,
  stretch,
} from "~/lib/glide";

// Pulled down by more than this, in px, the sheet closes; a flick closes it from a shorter way (#534).
// It is the way of the finger: a sheet caught while it comes in does not close by itself
const CLOSE_AT = 110;
const FLICK_MIN = 40;

const calm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Below its place the sheet moves; above it only its top edge rises, so that no gap opens under it. */
const seen = (y: number, height: number) =>
  y < 0 ? `scaleY(${(1 - y / height).toFixed(5)})` : `translateY(${y.toFixed(2)}px)`;

/** Moves one sheet and its backdrop; place 0 is the open sheet, further places lie below it. */
function mover(sheet: HTMLElement, backdrop: () => HTMLElement | null) {
  let place = 0;
  let run: { sheet: Animation; backdrop?: Animation; glide: Glide } | null = null;

  /** From the open sheet to the one that is out of sight with its shadow */
  const away = () => {
    const below = window.innerHeight - sheet.offsetTop - sheet.offsetHeight;
    return sheet.offsetHeight * 1.05 + Math.max(0, below);
  };
  const light = (y: number, whole: number) => 1 - Math.min(1, Math.max(0, y / whole));

  const put = (y: number) => {
    place = y;
    sheet.style.transform = y ? seen(y, sheet.offsetHeight) : "";
    const el = backdrop();
    if (el) el.style.opacity = y > 0 ? String(light(y, away())) : "";
  };

  /** Stops it where it is seen; returns the speed it had. */
  const halt = () => {
    if (!run) return 0;
    const t = Number(run.sheet.currentTime ?? 0);
    const { glide } = run;
    run.sheet.cancel();
    run.backdrop?.cancel();
    run = null;
    put(glide.at(t));
    return glide.speedAt(t);
  };

  const go = (to: number, speed: number, rest: number, then?: () => void) => {
    const whole = away();
    const height = sheet.offsetHeight;
    const g = glide(place, to, speed, rest);
    const from = place;
    put(to);
    if (from === to || calm()) return then?.();
    const timing = { duration: g.ms };
    const move = sheet.animate(
      glideFrames(g, (y) => ({ transform: seen(from < 0 ? Math.min(y, -1e-6) : y, height) })),
      timing,
    );
    const fade = backdrop()?.animate(
      glideFrames(g, (y) => ({ opacity: light(y, whole) })),
      timing,
    );
    run = { sheet: move, backdrop: fade, glide: g };
    move.onfinish = () => {
      if (run?.sheet !== move) return;
      run = null;
      then?.();
    };
  };

  return {
    put,
    halt,
    place: () => place,
    /** Below the screen, before it is painted for the first time */
    hide: () => put(away()),
    come: (speed = halt()) => go(0, speed, 0.5),
    leave: (speed: number, then: () => void) => {
      const had = halt();
      const whole = away();
      // The last part of the way is only the shadow
      go(whole, speed || had, whole * 0.02, then);
    },
  };
}
type Mover = ReturnType<typeof mover>;

/** The press lies on the sheet. WebKit now and then misses a sheet in the moment its movement ends and
 *  gives the press to the backdrop, which would close the sheet. */
export function pressedOn(sheet: HTMLElement | null, e: PointerEvent) {
  const box = sheet?.getBoundingClientRect();
  if (!box) return false;
  return (
    e.clientX >= box.left &&
    e.clientX <= box.right &&
    e.clientY >= box.top &&
    e.clientY <= box.bottom
  );
}

/**
 * @returns `shown`: render the sheet, also while it leaves; `ref` for the sheet and `backdrop` for
 * its backdrop. Both are drawn by the caller, with `forceMount` for Radix.
 */
export function useSheetMove(open: boolean, onClose: () => void) {
  const [shown, setShown] = useState(open);
  if (open && !shown) setShown(true);
  const [sheet, setSheet] = useState<HTMLElement | null>(null);
  const backdropRef = useRef<HTMLElement | null>(null);
  const moverRef = useRef<Mover | null>(null);
  /** Speed of the finger that closed the sheet */
  const thrown = useRef(0);

  useLayoutEffect(() => {
    if (!sheet) return;
    const m = mover(sheet, () => backdropRef.current);
    moverRef.current = m;
    m.hide();
    return () => {
      m.halt();
      moverRef.current = null;
    };
  }, [sheet]);

  useLayoutEffect(() => {
    const m = moverRef.current;
    if (!sheet || !m) return;
    if (open) return m.come();
    const speed = thrown.current;
    thrown.current = 0;
    m.leave(speed, () => setShown(false));
  }, [sheet, open]);

  usePull(sheet, open, moverRef, (speed) => {
    thrown.current = speed;
    onClose();
  });

  const backdrop: RefCallback<HTMLElement> = useCallback((el) => {
    backdropRef.current = el;
  }, []);
  return { shown, sheet, ref: setSheet, backdrop };
}

/**
 * Pull by touch, or by the mouse on the handle and the header. A pull that starts in the body scrolls it
 * first; a pull that starts on the handle or the header always moves the sheet.
 */
function usePull(
  sh: HTMLElement | null,
  open: boolean,
  moverRef: { readonly current: Mover | null },
  onClose: (speed: number) => void,
) {
  // Latest values without binding the listeners again in the middle of a gesture
  const now = useRef({ open, onClose });
  useLayoutEffect(() => {
    now.current = { open, onClose };
  });

  useEffect(() => {
    if (!sh) return;
    let y0: number | null = null;
    // The body when the gesture began inside it
    let scroller: Element | null = null;
    let finger: Finger = fingerSpeed();
    /** Place of the sheet when the finger took it; null while it did not */
    let from: number | null = null;
    let pulled = 0;

    const start = (y: number, target: Element | null, at: number) => {
      if (!now.current.open) return;
      y0 = y;
      scroller = target?.closest('[data-slot="sheet-body"]') ?? null;
      from = null;
      finger = fingerSpeed();
      finger.move(y, at);
    };
    const move = (y: number, e: Event) => {
      const m = moverRef.current;
      if (y0 === null || !m) return;
      finger.move(y, e.timeStamp);
      if (from === null) {
        const dy = y - y0;
        if (Math.abs(dy) < SLOP) return;
        // Scroll inner content before dragging the sheet itself
        if (dy > 0 && scroller && scroller.scrollTop > 0) return void (y0 = null);
        const scrollsDown =
          scroller !== null &&
          scroller.scrollHeight > scroller.clientHeight + 2 &&
          scroller.scrollTop + scroller.clientHeight < scroller.scrollHeight - 1;
        if (dy < 0 && scrollsDown) return void (y0 = null);
        // Also in the middle of coming in: the sheet stays under the finger
        m.halt();
        from = m.place();
        y0 = y;
      }
      pulled = y - y0;
      const place = from + pulled;
      m.put(place > 0 ? place : -stretch(-place));
      if (e.cancelable) e.preventDefault();
    };
    const end = (e: Event) => {
      const m = moverRef.current;
      const taken = from !== null;
      y0 = from = null;
      if (!taken || !m) return;
      const speed = finger.at(e.timeStamp);
      const leaves = speed > FLICK ? pulled > FLICK_MIN : speed > -FLICK && pulled > CLOSE_AT;
      if (!leaves) return m.come(speed);
      now.current.onClose(speed);
      // The caller may keep the sheet open
      requestAnimationFrame(() => {
        if (now.current.open) moverRef.current?.come(0);
      });
    };

    // Touches inside a text field place the caret, select or scroll the field: never drag the sheet
    // from there, or the caret jumps while typing (#500).
    const onTouchStart = (e: TouchEvent) => {
      const target = e.target as Element | null;
      if (target?.closest("textarea, input, [contenteditable]")) {
        y0 = null;
        return;
      }
      start(e.touches[0]!.clientY, target, e.timeStamp);
    };
    const onTouchMove = (e: TouchEvent) => move(e.touches[0]!.clientY, e);
    const onPointerDown = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      const target = e.target as Element;
      // A captured pointer would take the click away from a button in the header
      if (!target.closest("[data-grab]") || target.closest("button, a")) return;
      start(e.clientY, target, e.timeStamp);
      sh.setPointerCapture(e.pointerId);
    };
    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType === "mouse") move(e.clientY, e);
    };
    const onPointerUp = (e: PointerEvent) => {
      if (e.pointerType === "mouse") end(e);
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
  }, [sh, moverRef]);
}
