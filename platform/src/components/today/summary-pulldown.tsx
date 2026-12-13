// Шторка со сводкой (Variant 2): «Сегодня» — сводка дня, «Сферы» — колесо баланса.
// Этап 1: тянется за ручку под шапкой экрана.
// Список дел остаётся в прокрутке всей страницы: сводка раскрывается между полосой дней
// и фильтром, всё ниже просто едет вниз. Ручка помечена data-no-ptr — «потянуть вниз,
// чтобы обновить» её не перехватывает. Пружина и резинка — lib/day-summary.ts.
// Неподвижная шапка и шторка за любое место списка — этап 2 (отдельный PR, план там).
import { type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import { toast } from "~/components/ui/toast";
import { rubber, settleTarget, springStep } from "~/lib/day-summary";

const MOVE_PX = 6;

function reduced() {
  return (
    typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

export function SummaryPulldown({
  children,
  hintKey = "lifeapp.summaryHint",
  hint = "Потяни полоску вниз — там сводка дня",
  what = "сводку дня",
}: {
  children: ReactNode;
  /** Ключ «подсказку уже показали» в localStorage — у каждого экрана свой */
  hintKey?: string;
  hint?: string;
  /** Что в шторке — для подписи ручки: «Показать …» */
  what?: string;
}) {
  const boxRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const yRef = useRef(0);
  const anim = useRef(0);
  const full = useRef(false);
  const drag = useRef<{
    startY: number;
    base: number;
    moved: boolean;
    samples: [number, number][];
  } | null>(null);
  const [open, setOpen] = useState(false);

  const max = () => innerRef.current?.offsetHeight ?? 0;

  const apply = (y: number) => {
    yRef.current = y;
    const box = boxRef.current;
    if (box) {
      box.style.height = `${Math.max(0, y)}px`;
      box.style.setProperty("--p", String(max() ? Math.min(1, Math.max(0, y / max())) : 0));
    }
  };

  const springTo = useCallback((target: number, velocity = 0, k?: number) => {
    cancelAnimationFrame(anim.current);
    const goingOpen = target > 0;
    // Подстраиваться под высоту сводки — только у раскрытой целиком (не у подсказки-приоткрытия)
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
  }, []);

  // Высота сводки поменялась (данные пришли) — открытая шторка подстраивается
  useEffect(() => {
    const inner = innerRef.current;
    if (!inner || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => {
      if (open && full.current && !drag.current) apply(max());
    });
    ro.observe(inner);
    return () => ro.disconnect();
  }, [open]);

  // Подсказка при первом запуске: шторка чуть приоткрывается и закрывается
  useEffect(() => {
    let seen = false;
    try {
      seen = localStorage.getItem(hintKey) === "1";
    } catch {
      seen = true;
    }
    if (seen) return;
    // Отмечаем, только когда подсказка правда показана (в dev эффект запускается дважды)
    const t = window.setTimeout(async () => {
      try {
        localStorage.setItem(hintKey, "1");
      } catch {
        // не запомнится — покажется ещё раз
      }
      toast(hint);
      // Экран уже ушёл (календарь месяца открыт) — без приоткрытия, только подсказка
      if (reduced() || drag.current || boxRef.current?.closest("[data-cal]")) return;
      const peek =
        parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--btn-xl")) || 0;
      await springTo(peek, 700, 260);
      if (drag.current) return;
      await new Promise((r) => setTimeout(r, 250));
      if (!drag.current) await springTo(0, 0, 260);
    }, 900);
    return () => window.clearTimeout(t);
  }, [springTo, hintKey, hint]);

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
    if (!d) return;
    if (!d.moved) return; // тап — обработает onClick
    const a = d.samples[0]!;
    const b = d.samples[d.samples.length - 1]!;
    const dt = (b[0] - a[0]) / 1000;
    const vel = dt > 0.008 && performance.now() - b[0] < 80 ? (b[1] - a[1]) / dt : 0;
    void springTo(settleTarget(yRef.current, vel, max()), vel);
    suppressClick.current = true;
  };
  const suppressClick = useRef(false);

  const toggle = () => {
    if (suppressClick.current) {
      suppressClick.current = false;
      return;
    }
    void springTo(yRef.current > max() / 2 ? 0 : max());
  };

  return (
    <>
      <div
        ref={boxRef}
        data-slot="summary-box"
        data-open={open ? "" : undefined}
        aria-hidden={!open}
        inert={!open}
      >
        <div ref={innerRef} data-slot="summary-inner">
          {children}
        </div>
      </div>
      <button
        type="button"
        data-slot="summary-grip"
        data-no-ptr=""
        aria-expanded={open}
        aria-label={open ? `Скрыть ${what}` : `Показать ${what}`}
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
    </>
  );
}
