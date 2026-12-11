// Полоса годов «Проекты» (П5.8): 5 видимых лет, центр, догрузка у края, без обрезки (#89).
// Образец — app/js/projects.js (selectYear, renderYears, extendYears). Не делит зону с П5.3.
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type UIEvent } from "react";
import { scrollSelIntoCenter } from "~/components/today/scroll-center";
import { currentYear } from "~/lib/projects";
import { cn } from "~/lib/utils";

export function YearStrip({
  selected,
  motionNonce,
  yearsHint,
  onSelect,
}: {
  selected: number;
  motionNonce: number;
  /** Годы проектов — расширяют ленту заранее */
  yearsHint: number[];
  onSelect: (year: number, opts?: { pop?: boolean }) => void;
}) {
  const cy = currentYear();
  const [range, setRange] = useState(() => {
    let lo = cy - 5;
    let hi = cy + 5;
    for (const y of yearsHint) {
      lo = Math.min(lo, y);
      hi = Math.max(hi, y);
    }
    lo = Math.min(lo, selected - 3);
    hi = Math.max(hi, selected + 3);
    return { from: lo, to: hi };
  });

  // Выбранный или годы проектов ушли за край — расширяем окно (как yrsFrom/yrsTo).
  let needFrom = Math.min(range.from, selected - 3, cy - 5);
  let needTo = Math.max(range.to, selected + 3, cy + 5);
  for (const y of yearsHint) {
    needFrom = Math.min(needFrom, y);
    needTo = Math.max(needTo, y);
  }
  if (needFrom < range.from || needTo > range.to) {
    setRange({ from: needFrom, to: needTo });
  }

  const boxRef = useRef<HTMLDivElement>(null);
  const barRef = useRef<HTMLElement>(null);
  const selRef = useRef<HTMLButtonElement>(null);
  const motionUntil = useRef(0);
  const extendTimer = useRef(0);
  const extendDir = useRef(0);
  const scrollRaf = useRef(0);
  const [pulse, setPulse] = useState<number | null>(null);
  const paintedMotion = useRef(0);

  const moveBar = useCallback((animate: boolean) => {
    const bar = barRef.current;
    const sel = selRef.current;
    if (!bar || !sel || !sel.offsetWidth) return;
    if (!animate) bar.style.transition = "none";
    bar.style.transform = `translateX(${sel.offsetLeft + sel.offsetWidth / 2}px)`;
    if (!animate) {
      void bar.offsetWidth;
      bar.style.transition = "";
    }
  }, []);

  const paint = useCallback(
    (animate: boolean) => {
      moveBar(animate);
      const box = boxRef.current;
      const sel = selRef.current;
      if (box && sel) scrollSelIntoCenter(box, sel, animate);
    },
    [moveBar],
  );

  useLayoutEffect(() => {
    const animate = motionNonce > 0 && motionNonce !== paintedMotion.current;
    if (animate) {
      paintedMotion.current = motionNonce;
      motionUntil.current = Date.now() + 450;
      setPulse(selected);
    }
    const id = requestAnimationFrame(() => paint(animate));
    return () => cancelAnimationFrame(id);
  }, [selected, range.from, range.to, motionNonce, paint]);

  useEffect(() => {
    const onResize = () => moveBar(false);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [moveBar]);

  const extend = useCallback(
    function extendYears(dir: -1 | 1) {
      if (Date.now() < motionUntil.current) {
        extendDir.current = dir;
        window.clearTimeout(extendTimer.current);
        extendTimer.current = window.setTimeout(
          () => {
            if (Date.now() < motionUntil.current) {
              extendYears(extendDir.current as -1 | 1);
              return;
            }
            const next = extendDir.current as -1 | 1;
            extendDir.current = 0;
            if (next) extendYears(next);
          },
          Math.max(120, motionUntil.current - Date.now()),
        );
        return;
      }
      const box = boxRef.current;
      const prevLeft = box?.scrollLeft ?? 0;
      const prevWidth = box?.scrollWidth ?? 0;
      setRange((r) => {
        const next = dir < 0 ? { from: r.from - 1, to: r.to } : { from: r.from, to: r.to + 1 };
        requestAnimationFrame(() => {
          const el = boxRef.current;
          if (!el) return;
          if (dir < 0) el.scrollLeft = prevLeft + (el.scrollWidth - prevWidth);
          moveBar(false);
        });
        return next;
      });
    },
    [moveBar],
  );

  const onScroll = (e: UIEvent<HTMLDivElement>) => {
    if (scrollRaf.current) return;
    const box = e.currentTarget;
    scrollRaf.current = requestAnimationFrame(() => {
      scrollRaf.current = 0;
      if (!box.querySelector("button")) return;
      if (box.scrollLeft < 24) extend(-1);
      else if (box.scrollLeft + box.clientWidth > box.scrollWidth - 24) extend(1);
      else if (extendDir.current) {
        extendDir.current = 0;
        window.clearTimeout(extendTimer.current);
      }
    });
  };

  // После жеста — довести выбранный ровно в центр (#89).
  useEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    let settle = 0;
    const onScrollEnd = () => {
      window.clearTimeout(settle);
      settle = window.setTimeout(() => {
        if (Date.now() < motionUntil.current) return;
        paint(false);
      }, 80);
    };
    box.addEventListener("scroll", onScrollEnd, { passive: true });
    return () => {
      box.removeEventListener("scroll", onScrollEnd);
      window.clearTimeout(settle);
    };
  }, [paint]);

  const years: number[] = [];
  for (let y = range.from; y <= range.to; y++) years.push(y);

  return (
    <div data-slot="yrs-frame" role="group" aria-label="Год">
      <div ref={boxRef} data-slot="yrs" onScroll={onScroll}>
        {years.map((y) => {
          const isSel = y === selected;
          return (
            <button
              key={y}
              type="button"
              ref={isSel ? selRef : undefined}
              data-y={y}
              aria-pressed={isSel}
              aria-current={y === cy ? "date" : undefined}
              className={cn(pulse === y && "dpulse")}
              onClick={() => {
                if (selected !== y) onSelect(y, { pop: true });
              }}
              onAnimationEnd={() => {
                if (pulse === y) setPulse(null);
              }}
            >
              {y}
            </button>
          );
        })}
        <i ref={barRef} className="daybar" aria-hidden="true" />
      </div>
    </div>
  );
}
