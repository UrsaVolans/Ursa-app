// Month calendar (#110): not a sheet — the main screen slides right while the calendar slides in from the left.
// Tapping a day switches Today to that day; the calendar icon at top right jumps to today.
// Months form a vertical scroll list like the iOS calendar, opening on the selected day's month.
// Range runs from the earliest task month (later also diary entries, #158) through +12 months.
// Days render lazily as you scroll: distant months use an empty placeholder of the exact same height,
// so the list never jumps on open or load-more. No horizontal gestures.
import { useQuery } from "@tanstack/react-query";
import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Icon } from "~/components/icons/icon";
import { Round } from "~/components/ui/button";
import { plannedDaysQuery } from "~/data/planned-days";
import { useCollection } from "~/data/use-data";
import { useDayPhotoMap } from "~/data/use-day-photos";
import { type Month, calendarMonths, earliestDay, monthGrid } from "~/lib/calendar";
import { type Day, monthOf } from "~/lib/dates";
import { MONTHS, WEEKDAYS_SHORT } from "~/lib/format";
import { DayCircle } from "./day-circle";

/** closed → enter (calendar off left edge) → open → leave (slides out) → closed. */
export type CalendarPhase = "closed" | "enter" | "open" | "leave";

/** Fallback if transitionend never fires: the slide lasts 0.32 s (calendar.css). */
const LEAVE_FALLBACK_MS = 500;

const reducedMotion = () =>
  typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Screen transition: Today attaches phase to itself, and the calendar attaches it to its panel. */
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

  // Calendar is already positioned off the left edge — both screens slide on the next frame.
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
  const photoMap = useDayPhotoMap();
  const earliest = useMemo(
    () =>
      earliestDay([
        ...(tasksQ.data ?? []).filter((t) => !t.deletedAt).map((t) => t.date),
        ...photoMap.keys(),
      ]),
    [tasksQ.data, photoMap],
  );
  const months = useMemo(
    () => calendarMonths({ earliest, today, selected }),
    [earliest, today, selected],
  );
  const planned = useMemo(() => new Set(plannedQ.data ?? []), [plannedQ.data]);

  const panelRef = useRef<HTMLDivElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  // Month on which the calendar opened: the selected day updates only when closing.
  const [openMonth] = useState<Month>(() => monthOf(selected));
  const [shown, setShown] = useState<ReadonlySet<Month>>(() => new Set([openMonth]));
  const [topMonth, setTopMonth] = useState<Month>(openMonth);
  // Month near the top edge and its offset, so adding earlier months at the top does not jump scroll.
  const anchor = useRef<{ month: Month; offset: number } | null>(null);
  const frame = useRef(0);

  /** Months near the viewport (render their days) and top-edge month (header year). */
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

  // Before first paint: put the selected day's month at the top with its days already rendered.
  useLayoutEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    const el = box.querySelector<HTMLElement>(`[data-month="${openMonth}"]`);
    if (el) box.scrollTop = el.offsetTop;
    sync();
    panelRef.current?.focus({ preventScroll: true });
  }, [openMonth, sync]);

  // Months were prepended (an earlier task arrived) — keep the same anchor month in place.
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

  // Throttle to at most once per animation frame during scroll and resize.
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
      aria-label="Calendar"
      tabIndex={-1}
      onTransitionEnd={(e) => {
        if (e.target === e.currentTarget && e.propertyName === "transform" && phase === "leave")
          onDone();
      }}
    >
      <div data-slot="cal-col">
        {/* sky is a theme D hook (theme-d.css): header and weekday labels over the night sky */}
        <div data-slot="sky">
          <div data-slot="top" data-hero="">
            <h1>{topMonth.slice(0, 4)}</h1>
            <Round aria-label="Today" onClick={onToday}>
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
              photoMap={photoMap}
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
  photoMap,
  onPick,
}: {
  month: Month;
  /** false — placeholder with the same number of empty rows and identical height, no buttons */
  drawn: boolean;
  today: Day;
  /** Selected day when inside this month, so untouched months skip re-rendering */
  selected: Day | null;
  planned: ReadonlySet<Day>;
  photoMap: ReadonlyMap<Day, string>;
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
                photoId={photoMap.get(d) ?? null}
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
