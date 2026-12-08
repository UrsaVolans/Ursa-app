// Долгий тап ≈0,4 с захватывает карточку, дальше тянешь — как bindLongPress в app/js/spheres.js.
// Палец — touch, мышь — pointer. Быстрое движение до захвата — обычная прокрутка.
import { type RefObject, useEffect, useRef } from "react";

const HOLD_MS = 420;
const TOUCH_SLOP = 8;
const MOUSE_SLOP = 6;

type Drag = {
  idx: number;
  to: number;
  step: number;
  y0: number;
  dy: number;
  raf: number;
};

export function useLongPressReorder({
  listRef,
  itemSelector,
  enabled,
  onReorder,
  /** Зазор между карточками в px (сферы — sp-5=10, проекты — sp-6=12) */
  gapPx = 10,
}: {
  listRef: RefObject<HTMLElement | null>;
  /** Селектор карточек внутри списка */
  itemSelector: string;
  enabled: boolean;
  /** Новые id по порядку после отпускания; если место не сменилось — не зовём */
  onReorder: (ids: string[]) => void;
  gapPx?: number;
}) {
  const onReorderRef = useRef(onReorder);
  useEffect(() => {
    onReorderRef.current = onReorder;
  });

  useEffect(() => {
    const box = listRef.current;
    if (!box || !enabled) return;

    let drag: Drag | null = null;
    let timer = 0;
    let sx = 0;
    let sy = 0;
    let armed = false;
    let card: HTMLElement | null = null;
    let suppressClick = false;
    /** Мышь: pointerId только для setPointerCapture после долгого нажатия (не на pointerdown — иначе click уходит на карточку). */
    let mousePointerId: number | null = null;

    const cards = () => [...box.querySelectorAll<HTMLElement>(itemSelector)];

    const cancelTimer = () => {
      clearTimeout(timer);
      timer = 0;
    };

    const paint = () => {
      if (!drag || !card) return;
      drag.raf = 0;
      const { dy, idx, step } = drag;
      const list = cards();
      card.style.transform = `translate3d(0,${dy}px,0) scale(1.02)`;
      const to = Math.max(0, Math.min(list.length - 1, idx + Math.round(dy / step)));
      drag.to = to;
      list.forEach((c, i) => {
        if (c === card) return;
        let shift = 0;
        if (to > idx && i > idx && i <= to) shift = -step;
        if (to < idx && i < idx && i >= to) shift = step;
        c.style.transform = shift ? `translate3d(0,${shift}px,0)` : "";
      });
    };

    const startDrag = (y: number, el: HTMLElement) => {
      const list = cards();
      const idx = list.indexOf(el);
      if (idx < 0) return false;
      const step = el.offsetHeight + gapPx;
      drag = { idx, to: idx, step, y0: y, dy: 0, raf: 0 };
      card = el;
      el.classList.add("is-drag");
      list.forEach((c) => {
        if (c !== el) c.classList.add("is-shifting");
      });
      // Захват только когда перетаск начался — иначе мышиный click не доходит до кнопки внутри
      if (mousePointerId != null) {
        try {
          el.setPointerCapture(mousePointerId);
        } catch {
          /* ignore */
        }
      }
      return true;
    };

    const moveDrag = (y: number) => {
      if (!drag) return;
      drag.dy = y - drag.y0;
      if (!drag.raf) drag.raf = requestAnimationFrame(paint);
    };

    const endDrag = () => {
      if (!drag || !card) return;
      const { idx, to, raf } = drag;
      const list = cards();
      const ids = list.map((c) => c.dataset.id!).filter(Boolean);
      if (raf) cancelAnimationFrame(raf);
      const [moved] = ids.splice(idx, 1);
      if (moved) ids.splice(to, 0, moved);
      list.forEach((c) => {
        c.classList.remove("is-drag", "is-shifting");
        c.style.transform = "";
      });
      drag = null;
      card = null;
      if (idx !== to) onReorderRef.current(ids);
    };

    const arm = (x: number, y: number, el: HTMLElement) => {
      sx = x;
      sy = y;
      armed = false;
      cancelTimer();
      timer = window.setTimeout(() => {
        timer = 0;
        if (startDrag(sy, el)) {
          armed = true;
          suppressClick = true;
          try {
            navigator.vibrate?.(12);
          } catch {
            /* ignore */
          }
        }
      }, HOLD_MS);
    };

    const fin = () => {
      cancelTimer();
      mousePointerId = null;
      if (armed) {
        armed = false;
        endDrag();
        setTimeout(() => {
          suppressClick = false;
        }, 50);
      }
    };

    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length !== 1) return;
      const el = (e.target as Element).closest<HTMLElement>(itemSelector);
      if (!el || !box.contains(el)) return;
      arm(e.touches[0]!.clientX, e.touches[0]!.clientY, el);
    };
    const onTouchMove = (e: TouchEvent) => {
      const t = e.touches[0]!;
      if (armed) {
        e.preventDefault();
        moveDrag(t.clientY);
        return;
      }
      if (
        timer &&
        (Math.abs(t.clientX - sx) > TOUCH_SLOP || Math.abs(t.clientY - sy) > TOUCH_SLOP)
      ) {
        cancelTimer();
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" || e.button !== 0) return;
      const el = (e.target as Element).closest<HTMLElement>(itemSelector);
      if (!el || !box.contains(el)) return;
      mousePointerId = e.pointerId;
      arm(e.clientX, e.clientY, el);
    };
    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      if (armed) {
        moveDrag(e.clientY);
        return;
      }
      if (
        timer &&
        (Math.abs(e.clientX - sx) > MOUSE_SLOP || Math.abs(e.clientY - sy) > MOUSE_SLOP)
      ) {
        cancelTimer();
      }
    };
    const onPointerUp = (e: PointerEvent) => {
      if (e.pointerType === "mouse") fin();
    };

    const onClickCapture = (e: MouseEvent) => {
      if (!suppressClick) return;
      e.stopPropagation();
      e.preventDefault();
    };

    const onContextMenu = (e: Event) => e.preventDefault();

    box.addEventListener("touchstart", onTouchStart, { passive: true });
    box.addEventListener("touchmove", onTouchMove, { passive: false });
    box.addEventListener("touchend", fin);
    box.addEventListener("touchcancel", fin);
    box.addEventListener("pointerdown", onPointerDown);
    box.addEventListener("pointermove", onPointerMove);
    box.addEventListener("pointerup", onPointerUp);
    box.addEventListener("click", onClickCapture, true);
    box.addEventListener("contextmenu", onContextMenu);
    return () => {
      cancelTimer();
      box.removeEventListener("touchstart", onTouchStart);
      box.removeEventListener("touchmove", onTouchMove);
      box.removeEventListener("touchend", fin);
      box.removeEventListener("touchcancel", fin);
      box.removeEventListener("pointerdown", onPointerDown);
      box.removeEventListener("pointermove", onPointerMove);
      box.removeEventListener("pointerup", onPointerUp);
      box.removeEventListener("click", onClickCapture, true);
      box.removeEventListener("contextmenu", onContextMenu);
    };
  }, [listRef, itemSelector, enabled, gapPx]);
}
