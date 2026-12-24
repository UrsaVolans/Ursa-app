// Dragging a row to another part of the list: hold a row, or move the grip of Now / Later at once.
// A hold on a control or on a note is not a drag: the note can be selected (#46).
// Today list scrolls inside its own container ([data-slot="panel-scroll"], summary sheet stage 2):
// near its edges it auto-scrolls while keeping the task under the finger. If the summary sheet
// already claimed the gesture (touchmove defaultPrevented), long press does not activate.
import { type RefObject, useEffect, useRef } from "react";
import { edgeSpeed } from "~/lib/day-summary";

const HOLD_MS = 420;
const TOUCH_SLOP = 8;
const MOUSE_SLOP = 6;
/** The grip drags without waiting; less than this is still a tap */
const GRIP_SLOP = 4;
/** Parts of a row that keep a hold for themselves */
export const NOT_A_HANDLE = [
  "ring",
  "habit-box",
  "habit-step",
  "habit-value",
  "row-timer",
  "now-btn",
  "tnote",
  "tnote-btn",
]
  .map((s) => `[data-slot="${s}"]`)
  .join();
/** Edge zone where list auto-scrolls and maximum scroll speed (px/s) */
const EDGE_PX = 64;
const EDGE_SPEED = 900;

export type TaskDropResult = {
  taskId: string;
  fromKey: string | null;
  toKey: string;
  /** Task ids in the target block after drop (including dragged task) */
  orderedIds: string[];
};

type Drag = {
  wrap: HTMLElement;
  y0: number;
  /** current pointer position (clientY) */
  y: number;
  dy: number;
  raf: number;
  target: HTMLElement | null;
  index: number;
  from: string | null;
  others: HTMLElement[];
  /** scrollable list container and its initial scrollTop */
  scroller: HTMLElement | null;
  s0: number;
  /** auto-scroll rAF id and previous frame timestamp */
  auto: number;
  autoT: number;
};

export function useTaskDrag({
  boxRef,
  enabled,
  onDrop,
}: {
  boxRef: RefObject<HTMLElement | null>;
  enabled: boolean;
  onDrop: (result: TaskDropResult) => void;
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
    /** Row whose grip is held and has not moved yet */
    let grip: HTMLElement | null = null;
    let suppressClick = false;
    let mousePointerId: number | null = null;
    let captureEl: HTMLElement | null = null;

    const cancelTimer = () => {
      clearTimeout(timer);
      timer = 0;
    };

    const paint = () => {
      if (!drag) return;
      drag.raf = 0;
      const { wrap, dy } = drag;
      wrap.style.transform = `translate3d(0,${dy}px,0) scale(1.02)`;
      const r = wrap.getBoundingClientRect();
      const cy = r.top + r.height / 2;
      const parts = [...box.querySelectorAll<HTMLElement>('[data-slot="part"]')];
      let best: HTMLElement | null = null;
      for (const p of parts) {
        const b = p.getBoundingClientRect();
        if (cy >= b.top - 20 && cy <= b.bottom + 20) best = p;
      }
      for (const p of parts) p.classList.toggle("is-dropon", p === best);
      drag.target = best;
      if (best) {
        const others = [...best.querySelectorAll<HTMLElement>('[data-slot="twrap"]')].filter(
          (w) => w !== wrap,
        );
        let idx = others.length;
        for (let i = 0; i < others.length; i++) {
          const b = others[i]!.getBoundingClientRect();
          if (cy < b.top + b.height / 2) {
            idx = i;
            break;
          }
        }
        drag.index = idx;
        drag.others = others;
      }
    };

    /** Keep task aligned under finger: pointer delta plus list scroll delta. */
    const follow = (d: Drag) => {
      d.dy = d.y - d.y0 + (d.scroller ? d.scroller.scrollTop - d.s0 : 0);
    };

    /** Auto-scroll each frame while pointer stays near the edge of the list. */
    const autoScroll = (now: number) => {
      const d = drag;
      if (!d?.scroller) return;
      const r = d.scroller.getBoundingClientRect();
      // Bottom of the list sits behind the bottom bar — effective bottom edge starts there
      const dock = document.querySelector('[data-slot="navdock"]')?.getBoundingClientRect();
      const bottom = dock ? Math.min(r.bottom, dock.top) : r.bottom;
      const v = edgeSpeed(d.y, r.top, bottom, EDGE_PX, EDGE_SPEED);
      const dt = d.autoT ? Math.min(0.05, (now - d.autoT) / 1000) : 0;
      d.autoT = now;
      if (!v) {
        d.auto = 0;
        d.autoT = 0;
        return;
      }
      const before = d.scroller.scrollTop;
      d.scroller.scrollTop = before + v * dt;
      if (d.scroller.scrollTop !== before) {
        follow(d);
        if (d.raf) cancelAnimationFrame(d.raf);
        paint();
      }
      d.auto = requestAnimationFrame(autoScroll);
    };

    const startDrag = (y: number, wrap: HTMLElement) => {
      const fromPart = wrap.closest<HTMLElement>('[data-slot="part"]');
      const scroller = wrap.closest<HTMLElement>('[data-slot="panel-scroll"]');
      // Parts without rows appear now; the row itself stays under the finger
      const top = wrap.getBoundingClientRect().top;
      box.setAttribute("data-dragging", "");
      const shift = wrap.getBoundingClientRect().top - top;
      drag = {
        wrap,
        y0: y + shift,
        y,
        dy: 0,
        raf: 0,
        target: null,
        index: 0,
        from: fromPart?.dataset.g ?? null,
        others: [],
        scroller,
        s0: scroller?.scrollTop ?? 0,
        auto: 0,
        autoT: 0,
      };
      wrap.classList.add("is-drag");
      if (mousePointerId != null && captureEl) {
        try {
          captureEl.setPointerCapture(mousePointerId);
        } catch {
          /* ignore */
        }
      }
      follow(drag);
      paint();
    };

    const moveDrag = (y: number) => {
      if (!drag) return;
      drag.y = y;
      follow(drag);
      if (!drag.raf) drag.raf = requestAnimationFrame(paint);
      if (!drag.auto && drag.scroller) drag.auto = requestAnimationFrame(autoScroll);
    };

    const endDrag = () => {
      if (!drag) return;
      // The final move may not have painted yet (rAF) — flush it now so drop target is not lost.
      if (drag.raf) {
        cancelAnimationFrame(drag.raf);
        paint();
      }
      if (drag.auto) cancelAnimationFrame(drag.auto);
      const { wrap, target, index, others, from } = drag;
      drag = null;
      box.removeAttribute("data-dragging");
      wrap.classList.remove("is-drag");
      wrap.style.transform = "";
      box.querySelectorAll('[data-slot="part"]').forEach((p) => p.classList.remove("is-dropon"));
      const toKey = target?.dataset.g;
      const taskId = wrap.dataset.id;
      if (!toKey || !taskId) return;
      const ids = others.map((w) => w.dataset.id!).filter(Boolean);
      ids.splice(index, 0, taskId);
      onDropRef.current({ taskId, fromKey: from, toKey, orderedIds: ids });
    };

    const lift = (wrap: HTMLElement) => {
      startDrag(sy, wrap);
      armed = true;
      suppressClick = true;
      try {
        navigator.vibrate?.(12);
      } catch {
        /* ignore */
      }
    };

    const arm = (x: number, y: number, hit: { wrap: HTMLElement; grip: boolean }) => {
      sx = x;
      sy = y;
      armed = false;
      captureEl = hit.wrap;
      cancelTimer();
      grip = hit.grip ? hit.wrap : null;
      if (hit.grip) return;
      timer = window.setTimeout(() => {
        timer = 0;
        lift(hit.wrap);
      }, HOLD_MS);
    };
    /** The grip moved: the row goes with it at once. */
    const pullGrip = (y: number) => {
      if (!grip || armed || Math.abs(y - sy) < GRIP_SLOP) return;
      const wrap = grip;
      grip = null;
      lift(wrap);
    };

    const fin = () => {
      cancelTimer();
      grip = null;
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

    /** The row under the pointer, unless the pointer is on one of its controls. */
    const rowOf = (target: EventTarget | null): { wrap: HTMLElement; grip: boolean } | null => {
      if (!(target instanceof Element)) return null;
      const wrap = target.closest<HTMLElement>('[data-slot="twrap"]');
      if (!wrap || !box.contains(wrap) || target.closest(NOT_A_HANDLE)) return null;
      return { wrap, grip: !!target.closest('[data-slot="grip"]') };
    };

    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length !== 1) return;
      const hit = rowOf(e.target);
      if (hit) arm(e.touches[0]!.clientX, e.touches[0]!.clientY, hit);
    };
    const onTouchMove = (e: TouchEvent) => {
      const t = e.touches[0]!;
      pullGrip(t.clientY);
      if (armed) {
        e.preventDefault();
        moveDrag(t.clientY);
        return;
      }
      // Summary sheet (summary-pulldown) already claimed the gesture — not a long press
      if (timer && e.defaultPrevented) return cancelTimer();
      if (
        timer &&
        (Math.abs(t.clientX - sx) > TOUCH_SLOP || Math.abs(t.clientY - sy) > TOUCH_SLOP)
      ) {
        cancelTimer();
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" || e.button !== 0) return;
      const hit = rowOf(e.target);
      if (!hit) return;
      mousePointerId = e.pointerId;
      arm(e.clientX, e.clientY, hit);
    };
    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      pullGrip(e.clientY);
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
      if (rowOf(e.target)) e.preventDefault();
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
      if (drag?.auto) cancelAnimationFrame(drag.auto);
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
