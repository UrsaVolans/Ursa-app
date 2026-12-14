// Long press / mouse drag reorders milestones. setPointerCapture is attached only after drag starts (#221),
// and text selection is disabled on rows (#46).
import { type RefObject, useEffect, useRef } from "react";

const HOLD_MS = 420;
const TOUCH_SLOP = 8;
const MOUSE_SLOP = 6;

type Drag = {
  row: HTMLElement;
  rows: HTMLElement[];
  index: number;
  to: number;
  step: number;
  y0: number;
  dy: number;
  raf: number;
};

export function useMilestoneDrag({
  listRef,
  enabled,
  onReorder,
}: {
  listRef: RefObject<HTMLElement | null>;
  enabled: boolean;
  onReorder: (ids: string[]) => void;
}) {
  const onReorderRef = useRef(onReorder);
  useEffect(() => {
    onReorderRef.current = onReorder;
  });

  useEffect(() => {
    const list = listRef.current;
    if (!list || !enabled) return;

    let drag: Drag | null = null;
    let timer = 0;
    let sx = 0;
    let sy = 0;
    let armed = false;
    let suppressClick = false;
    let pointerId: number | null = null;

    const rows = () => [...list.querySelectorAll<HTMLElement>("[data-milestone-id]")];
    const cancelTimer = () => {
      clearTimeout(timer);
      timer = 0;
    };
    const ignoredTarget = (target: EventTarget | null) =>
      (target as Element | null)?.closest?.("button,input,textarea,[data-slot='menu']") != null;

    const paint = () => {
      if (!drag) return;
      drag.raf = 0;
      const { dy, index, step, row, rows: items } = drag;
      row.style.transform = `translate3d(0,${dy}px,0)`;
      const to = Math.max(0, Math.min(items.length - 1, index + Math.round(dy / step)));
      drag.to = to;
      items.forEach((item, i) => {
        if (item === row) return;
        let shift = 0;
        if (to > index && i > index && i <= to) shift = -step;
        if (to < index && i < index && i >= to) shift = step;
        item.style.transform = shift ? `translate3d(0,${shift}px,0)` : "";
      });
    };

    const startDrag = (y: number, row: HTMLElement) => {
      const items = rows();
      const index = items.indexOf(row);
      if (index < 0) return false;
      const gap = Number.parseFloat(getComputedStyle(list).rowGap) || 0;
      drag = {
        row,
        rows: items,
        index,
        to: index,
        step: row.getBoundingClientRect().height + gap,
        y0: y,
        dy: 0,
        raf: 0,
      };
      row.classList.add("is-drag");
      items.forEach((item) => item !== row && item.classList.add("is-shifting"));
      // Capture only after long press; otherwise mouse click on row buttons is lost.
      if (pointerId !== null) {
        try {
          row.setPointerCapture(pointerId);
        } catch {
          /* capture unsupported or pointer already released */
        }
      }
      return true;
    };

    const move = (y: number) => {
      if (!drag) return;
      drag.dy = y - drag.y0;
      if (!drag.raf) drag.raf = requestAnimationFrame(paint);
    };

    const endDrag = () => {
      if (!drag) return;
      const { index, dy, step, raf, rows: items } = drag;
      if (raf) cancelAnimationFrame(raf);
      const to = Math.max(0, Math.min(items.length - 1, index + Math.round(dy / step)));
      const ids = items.map((item) => item.dataset.milestoneId ?? "");
      const [moved] = ids.splice(index, 1);
      if (moved) ids.splice(to, 0, moved);
      items.forEach((item) => {
        item.classList.remove("is-drag", "is-shifting");
        item.style.transform = "";
      });
      drag = null;
      if (index !== to) onReorderRef.current(ids);
    };

    const arm = (x: number, y: number, row: HTMLElement) => {
      sx = x;
      sy = y;
      armed = false;
      cancelTimer();
      timer = window.setTimeout(() => {
        timer = 0;
        if (startDrag(sy, row)) {
          armed = true;
          suppressClick = true;
          try {
            navigator.vibrate?.(12);
          } catch {
            /* vibration is optional */
          }
        }
      }, HOLD_MS);
    };

    const finish = () => {
      cancelTimer();
      pointerId = null;
      if (armed) {
        armed = false;
        endDrag();
        window.setTimeout(() => {
          suppressClick = false;
        }, 50);
      }
    };

    const onTouchStart = (event: TouchEvent) => {
      if (event.touches.length !== 1 || ignoredTarget(event.target)) return;
      const row = (event.target as Element).closest<HTMLElement>("[data-milestone-id]");
      if (!row || !list.contains(row)) return;
      arm(event.touches[0]!.clientX, event.touches[0]!.clientY, row);
    };
    const onTouchMove = (event: TouchEvent) => {
      const touch = event.touches[0];
      if (!touch) return;
      if (armed) {
        event.preventDefault();
        move(touch.clientY);
      } else if (
        timer &&
        (Math.abs(touch.clientX - sx) > TOUCH_SLOP || Math.abs(touch.clientY - sy) > TOUCH_SLOP)
      ) {
        cancelTimer();
      }
    };
    const onPointerDown = (event: PointerEvent) => {
      if (event.pointerType !== "mouse" || event.button !== 0 || ignoredTarget(event.target))
        return;
      const row = (event.target as Element).closest<HTMLElement>("[data-milestone-id]");
      if (!row || !list.contains(row)) return;
      pointerId = event.pointerId;
      arm(event.clientX, event.clientY, row);
    };
    const onPointerMove = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      if (armed) move(event.clientY);
      else if (
        timer &&
        (Math.abs(event.clientX - sx) > MOUSE_SLOP || Math.abs(event.clientY - sy) > MOUSE_SLOP)
      ) {
        cancelTimer();
      }
    };
    const onPointerUp = (event: PointerEvent) => {
      if (event.pointerType === "mouse") finish();
    };
    const onClickCapture = (event: MouseEvent) => {
      if (!suppressClick) return;
      event.stopPropagation();
      event.preventDefault();
    };
    const onContextMenu = (event: Event) => {
      if ((event.target as Element)?.closest?.("[data-milestone-id]")) event.preventDefault();
    };

    list.addEventListener("touchstart", onTouchStart, { passive: true });
    list.addEventListener("touchmove", onTouchMove, { passive: false });
    list.addEventListener("touchend", finish);
    list.addEventListener("touchcancel", finish);
    list.addEventListener("pointerdown", onPointerDown);
    list.addEventListener("pointermove", onPointerMove);
    list.addEventListener("pointerup", onPointerUp);
    list.addEventListener("pointercancel", finish);
    list.addEventListener("click", onClickCapture, true);
    list.addEventListener("contextmenu", onContextMenu);
    return () => {
      cancelTimer();
      list.removeEventListener("touchstart", onTouchStart);
      list.removeEventListener("touchmove", onTouchMove);
      list.removeEventListener("touchend", finish);
      list.removeEventListener("touchcancel", finish);
      list.removeEventListener("pointerdown", onPointerDown);
      list.removeEventListener("pointermove", onPointerMove);
      list.removeEventListener("pointerup", onPointerUp);
      list.removeEventListener("pointercancel", finish);
      list.removeEventListener("click", onClickCapture, true);
      list.removeEventListener("contextmenu", onContextMenu);
    };
  }, [enabled, listRef]);
}
