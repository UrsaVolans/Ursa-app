// Month calendar (#110): not a sheet — Today moves right while the calendar comes in from the left.
// A tap on a day shows it on Today; "Today" selects today and stays; "Close" changes nothing.
// Two views: Month, below, and Week (week-overview.tsx, #474).
// Months form one vertical list opening on the month of the selected day, from the first month with
// a record to 12 months ahead. Days render as you scroll: distant months keep an empty placeholder
// of the same height, so the list never jumps.
import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { SecondarySky } from "~/components/shell/secondary-sky";
import { Segmented } from "~/components/ui/segmented";
import { usePlanDays } from "~/data/planned-days";
import { useCollection } from "~/data/use-data";
import { useDayPhotoMap } from "~/data/use-day-photos";
import { addMonths, type Month, calendarMonths, earliestDay, monthGrid } from "~/lib/calendar";
import { addDays, type Day, monthOf } from "~/lib/dates";
import { MONTHS, WEEKDAYS_SHORT } from "~/lib/format";
import type { BoardProject, BoardTask } from "~/lib/today-board";
import { DayCircle } from "./day-circle";
import { WeekOverview } from "./week-overview";

type CalendarView = "week" | "month";
/** The view chosen last; the calendar opens with it until the application is reloaded. */
let lastView: CalendarView = "month";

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
  tasks,
  projects,
  onPick,
  onToday,
}: {
  slide: CalendarSlide;
  selected: Day;
  today: Day;
  tasks: readonly BoardTask[];
  projects: ReadonlyMap<string, BoardProject>;
  onPick: (day: Day) => void;
  onToday: () => void;
}) {
  if (slide.phase === "closed") return null;
  return createPortal(
    <CalendarPanel
      phase={slide.phase}
      selected={selected}
      today={today}
      tasks={tasks}
      projects={projects}
      onPick={onPick}
      onToday={onToday}
      onClose={slide.close}
      onDone={slide.done}
    />,
    document.body,
  );
}

function CalendarPanel({
  phase,
  selected,
  today,
  tasks,
  projects,
  onPick,
  onToday,
  onClose,
  onDone,
}: {
  phase: Exclude<CalendarPhase, "closed">;
  selected: Day;
  today: Day;
  tasks: readonly BoardTask[];
  projects: ReadonlyMap<string, BoardProject>;
  onPick: (day: Day) => void;
  onToday: () => void;
  onClose: () => void;
  onDone: () => void;
}) {
  const tasksQ = useCollection("tasks");
  const logsQ = useCollection("dayLogs");
  const diaryQ = useCollection("diary");
  const marksQ = useCollection("habitMarks");
  const photoMap = useDayPhotoMap();
  const earliest = useMemo(() => {
    const live = <T extends { deletedAt: unknown }>(rows: T[] | undefined) =>
      (rows ?? []).filter((r) => !r.deletedAt);
    return earliestDay([
      ...live(tasksQ.data).map((t) => t.date),
      ...live(logsQ.data).map((l) => l.day),
      ...live(diaryQ.data).map((d) => d.day),
      ...live(marksQ.data).map((m) => m.day),
    ]);
  }, [tasksQ.data, logsQ.data, diaryQ.data, marksQ.data]);
  const months = useMemo(
    () => calendarMonths({ earliest, today, selected }),
    [earliest, today, selected],
  );
  const planned = usePlanDays(today);

  const [view, setView] = useState<CalendarView>(lastView);
  const [week, setWeek] = useState<Day>(selected);
  const changeView = (next: CalendarView) => {
    lastView = next;
    setView(next);
  };

  const panelRef = useRef<HTMLDivElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  // Month on which the calendar opened: the selected day updates only when closing.
  const [openMonth] = useState<Month>(() => monthOf(selected));
  const [shown, setShown] = useState<ReadonlySet<Month>>(() => new Set([openMonth]));
  // Month near the top edge and its offset, so adding earlier months at the top does not jump scroll.
  const anchor = useRef<{ month: Month; offset: number } | null>(null);
  const frame = useRef(0);

  /** Months near the viewport (render their days) and the month at the top edge (scroll anchor). */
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
  }, [openMonth, sync, view]);

  useLayoutEffect(() => panelRef.current?.focus({ preventScroll: true }), []);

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

  const showToday = () => {
    onToday();
    setWeek(today);
    const box = boxRef.current;
    const el = box?.querySelector<HTMLElement>(`[data-month="${monthOf(today)}"]`);
    if (box && el)
      box.scrollTo({ top: el.offsetTop, behavior: reducedMotion() ? "auto" : "smooth" });
  };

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
      <SecondarySky />
      <div data-slot="cal-col">
        <div data-slot="cal-head">
          <h1>Calendar</h1>
          <button type="button" data-slot="cal-today" onClick={showToday}>
            Today
          </button>
          <button type="button" data-slot="cal-close" onClick={onClose}>
            Close
          </button>
        </div>
        <div data-slot="cal-view">
          <Segmented
            label="View"
            options={[
              { value: "week", label: "Week" },
              { value: "month", label: "Month" },
            ]}
            value={view}
            onChange={changeView}
          />
        </div>
        {view === "week" ? (
          <WeekOverview
            week={week}
            first={`${months[0]!}-01`}
            last={addDays(`${addMonths(months.at(-1)!, 1)}-01`, -1)}
            selected={selected}
            today={today}
            tasks={tasks}
            projects={projects}
            onWeek={setWeek}
            onPick={onPick}
          />
        ) : (
          <>
            <div data-slot="cal-wd" aria-hidden="true">
              {WEEKDAYS_SHORT.map((w) => (
                <span key={w}>{w[0]}</span>
              ))}
            </div>
            <div data-slot="sec-panel">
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
          </>
        )}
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
  const name = `${MONTHS[Number(month.slice(5, 7)) - 1]!} ${month.slice(0, 4)}`;
  return (
    <div
      data-slot="cal-month"
      data-month={month}
      data-drawn={drawn ? "" : undefined}
      role="group"
      data-now={month === monthOf(today) ? "" : undefined}
      aria-label={name}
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
