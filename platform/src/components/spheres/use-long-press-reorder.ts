// Long press (~0.4s) grabs a card for dragging — matches bindLongPress in prototype
// Touch for fingers, pointer for mouse. Fast movement before hold triggers normal scrolling.
import { type RefObject, useEffect, useRef } from "react";

const HOLD_MS = 420;
const TOUCH_SLOP = 8;
const MOUSE_SLOP = 6;

type Drag = {
  idx: number;
  to: number;
  /** Card positions at the start of the drag: slots the cards move between. */
  slots: { x: number; y: number }[];
  x0: number;
  y0: number;
  dx: number;
  dy: number;
  raf: number;
};

export function useLongPressReorder({
  listRef,
  itemSelector,
  enabled,
  onReorder,
}: {
  listRef: RefObject<HTMLElement | null>;
  /** Card selector within the list */
  itemSelector: string;
  enabled: boolean;
  /** New ordered id list on drop; omitted if position did not change */
  onReorder: (ids: string[]) => void;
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
    /** Mouse: pointerId saved only for setPointerCapture after hold (not on pointerdown, or card clicks are swallowed). */
    let mousePointerId: number | null = null;

    const cards = () => [...box.querySelectorAll<HTMLElement>(itemSelector)];

    const cancelTimer = () => {
      clearTimeout(timer);
      timer = 0;
    };

    const paint = () => {
      if (!drag || !card) return;
      drag.raf = 0;
      const { dx, dy, idx, slots } = drag;
      const list = cards();
      card.style.transform = `translate3d(${dx}px,${dy}px,0) scale(1.02)`;
      const from = slots[idx]!;
      const dist = (s: { x: number; y: number }) =>
        Math.hypot(from.x + dx - s.x, from.y + dy - s.y);
      let to = idx;
      slots.forEach((s, i) => {
        if (dist(s) < dist(slots[to]!)) to = i;
      });
      drag.to = to;
      list.forEach((c, i) => {
        if (c === card) return;
        let at = i;
        if (to > idx && i > idx && i <= to) at = i - 1;
        if (to < idx && i < idx && i >= to) at = i + 1;
        const a = slots[i];
        const b = slots[at];
        c.style.transform =
          a && b && at !== i ? `translate3d(${b.x - a.x}px,${b.y - a.y}px,0)` : "";
      });
    };

    const startDrag = (x: number, y: number, el: HTMLElement) => {
      const list = cards();
      const idx = list.indexOf(el);
      if (idx < 0) return false;
      const slots = list.map((c) => {
        const r = c.getBoundingClientRect();
        return { x: r.left, y: r.top };
      });
      drag = { idx, to: idx, slots, x0: x, y0: y, dx: 0, dy: 0, raf: 0 };
      card = el;
      el.classList.add("is-drag");
      list.forEach((c) => {
        if (c !== el) c.classList.add("is-shifting");
      });
      // Capture only once dragging starts; otherwise mouse click fails to reach inner buttons
      if (mousePointerId != null) {
        try {
          el.setPointerCapture(mousePointerId);
        } catch {
          /* ignore */
        }
      }
      return true;
    };

    const moveDrag = (x: number, y: number) => {
      if (!drag) return;
      drag.dx = x - drag.x0;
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
        if (startDrag(sx, sy, el)) {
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
        moveDrag(t.clientX, t.clientY);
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
        moveDrag(e.clientX, e.clientY);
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
  }, [listRef, itemSelector, enabled]);
}
