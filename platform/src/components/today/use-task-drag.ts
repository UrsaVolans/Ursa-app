// Долгий тап / мышь: перетаскивание дел между блоками (startTaskDrag в app/js/today.js).
// Захват на карточке ([data-slot=card]), не на заметке — долгий тап по заметке выделяет текст (#46).
// Список «Сегодня» прокручивается сам ([data-slot="today-scroll"], шторка сводки, этап 2):
// у его краёв список докручивается, а дело остаётся под пальцем. Если жест забрала шторка
// (touchmove уже отменён), долгое нажатие не срабатывает.
import { type RefObject, useEffect, useRef } from "react";
import { edgeSpeed } from "~/lib/day-summary";

const HOLD_MS = 420;
const TOUCH_SLOP = 8;
const MOUSE_SLOP = 6;
/** Полоса у края списка, где он докручивается, и самая большая скорость (px/с) */
const EDGE_PX = 64;
const EDGE_SPEED = 900;

export type TaskDropResult = {
  taskId: string;
  fromKey: string | null;
  toKey: string;
  /** id дел в целевом блоке после вставки (включая перетащенное) */
  orderedIds: string[];
};

type Drag = {
  wrap: HTMLElement;
  y0: number;
  /** где сейчас палец (clientY) */
  y: number;
  dy: number;
  raf: number;
  target: HTMLElement | null;
  index: number;
  from: string | null;
  others: HTMLElement[];
  /** прокручиваемый список и его прокрутка в начале */
  scroller: HTMLElement | null;
  s0: number;
  /** кадр автопрокрутки и время прошлого кадра */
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

    /** Дело под пальцем: сдвиг пальца плюс то, на сколько докрутился список. */
    const follow = (d: Drag) => {
      d.dy = d.y - d.y0 + (d.scroller ? d.scroller.scrollTop - d.s0 : 0);
    };

    /** Палец у края списка — докручиваем его каждый кадр, пока палец там. */
    const autoScroll = (now: number) => {
      const d = drag;
      if (!d?.scroller) return;
      const r = d.scroller.getBoundingClientRect();
      // Низ списка закрыт нижней панелью — край там, где она начинается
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
      const scroller = wrap.closest<HTMLElement>('[data-slot="today-scroll"]');
      drag = {
        wrap,
        y0: y,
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
      return true;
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
      // Последний сдвиг мог не успеть отрисоваться (rAF) — дорисовываем сразу, иначе теряется место.
      if (drag.raf) {
        cancelAnimationFrame(drag.raf);
        paint();
      }
      if (drag.auto) cancelAnimationFrame(drag.auto);
      const { wrap, target, index, others, from } = drag;
      drag = null;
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

    /** Карточка дела, не заметка и не кольцо «сделано». */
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
      if (!wrap || !box.contains(wrap)) return null;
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
      // Жест уже забрала шторка сводки (summary-pulldown) — это не долгое нажатие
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
