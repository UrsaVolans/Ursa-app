// Шторка со сводкой дня на «Сегодня» (Variant 2), этап 2. Шапка и полоса дней стоят на месте,
// ниже — панель: ручка, фильтр и список дел, который прокручивается внутри панели
// ([data-slot="today-scroll"]), а не всей страницей. Сводка лежит под панелью; шторка сдвигает
// панель вниз (translate3d), а сводку обрезает по щели между шапкой и панелью — без перерисовки
// списка. Тянуть можно за ручку (палец и мышь), за фильтр и за список, когда он у самого верха;
// открытую сводку закрывает жест вверх по панели. «Потянуть, чтобы обновить» на «Сегодня» нет
// (owner decision of 2026-12-13): data refreshes by itself, and opening the summary refetches it.
// Открытая сводка запоминается на устройстве. Пружина, резинка и выбор жеста — lib/day-summary.ts.
import { useQueryClient } from "@tanstack/react-query";
import {
  type ReactNode,
  startTransition,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { toast } from "~/components/ui/toast";
import { pullClaim, rubber, settleTarget, springStep } from "~/lib/day-summary";

const HINT_KEY = "lifeapp.summaryHint";
const OPEN_KEY = "lifeapp.summaryOpen";
const MOVE_PX = 6;

function reduced() {
  return (
    typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

function readOpen() {
  try {
    return localStorage.getItem(OPEN_KEY) === "1";
  } catch {
    return false;
  }
}

function writeOpen(open: boolean) {
  try {
    localStorage.setItem(OPEN_KEY, open ? "1" : "0");
  } catch {
    // не запомнится — в следующий раз закрыта
  }
}

type Drag = { startY: number; base: number; moved: boolean; samples: [number, number][] };

export function SummaryPulldown({
  summary,
  filters,
  children,
}: {
  /** Сводка дня — под панелью */
  summary: ReactNode;
  /** Строка фильтра — сверху панели, за неё тоже можно тянуть */
  filters: ReactNode;
  /** Список дня — прокручивается внутри панели */
  children: ReactNode;
}) {
  const qc = useQueryClient();
  const summaryId = useId();
  const boxRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const yRef = useRef(0);
  const anim = useRef(0);
  const full = useRef(false);
  const drag = useRef<Drag | null>(null);
  const suppressClick = useRef(false);
  const [open, setOpen] = useState(false);

  const max = () => innerRef.current?.offsetHeight ?? 0;

  const apply = useCallback((y: number) => {
    yRef.current = y;
    const m = innerRef.current?.offsetHeight ?? 0;
    const shown = Math.max(0, y);
    const panel = panelRef.current;
    if (panel) panel.style.transform = shown ? `translate3d(0,${shown}px,0)` : "";
    const box = boxRef.current;
    if (box) {
      box.style.height = `${shown}px`;
      box.style.setProperty("--p", String(m ? Math.min(1, shown / m) : 0));
    }
  }, []);

  /** Доехать пружиной до target. remember — запомнить, открыта ли сводка (не для подсказки). */
  const springTo = useCallback(
    (target: number, velocity = 0, k?: number, remember = true) => {
      cancelAnimationFrame(anim.current);
      const goingOpen = target > 0;
      // Подстраиваться под высоту сводки — только у раскрытой целиком (не у подсказки-приоткрытия)
      full.current = goingOpen && target >= max() - 1;
      setOpen(goingOpen);
      if (remember) {
        writeOpen(goingOpen);
        // Открыли сводку — подтянуть устаревшие данные, без кнопки и без «потянуть, чтобы обновить»
        if (goingOpen) void qc.refetchQueries({ type: "active", stale: true });
      }
      const panel = panelRef.current;
      if (reduced()) {
        if (panel) panel.style.willChange = "";
        apply(target);
        return Promise.resolve();
      }
      if (panel) panel.style.willChange = "transform";
      let v = Math.max(-4500, Math.min(4500, velocity));
      let last = performance.now();
      return new Promise<void>((res) => {
        const step = (now: number) => {
          const dt = Math.min(0.05, (now - last) / 1000);
          last = now;
          const s = springStep(yRef.current, v, target, dt, k);
          v = s.v;
          apply(s.y);
          if (s.done) {
            if (panel) panel.style.willChange = "";
            res();
          } else anim.current = requestAnimationFrame(step);
        };
        anim.current = requestAnimationFrame(step);
      });
    },
    [apply, qc],
  );

  /** Отпустили после перетаскивания: доехать с учётом скорости броска. */
  const release = useCallback(
    (d: Drag) => {
      const a = d.samples[0]!;
      const b = d.samples[d.samples.length - 1]!;
      const dt = (b[0] - a[0]) / 1000;
      const vel = dt > 0.008 && performance.now() - b[0] < 80 ? (b[1] - a[1]) / dt : 0;
      void springTo(settleTarget(yRef.current, vel, max()), vel);
    },
    [springTo],
  );

  /** Палец или мышь сдвинулись на dy от начала перетаскивания. */
  const follow = useCallback(
    (d: Drag, dy: number) => {
      const raw = d.base + dy;
      apply(rubber(raw, max()));
      const t = performance.now();
      d.samples.push([t, raw]);
      while (d.samples.length > 2 && t - d.samples[0]![0] > 100) d.samples.shift();
    },
    [apply],
  );

  // Сводка не выше, чем помещается над нижней панелью: фильтр всегда виден. Длиннее — прокрутка
  useEffect(() => {
    const scroll = scrollRef.current;
    const inner = innerRef.current;
    if (!scroll || !inner || typeof ResizeObserver === "undefined") return;
    const fit = () => {
      const pad = parseFloat(getComputedStyle(scroll).paddingBottom) || 0;
      inner.style.maxHeight = `${Math.max(0, scroll.clientHeight - pad)}px`;
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(scroll);
    return () => ro.disconnect();
  }, []);

  // Высота сводки поменялась (данные пришли, другой день) — открытая шторка подстраивается
  useEffect(() => {
    const inner = innerRef.current;
    if (!inner || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => {
      if (open && full.current && !drag.current) apply(max());
    });
    ro.observe(inner);
    return () => ro.disconnect();
  }, [open, apply]);

  // Сводку оставили открытой — так и показываем, без анимации (до первого кадра);
  // подпись ручки и inert сводки догонят следом, как фильтр дня (useDayFilter)
  useLayoutEffect(() => {
    if (!readOpen()) return;
    full.current = true;
    apply(max());
    startTransition(() => setOpen(true));
  }, [apply]);

  // Подсказка при первом запуске: шторка чуть приоткрывается и закрывается
  useEffect(() => {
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
      toast("Потяни полоску вниз — там сводка дня");
      // Экран ушёл (открыт календарь месяца), сводку уже открыли или тянут — только подсказка
      const busy = () => !!drag.current || yRef.current > 0;
      if (reduced() || busy() || panelRef.current?.closest("[data-cal]")) return;
      const peek =
        parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--btn-xl")) || 0;
      await springTo(peek, 700, 260, false);
      if (drag.current) return;
      await new Promise((r) => setTimeout(r, 250));
      if (!drag.current) await springTo(0, 0, 260, false);
    }, 900);
    return () => window.clearTimeout(t);
  }, [springTo]);

  useEffect(() => () => cancelAnimationFrame(anim.current), []);

  // Палец на панели: за фильтр, за список у верха, а при открытой сводке — за любое место.
  // touchmove с preventDefault вешаем на документ только на время такого жеста: обычная
  // прокрутка списка его не ждёт (как в «потянуть вниз», #44). Слушаем на погружении — раньше
  // перетаскивания дел (use-task-drag), чтобы оно видело, что жест уже занят шторкой.
  useEffect(() => {
    const panel = panelRef.current;
    const scroll = scrollRef.current;
    if (!panel || !scroll) return;
    let g: {
      id: number;
      x: number;
      y: number;
      start: { open: boolean; atTop: boolean; zone: boolean };
      d: Drag | null;
    } | null = null;

    /** Жест кончился: снять слушатели; если тянули шторку — доехать. */
    const finish = () => {
      document.removeEventListener("touchmove", move, { capture: true });
      document.removeEventListener("touchend", end, { capture: true });
      document.removeEventListener("touchcancel", end, { capture: true });
      const d = g?.d;
      g = null;
      if (!d) return;
      drag.current = null;
      release(d);
    };
    function move(e: TouchEvent) {
      if (!g) return;
      const t = [...e.touches].find((x) => x.identifier === g!.id);
      if (!t || e.touches.length !== 1) return finish();
      if (!g.d) {
        // Дело уже тащат долгим нажатием — жест его, не шторки
        if (panel!.querySelector('[data-slot="twrap"].is-drag')) return finish();
        const claim = pullClaim(t.clientX - g.x, t.clientY - g.y, g.start, MOVE_PX);
        if (claim === "wait") return;
        if (claim === "pass") return finish();
        cancelAnimationFrame(anim.current);
        // Отсчёт с этого места — без скачка на первых пикселях
        g.d = {
          startY: t.clientY,
          base: yRef.current,
          moved: true,
          samples: [[performance.now(), yRef.current]],
        };
        drag.current = g.d;
        panel!.style.willChange = "transform";
      }
      // Шторка тянется: список не прокручивается, долгое нажатие на дело отменяется
      if (e.cancelable) e.preventDefault();
      follow(g.d, t.clientY - g.d.startY);
    }
    function end(e: TouchEvent) {
      if (!g || [...e.touches].some((x) => x.identifier === g!.id)) return;
      finish();
    }
    const start = (e: TouchEvent) => {
      if (g) finish();
      if (e.touches.length !== 1) return;
      const el = e.target instanceof Element ? e.target : null;
      // Ручка тянется сама (pointer-события, и пальцем, и мышью)
      if (!el || el.closest('[data-slot="summary-grip"]')) return;
      const s = {
        open: yRef.current > 0,
        atTop: scroll.scrollTop <= 0,
        zone: !!el.closest('[data-slot="filters"]'),
      };
      // Жест не может стать шторкой — ничего не вешаем, прокрутка как обычно
      if (!s.open && !s.atTop && !s.zone) return;
      const t = e.touches[0]!;
      g = { id: t.identifier, x: t.clientX, y: t.clientY, start: s, d: null };
      document.addEventListener("touchmove", move, { capture: true, passive: false });
      document.addEventListener("touchend", end, { capture: true });
      document.addEventListener("touchcancel", end, { capture: true });
    };

    panel.addEventListener("touchstart", start, { passive: true });
    return () => {
      document.removeEventListener("touchmove", move, { capture: true });
      document.removeEventListener("touchend", end, { capture: true });
      document.removeEventListener("touchcancel", end, { capture: true });
      panel.removeEventListener("touchstart", start);
    };
  }, [follow, release]);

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
    follow(d, dy);
  };
  const onPointerUp = () => {
    const d = drag.current;
    drag.current = null;
    if (!d || !d.moved) return; // тап — обработает onClick
    release(d);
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
      {/* Сводка под панелью: места в потоке не занимает, видна в щели, пока панель сдвинута */}
      <div data-slot="summary-dock">
        <div
          ref={boxRef}
          id={summaryId}
          data-slot="summary-box"
          data-open={open ? "" : undefined}
          aria-hidden={!open}
          inert={!open}
        >
          <div ref={innerRef} data-slot="summary-inner">
            {summary}
          </div>
        </div>
      </div>
      <div ref={panelRef} data-slot="panel">
        <button
          type="button"
          data-slot="summary-grip"
          aria-expanded={open}
          aria-controls={summaryId}
          aria-label={open ? "Скрыть сводку дня" : "Показать сводку дня"}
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
        {filters}
        <div ref={scrollRef} data-slot="today-scroll">
          {children}
        </div>
      </div>
    </>
  );
}
