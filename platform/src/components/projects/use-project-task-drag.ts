// Long press / mouse drag: "Next step" slot on the project screen (startPjDrag in app/js/milestones.js).
// Pointer capture is taken only once dragging starts (#221).
// Applies to task cards, not notes (#46) or the completion ring.
import { type RefObject, useEffect, useRef } from "react";

const HOLD_MS = 420;
const TOUCH_SLOP = 8;
const MOUSE_SLOP = 6;
const CLEAR_DY = 40;

export type ProjectDragResult =
  | { kind: "set"; taskId: string }
  | { kind: "clear"; taskId: string }
  | { kind: "cancel" };

type Drag = {
  wrap: HTMLElement;
  y0: number;
  dy: number;
  raf: number;
  fromSlot: boolean;
  overSlot: boolean;
  overZone: boolean;
  zone: HTMLElement | null;
  tempZone: boolean;
};

export function useProjectTaskDrag({
  boxRef,
  enabled,
  onDrop,
}: {
  boxRef: RefObject<HTMLElement | null>;
  enabled: boolean;
  onDrop: (result: ProjectDragResult) => void;
}) {
  const onDropRef = useRef(onDrop);
  useEffect(() => {
    onDropRef.current = onDrop;
  });

  useEffect(() => {
    const box = boxRef.current;
    if (!box || !enabled) return;

    let drag: Drag | null = null;
    let timer = 0;
    let sx = 0;
    let sy = 0;
    let armed = false;
    let suppressClick = false;
    let mousePointerId: number | null = null;
    let captureEl: HTMLElement | null = null;

    const cancelTimer = () => {
      clearTimeout(timer);
      timer = 0;
    };

    const slotEl = () => box.querySelector<HTMLElement>('[data-slot="pjslot"]');

    const ensureZone = (key: "dated" | "some"): HTMLElement => {
      let zone = box.querySelector<HTMLElement>(`[data-sec="${key}"]`);
      if (zone) return zone;
      zone = document.createElement("div");
      zone.className = "pjsec tmpzone";
      zone.dataset.sec = key;
      zone.dataset.slot = "pjsec";
      const head = document.createElement("div");
      head.className = "parthead";
      const h2 = document.createElement("h2");
      h2.textContent = (key === "dated" ? "С датой" : "Когда-нибудь").toUpperCase();
      head.append(h2);
      zone.append(head);
      const next = box.querySelector('[data-sec="next"]');
      if (next?.nextSibling) next.parentElement!.insertBefore(zone, next.nextSibling);
      else box.append(zone);
      return zone;
    };

    const paint = () => {
      if (!drag) return;
      drag.raf = 0;
      const { wrap, dy, fromSlot } = drag;
      wrap.style.transform = `translate3d(0,${dy}px,0) scale(1.02)`;
      const r = wrap.getBoundingClientRect();
      const cy = r.top + r.height / 2;
      if (fromSlot && drag.zone) {
        const b = drag.zone.getBoundingClientRect();
        const over = cy > b.top - 24 && cy < b.bottom + 24;
        drag.zone.classList.toggle("over", over);
        drag.overZone = over;
        return;
      }
      const slot = slotEl();
      if (!slot) return;
      const b = slot.getBoundingClientRect();
      const over = cy > b.top - 24 && cy < b.bottom + 24;
      slot.classList.toggle("over", over);
      drag.overSlot = over;
    };

    const startDrag = (y: number, wrap: HTMLElement) => {
      const fromSlot = !!wrap.closest('[data-slot="pjslot"]');
      let zone: HTMLElement | null = null;
      let tempZone = false;
      if (fromSlot) {
        const hasDate = wrap.dataset.hasDate === "1";
        const key = hasDate ? "dated" : "some";
        const existed = !!box.querySelector(`[data-sec="${key}"]`);
        zone = ensureZone(key);
        tempZone = !existed;
        zone.classList.add("target");
      }
      drag = {
        wrap,
        y0: y,
        dy: 0,
        raf: 0,
        fromSlot,
        overSlot: false,
        overZone: false,
        zone,
        tempZone,
      };
      wrap.classList.add("is-drag");
      if (mousePointerId != null && captureEl) {
        try {
          captureEl.setPointerCapture(mousePointerId);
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
      if (!drag) return;
      // The final move may not have painted yet (rAF) — flush it now so the slot target is not lost.
      if (drag.raf) {
        cancelAnimationFrame(drag.raf);
        paint();
      }
      const { wrap, fromSlot, dy, overSlot, zone, tempZone } = drag;
      drag = null;
      wrap.classList.remove("is-drag");
      wrap.style.transform = "";
      const slot = slotEl();
      slot?.classList.remove("over");
      zone?.classList.remove("over", "target");
      if (tempZone && zone && !zone.querySelector('[data-slot="twrap"]')) {
        zone.remove();
      }
      const taskId = wrap.dataset.id;
      if (!taskId) {
        onDropRef.current({ kind: "cancel" });
        return;
      }
      // Leaving the slot: dragging far enough clears it; the zone only highlights, it is not required (endPjDrag).
      if (fromSlot && Math.abs(dy) > CLEAR_DY) {
        onDropRef.current({ kind: "clear", taskId });
        return;
      }
      if (!fromSlot && overSlot) {
        onDropRef.current({ kind: "set", taskId });
        return;
      }
      onDropRef.current({ kind: "cancel" });
    };

    const arm = (x: number, y: number, wrap: HTMLElement, card: HTMLElement) => {
      sx = x;
      sy = y;
      armed = false;
      captureEl = card;
      cancelTimer();
      timer = window.setTimeout(() => {
        timer = 0;
        if (startDrag(sy, wrap)) {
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
      captureEl = null;
      if (armed) {
        armed = false;
        endDrag();
        setTimeout(() => {
          suppressClick = false;
        }, 50);
      }
    };

    const wrapFromEvent = (
      target: EventTarget | null,
    ): { wrap: HTMLElement; card: HTMLElement } | null => {
      const el = target as Element | null;
      if (!el?.closest) return null;
      if (el.closest('[data-slot="tnote"]')) return null;
      if (el.closest('[data-slot="ring"]')) return null;
      const card = el.closest<HTMLElement>('[data-slot="card"]');
      if (!card || !box.contains(card)) return null;
      const wrap = card.closest<HTMLElement>('[data-slot="twrap"]');
      if (!wrap || !box.contains(wrap) || wrap.dataset.open !== "1") return null;
      return { wrap, card };
    };

    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length !== 1) return;
      const hit = wrapFromEvent(e.target);
      if (!hit) return;
      arm(e.touches[0]!.clientX, e.touches[0]!.clientY, hit.wrap, hit.card);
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
      const hit = wrapFromEvent(e.target);
      if (!hit) return;
      mousePointerId = e.pointerId;
      arm(e.clientX, e.clientY, hit.wrap, hit.card);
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
    const onContextMenu = (e: Event) => {
      if ((e.target as Element)?.closest?.('[data-slot="card"]')) e.preventDefault();
    };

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
  }, [boxRef, enabled]);
}
