// Короткий тап vs долгий тап (app/js/habits.js → onTapOrHold).
// Долгий тап открывает ручной ввод; после hold клик не срабатывает.
// Колбэки в ref — эффект не пересоздаётся на каждый рендер (замечание Halti).
import { type RefObject, useEffect, useRef } from "react";

const HOLD_MS = 500;
const SLOP = 8;

export function useTapOrHold(
  ref: RefObject<HTMLElement | null>,
  tap: () => void,
  hold: (() => void) | null,
) {
  const tapRef = useRef(tap);
  const holdRef = useRef(hold);
  useEffect(() => {
    tapRef.current = tap;
    holdRef.current = hold;
  });

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let timer = 0;
    let held = false;
    let x = 0;
    let y = 0;
    const stop = () => clearTimeout(timer);

    const onDown = (e: PointerEvent) => {
      stop();
      held = false;
      x = e.clientX;
      y = e.clientY;
      if (holdRef.current && !e.button) {
        timer = window.setTimeout(() => {
          held = true;
          holdRef.current?.();
        }, HOLD_MS);
      }
    };
    const onMove = (e: PointerEvent) => {
      if (Math.hypot(e.clientX - x, e.clientY - y) > SLOP) stop();
    };
    const onUp = () => stop();
    const onTouchEnd = (e: TouchEvent) => {
      if (held && e.cancelable) e.preventDefault();
    };
    const onContext = (e: Event) => e.preventDefault();
    const onClick = (e: MouseEvent) => {
      e.stopPropagation();
      if (held) {
        held = false;
        return;
      }
      tapRef.current();
    };

    el.addEventListener("pointerdown", onDown);
    el.addEventListener("pointermove", onMove);
    el.addEventListener("pointerup", onUp);
    el.addEventListener("pointercancel", onUp);
    el.addEventListener("pointerleave", onUp);
    el.addEventListener("touchend", onTouchEnd);
    el.addEventListener("contextmenu", onContext);
    el.addEventListener("click", onClick);
    return () => {
      stop();
      el.removeEventListener("pointerdown", onDown);
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerup", onUp);
      el.removeEventListener("pointercancel", onUp);
      el.removeEventListener("pointerleave", onUp);
      el.removeEventListener("touchend", onTouchEnd);
      el.removeEventListener("contextmenu", onContext);
      el.removeEventListener("click", onClick);
    };
  }, [ref]);
}
