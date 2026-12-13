// Шторка «Сфер» (Variant 2): колесо баланса выезжает между шапкой и панелью со списком — как сводка
// на «Сегодня», но проще: страница прокручивается целиком, тянуть можно только за ручку, поэтому
// «потянуть вниз, чтобы обновить» остаётся. Ручка помечена data-no-ptr. Пружина и резинка —
// lib/day-summary.ts.
import { type ReactNode, useCallback, useEffect, useId, useRef, useState } from "react";
import { toast } from "~/components/ui/toast";
import { rubber, settleTarget, springStep } from "~/lib/day-summary";

const HINT_KEY = "lifeapp.spheresHint";
const MOVE_PX = 6;

function reduced() {
  return (
    typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

type Drag = { startY: number; base: number; moved: boolean; samples: [number, number][] };

export function SpherePulldown({
  dash,
  children,
}: {
  /** Что в шторке; null — сфер ещё нет, ручки тоже нет */
  dash: ReactNode;
  /** Содержимое панели — список сфер */
  children: ReactNode;
}) {
  const boxId = useId();
  const boxRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const yRef = useRef(0);
  const anim = useRef(0);
  const full = useRef(false);
  const drag = useRef<Drag | null>(null);
  const suppressClick = useRef(false);
  const [open, setOpen] = useState(false);
  const has = dash != null;

  const max = () => innerRef.current?.offsetHeight ?? 0;

  const apply = useCallback((y: number) => {
    yRef.current = y;
    const box = boxRef.current;
    if (!box) return;
    const m = innerRef.current?.offsetHeight ?? 0;
    box.style.height = `${Math.max(0, y)}px`;
    box.style.setProperty("--p", String(m ? Math.min(1, Math.max(0, y / m)) : 0));
  }, []);

  const springTo = useCallback(
    (target: number, velocity = 0, k?: number) => {
      cancelAnimationFrame(anim.current);
      const goingOpen = target > 0;
      // Подстраиваться под высоту — только у раскрытой целиком (не у подсказки-приоткрытия)
      full.current = goingOpen && target >= max() - 1;
      setOpen(goingOpen);
      if (reduced()) {
        apply(target);
        return Promise.resolve();
      }
      let v = Math.max(-4500, Math.min(4500, velocity));
      let last = performance.now();
      return new Promise<void>((res) => {
        const step = (now: number) => {
          const dt = Math.min(0.05, (now - last) / 1000);
          last = now;
          const s = springStep(yRef.current, v, target, dt, k);
          v = s.v;
          apply(s.y);
          if (s.done) res();
          else anim.current = requestAnimationFrame(step);
        };
        anim.current = requestAnimationFrame(step);
      });
    },
    [apply],
  );

  // Высота содержимого поменялась (данные пришли, другой вид) — открытая шторка подстраивается
  useEffect(() => {
    const inner = innerRef.current;
    if (!inner || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => {
      if (open && full.current && !drag.current) apply(max());
    });
    ro.observe(inner);
    return () => ro.disconnect();
  }, [open, apply, has]);

  // Подсказка при первом запуске: шторка чуть приоткрывается и закрывается
  useEffect(() => {
    if (!has) return;
    let seen = false;
    try {
      seen = localStorage.getItem(HINT_KEY) === "1";
    } catch {
      seen = true;
    }
    if (seen) return;
    // Отмечаем, только когда подсказка правда показана (в dev эффект запускается дважды)
    const t = window.setTimeout(async () => {
      try {
        localStorage.setItem(HINT_KEY, "1");
      } catch {
        // не запомнится — покажется ещё раз
      }
      toast("Потяни полоску вниз — там колесо баланса");
      if (reduced() || drag.current || yRef.current > 0) return;
      const peek =
        parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--btn-xl")) || 0;
      await springTo(peek, 700, 260);
      if (drag.current) return;
      await new Promise((r) => setTimeout(r, 250));
      if (!drag.current) await springTo(0, 0, 260);
    }, 900);
    return () => window.clearTimeout(t);
  }, [springTo, has]);

  useEffect(() => () => cancelAnimationFrame(anim.current), []);

  const onPointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0) return;
    cancelAnimationFrame(anim.current);
    drag.current = {
      startY: e.clientY,
      base: yRef.current,
      moved: false,
      samples: [[performance.now(), yRef.current]],
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const d = drag.current;
    if (!d) return;
    const dy = e.clientY - d.startY;
    if (!d.moved && Math.abs(dy) > MOVE_PX) d.moved = true;
    if (!d.moved) return;
    e.preventDefault();
    const raw = d.base + dy;
    apply(rubber(raw, max()));
    const t = performance.now();
    d.samples.push([t, raw]);
    while (d.samples.length > 2 && t - d.samples[0]![0] > 100) d.samples.shift();
  };
  const onPointerUp = () => {
    const d = drag.current;
    drag.current = null;
    if (!d || !d.moved) return; // тап — обработает onClick
    const a = d.samples[0]!;
    const b = d.samples[d.samples.length - 1]!;
    const dt = (b[0] - a[0]) / 1000;
    const vel = dt > 0.008 && performance.now() - b[0] < 80 ? (b[1] - a[1]) / dt : 0;
    void springTo(settleTarget(yRef.current, vel, max()), vel);
    suppressClick.current = true;
  };

  const toggle = () => {
    if (suppressClick.current) {
      suppressClick.current = false;
      return;
    }
    void springTo(yRef.current > max() / 2 ? 0 : max());
  };

  return (
    <>
      {has ? (
        <div
          ref={boxRef}
          id={boxId}
          data-slot="dash-box"
          data-open={open ? "" : undefined}
          aria-hidden={!open}
          inert={!open}
        >
          <div ref={innerRef} data-slot="dash-inner">
            {dash}
          </div>
        </div>
      ) : null}
      {/* panel — опора темы D (theme-d.css); в теме A обычный блок */}
      <div data-slot="panel">
        {has ? (
          <button
            type="button"
            data-slot="summary-grip"
            data-no-ptr=""
            aria-expanded={open}
            aria-controls={boxId}
            aria-label={open ? "Скрыть колесо баланса" : "Показать колесо баланса"}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
            onClick={toggle}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") {
                e.preventDefault();
                void springTo(max());
              } else if (e.key === "ArrowUp" || e.key === "Escape") {
                e.preventDefault();
                void springTo(0);
              }
            }}
          >
            <i aria-hidden="true" />
          </button>
        ) : null}
        {children}
      </div>
    </>
  );
}
