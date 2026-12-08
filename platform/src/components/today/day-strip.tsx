// Полоса дней «Сегодня» (П5.3): недели, переезжающая полоска, центр, догрузка у края, точки (#67).
// Образец — app/js/today.js (renderDays, selectDay, scrollSelIntoCenter, extendDays).
import { useQuery } from "@tanstack/react-query";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type UIEvent } from "react";
import { listPlannedDays } from "~/data/planned-days";
import { type Day, addDays, today as ursaToday, weekStart, weekday } from "~/lib/dates";
import { MONTHS, WEEKDAYS_SHORT } from "~/lib/format";
import { cn } from "~/lib/utils";
import { scrollSelIntoCenter } from "./scroll-center";

const RELOAD_MS = 15_000;

function weeksBetween(from: Day, to: Day): Day[] {
  const out: Day[] = [];
  for (let d = from; d <= to; d = addDays(d, 7)) out.push(d);
  return out;
}

function dayNum(day: Day): number {
  return Number(day.slice(8, 10));
}

function dayLabel(day: Day): string {
  return `${dayNum(day)} ${MONTHS[Number(day.slice(5, 7)) - 1]!.toLowerCase()}`;
}

export function DayStrip({
  selected,
  /** Увеличивается при тапе / «↶» — пульс и плавный переезд полоски */
  motionNonce,
  onSelect,
}: {
  selected: Day;
  motionNonce: number;
  onSelect: (day: Day, opts?: { pop?: boolean }) => void;
}) {
  const today = ursaToday();
  const mon = weekStart(selected);
  const [range, setRange] = useState(() => ({
    from: addDays(mon, -14),
    to: addDays(mon, 14),
  }));

  // Выбранный ушёл за край ленты — расширяем окно (как в прототипе).
  if (mon < range.from || mon > range.to) {
    setRange({ from: addDays(mon, -14), to: addDays(mon, 14) });
  }

  const plannedQ = useQuery({
    queryKey: ["planned-days"],
    queryFn: () => listPlannedDays(),
    staleTime: RELOAD_MS,
    refetchOnWindowFocus: true,
    retry: false,
  });
  const planned = new Set(plannedQ.data ?? []);

  const boxRef = useRef<HTMLDivElement>(null);
  const barRef = useRef<HTMLElement>(null);
  const selRef = useRef<HTMLButtonElement>(null);
  const motionUntil = useRef(0);
  const extendTimer = useRef(0);
  const extendDir = useRef(0);
  const scrollRaf = useRef(0);
  const [pulse, setPulse] = useState<Day | null>(null);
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
    function extendDays(dir: -1 | 1) {
      if (Date.now() < motionUntil.current) {
        extendDir.current = dir;
        window.clearTimeout(extendTimer.current);
        extendTimer.current = window.setTimeout(
          () => {
            if (Date.now() < motionUntil.current) {
              extendDays(extendDir.current as -1 | 1);
              return;
            }
            const next = extendDir.current as -1 | 1;
            extendDir.current = 0;
            if (next) extendDays(next);
          },
          Math.max(120, motionUntil.current - Date.now()),
        );
        return;
      }
      const box = boxRef.current;
      const prevLeft = box?.scrollLeft ?? 0;
      const prevWidth = box?.scrollWidth ?? 0;
      setRange((r) => {
        const next =
          dir < 0
            ? { from: addDays(r.from, -7), to: r.to }
            : { from: r.from, to: addDays(r.to, 7) };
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
      if (!box.querySelector("[data-slot='week']")) return;
      const w = box.clientWidth;
      if (box.scrollLeft < w * 0.4) extend(-1);
      else if (box.scrollLeft + w > box.scrollWidth - w * 0.4) extend(1);
      else if (extendDir.current) {
        extendDir.current = 0;
        window.clearTimeout(extendTimer.current);
      }
    });
  };

  // После жеста/плавной прокрутки — довести выбранный ровно в центр (#89).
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

  const weeks = weeksBetween(range.from, range.to);

  return (
    <div data-slot="days-frame">
      <div ref={boxRef} data-slot="days" role="group" aria-label="Дни недели" onScroll={onScroll}>
        {weeks.map((weekMon) => (
          <div key={weekMon} data-slot="week" className="week">
            {Array.from({ length: 7 }, (_, i) => {
              const day = addDays(weekMon, i);
              const isToday = day === today;
              const isSel = day === selected;
              const isPast = day < today;
              return (
                <button
                  key={day}
                  type="button"
                  ref={isSel ? selRef : undefined}
                  data-slot="day"
                  data-d={day}
                  aria-label={dayLabel(day)}
                  aria-pressed={isSel}
                  className={cn(
                    "day",
                    isToday && "today",
                    isPast && "past",
                    isSel && "sel",
                    planned.has(day) && "planned",
                    pulse === day && "dpulse",
                  )}
                  onClick={() => onSelect(day, { pop: true })}
                  onAnimationEnd={() => {
                    if (pulse === day) setPulse(null);
                  }}
                >
                  <b>{dayNum(day)}</b>
                  <small>{WEEKDAYS_SHORT[weekday(day)]}</small>
                </button>
              );
            })}
          </div>
        ))}
        <i ref={barRef} data-slot="daybar" className="daybar" aria-hidden="true" />
      </div>
    </div>
  );
}
