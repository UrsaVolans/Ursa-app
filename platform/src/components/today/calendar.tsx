// Календарь месяца (#110): не шторка — основной экран уезжает вправо, слева выезжает календарь.
// Тап по дню — этот день на «Сегодня»; значок календарика справа сверху — сегодня.
// Месяцы — вертикальной лентой, как в календаре айфона, открывается на месяце выбранного дня.
// Лента: от месяца самого раннего дела (потом и записи дневника, #158) до +12 месяцев.
// Дни рисуются по мере прокрутки: месяц вдали — пустая заготовка ровно той же высоты,
// поэтому лента не прыгает ни при открытии, ни при догрузке. Горизонтальных жестов нет.
import { useQuery } from "@tanstack/react-query";
import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Icon } from "~/components/icons/icon";
import { Round } from "~/components/ui/button";
import { plannedDaysQuery } from "~/data/planned-days";
import { useCollection } from "~/data/use-data";
import { type Month, calendarMonths, earliestDay, monthGrid } from "~/lib/calendar";
import { type Day, monthOf } from "~/lib/dates";
import { MONTHS, WEEKDAYS_SHORT } from "~/lib/format";
import { DayCircle } from "./day-circle";

/** closed → enter (календарь за левым краем) → open → leave (уезжает) → closed. */
export type CalendarPhase = "closed" | "enter" | "open" | "leave";

/** Запас, если transitionend не придёт: переезд длится 0.32 s (calendar.css). */
const LEAVE_FALLBACK_MS = 500;

const reducedMotion = () =>
  typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Переезд экранов: «Сегодня» вешает phase на себя, календарь — на свою панель. */
export function useCalendarSlide() {
  const [phase, setPhase] = useState<CalendarPhase>("closed");

  const open = useCallback(() => {
    setPhase((p) => {
      if (p === "leave") return "open";
      if (p !== "closed") return p;
      return reducedMotion() ? "open" : "enter";
    });
  }, []);
  const close = useCallback(() => {
    setPhase((p) => (p === "closed" ? p : reducedMotion() ? "closed" : "leave"));
  }, []);
  const done = useCallback(() => {
    setPhase((p) => (p === "leave" ? "closed" : p));
  }, []);

  // Календарь уже стоит за левым краем — со следующего кадра едут оба экрана.
  useEffect(() => {
    if (phase !== "enter") return;
    const id = requestAnimationFrame(() => setPhase((p) => (p === "enter" ? "open" : p)));
    return () => cancelAnimationFrame(id);
  }, [phase]);

  useEffect(() => {
    if (phase !== "leave") return;
    const t = window.setTimeout(done, LEAVE_FALLBACK_MS);
    return () => window.clearTimeout(t);
  }, [phase, done]);

  return { phase, open, close, done };
}

export type CalendarSlide = ReturnType<typeof useCalendarSlide>;

export function Calendar({
  slide,
  selected,
  today,
  onPick,
  onToday,
}: {
  slide: CalendarSlide;
  selected: Day;
  today: Day;
  onPick: (day: Day) => void;
  onToday: () => void;
}) {
  if (slide.phase === "closed") return null;
  return createPortal(
    <CalendarPanel
      phase={slide.phase}
      selected={selected}
      today={today}
      onPick={onPick}
      onToday={onToday}
      onDone={slide.done}
    />,
    document.body,
  );
}

function CalendarPanel({
  phase,
  selected,
  today,
  onPick,
  onToday,
  onDone,
}: {
  phase: Exclude<CalendarPhase, "closed">;
  selected: Day;
  today: Day;
  onPick: (day: Day) => void;
  onToday: () => void;
  onDone: () => void;
}) {
  const tasksQ = useCollection("tasks");
  const plannedQ = useQuery(plannedDaysQuery);
  const earliest = useMemo(
    () => earliestDay((tasksQ.data ?? []).filter((t) => !t.deletedAt).map((t) => t.date)),
    [tasksQ.data],
  );
  const months = useMemo(
    () => calendarMonths({ earliest, today, selected }),
    [earliest, today, selected],
  );
  const planned = useMemo(() => new Set(plannedQ.data ?? []), [plannedQ.data]);

  const panelRef = useRef<HTMLDivElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  // Месяц, на котором календарь открылся: выбранный день меняется только при закрытии.
  const [openMonth] = useState<Month>(() => monthOf(selected));
  const [shown, setShown] = useState<ReadonlySet<Month>>(() => new Set([openMonth]));
  const [topMonth, setTopMonth] = useState<Month>(openMonth);
  // Месяц у верхнего края и его сдвиг — чтобы лента не прыгала, если месяцы добавятся сверху.
  const anchor = useRef<{ month: Month; offset: number } | null>(null);
  const frame = useRef(0);

  /** Какие месяцы рядом с экраном (рисуем их дни) и какой у верхнего края (год в шапке). */
  const sync = useCallback(() => {
    const box = boxRef.current;
    if (!box) return;
    const top = box.scrollTop;
    const h = box.clientHeight;
    const near: Month[] = [];
    let first: HTMLElement | null = null;
    for (const el of box.children) {
      if (!(el instanceof HTMLElement) || !el.dataset.month) continue;
      const a = el.offsetTop;
      const b = a + el.offsetHeight;
      if (!first && b > top) first = el;
      if (a >= top + h * 2) break;
      if (b > top - h) near.push(el.dataset.month);
    }
    if (first) {
      const month = first.dataset.month!;
      anchor.current = { month, offset: first.offsetTop - top };
      setTopMonth(month);
    }
    setShown((prev) => (near.every((m) => prev.has(m)) ? prev : new Set([...prev, ...near])));
  }, []);

  // До первой отрисовки: месяц выбранного дня — наверху, его дни уже нарисованы.
  useLayoutEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    const el = box.querySelector<HTMLElement>(`[data-month="${openMonth}"]`);
    if (el) box.scrollTop = el.offsetTop;
    sync();
    panelRef.current?.focus({ preventScroll: true });
  }, [openMonth, sync]);

  // Месяцы добавились сверху (пришло дело раньше) — держим тот же месяц на том же месте.
  const firstMonth = months[0];
  const prevFirst = useRef(firstMonth);
  useLayoutEffect(() => {
    if (prevFirst.current === firstMonth) return;
    prevFirst.current = firstMonth;
    const box = boxRef.current;
    const a = anchor.current;
    if (!box || !a) return;
    const el = box.querySelector<HTMLElement>(`[data-month="${a.month}"]`);
    if (el) box.scrollTop = el.offsetTop - a.offset;
    sync();
  }, [firstMonth, sync]);

  // Не чаще раза в кадр: при прокрутке и при повороте экрана.
  const queueSync = useCallback(() => {
    if (frame.current) return;
    frame.current = requestAnimationFrame(() => {
      frame.current = 0;
      sync();
    });
  }, [sync]);

  useEffect(() => {
    window.addEventListener("resize", queueSync);
    return () => {
      window.removeEventListener("resize", queueSync);
      cancelAnimationFrame(frame.current);
    };
  }, [queueSync]);

  return (
    <div
      ref={panelRef}
      data-slot="cal"
      data-state={phase}
      data-no-ptr=""
      role="dialog"
      aria-modal="true"
      aria-label="Календарь"
      tabIndex={-1}
      onTransitionEnd={(e) => {
        if (e.target === e.currentTarget && e.propertyName === "transform" && phase === "leave")
          onDone();
      }}
    >
      <div data-slot="cal-col">
        {/* sky — опора темы D (theme-d.css): шапка и дни недели на ночном небе */}
        <div data-slot="sky">
          <div data-slot="top">
            <h1>{topMonth.slice(0, 4)}</h1>
            <Round aria-label="Сегодня" onClick={onToday}>
              <Icon name="navToday" size={22} />
            </Round>
          </div>
          <div data-slot="cal-wd" aria-hidden="true">
            {WEEKDAYS_SHORT.map((w) => (
              <span key={w}>{w}</span>
            ))}
          </div>
        </div>
        <div ref={boxRef} data-slot="cal-scroll" onScroll={queueSync}>
          {months.map((m) => (
            <MonthBlock
              key={m}
              month={m}
              drawn={shown.has(m)}
              today={today}
              selected={monthOf(selected) === m ? selected : null}
              planned={planned}
              onPick={onPick}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

const MonthBlock = memo(function MonthBlock({
  month,
  drawn,
  today,
  selected,
  planned,
  onPick,
}: {
  month: Month;
  /** false — заготовка: столько же пустых строк той же высоты, без кнопок */
  drawn: boolean;
  today: Day;
  /** Выбранный день, если он в этом месяце: остальные месяцы не перерисовываются */
  selected: Day | null;
  planned: ReadonlySet<Day>;
  onPick: (day: Day) => void;
}) {
  const { lead, days, rows } = monthGrid(month);
  const name = MONTHS[Number(month.slice(5, 7)) - 1]!;
  return (
    <div
      data-slot="cal-month"
      data-month={month}
      data-drawn={drawn ? "" : undefined}
      role="group"
      aria-label={`${name} ${month.slice(0, 4)}`}
    >
      <h2>{name}</h2>
      <div data-slot="cal-grid">
        {drawn ? (
          <>
            {Array.from({ length: lead }, (_, i) => (
              <i key={`lead-${i}`} aria-hidden="true" />
            ))}
            {days.map((d) => (
              <DayCircle
                key={d}
                day={d}
                today={today}
                selected={d === selected}
                planned={planned.has(d)}
                showWeekday={false}
                onSelect={() => onPick(d)}
              />
            ))}
          </>
        ) : (
          Array.from({ length: rows }, (_, i) => (
            <i key={i} data-slot="cal-gap" aria-hidden="true" />
          ))
        )}
      </div>
    </div>
  );
});
