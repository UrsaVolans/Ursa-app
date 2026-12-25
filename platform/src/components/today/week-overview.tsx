// Week in the Calendar (#474): seven cards from Monday to Sunday with the first tasks of each day and
// a line of light showing how full it is next to the others. A tap shows the day on Today.
// Calculation: lib/week-overview.ts; styles: calendar.css.
import { useLayoutEffect, useMemo, useRef } from "react";
import { Icon } from "~/components/icons/icon";
import { addDays, type Day, weekStart } from "~/lib/dates";
import { dayFull, WEEKDAYS_SHORT } from "~/lib/format";
import type { BoardProject, BoardTask } from "~/lib/today-board";
import { loadText, WEEK_PREVIEW, type WeekDay, weekOverview, weekTitle } from "~/lib/week-overview";

export function WeekOverview({
  week,
  first,
  last,
  selected,
  today,
  tasks,
  projects,
  onWeek,
  onPick,
}: {
  /** Any day of the week shown */
  week: Day;
  /** The arrows stop at the weeks of these days */
  first: Day;
  last: Day;
  selected: Day;
  today: Day;
  tasks: readonly BoardTask[];
  projects: ReadonlyMap<string, BoardProject>;
  onWeek: (day: Day) => void;
  onPick: (day: Day) => void;
}) {
  const monday = weekStart(week);
  const days = useMemo(() => weekOverview(tasks, projects, monday), [tasks, projects, monday]);

  // A week opens on the selected day or on today, otherwise from its Monday
  const boxRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    const card =
      box.querySelector<HTMLElement>('[aria-pressed="true"]') ??
      box.querySelector<HTMLElement>("[data-now]");
    const over = card ? card.offsetTop + card.offsetHeight - box.clientHeight : 0;
    box.scrollTop = over > 0 ? card!.offsetTop - (box.clientHeight - card!.offsetHeight) / 2 : 0;
  }, [monday, selected]);

  return (
    <>
      <div data-slot="wk-nav">
        <button
          type="button"
          aria-label="Previous week"
          disabled={monday <= weekStart(first)}
          onClick={() => onWeek(addDays(monday, -7))}
        >
          <Icon name="chevronRight" size={18} className="rotate-180" />
        </button>
        <h2 aria-live="polite">{weekTitle(monday, today)}</h2>
        <button
          type="button"
          aria-label="Next week"
          disabled={monday >= weekStart(last)}
          onClick={() => onWeek(addDays(monday, 7))}
        >
          <Icon name="chevronRight" size={18} />
        </button>
      </div>
      <div data-slot="sec-panel">
        <div ref={boxRef} data-slot="wk-scroll">
          {days.map((d, i) => (
            <DayCard
              key={d.day}
              {...d}
              name={WEEKDAYS_SHORT[i]!}
              now={d.day === today}
              selected={d.day === selected}
              onPick={onPick}
            />
          ))}
        </div>
      </div>
    </>
  );
}

function DayCard({
  day,
  tasks,
  done,
  load,
  name,
  now,
  selected,
  onPick,
}: WeekDay & { name: string; now: boolean; selected: boolean; onPick: (day: Day) => void }) {
  const text = loadText({ tasks, done });
  // One task more is shown rather than announced
  const shown = tasks.slice(0, tasks.length === WEEK_PREVIEW + 1 ? undefined : WEEK_PREVIEW);
  const rest = tasks.length - shown.length;
  return (
    <button
      type="button"
      data-slot="wk-day"
      data-d={day}
      data-now={now ? "" : undefined}
      aria-pressed={selected}
      aria-current={now ? "date" : undefined}
      aria-label={`${dayFull(day)}, ${text}`}
      onClick={() => onPick(day)}
    >
      <span data-slot="wk-date">
        <small>{name}</small>
        <b>{Number(day.slice(8))}</b>
      </span>
      <span data-slot="wk-plan">
        <span data-slot="wk-load">
          {tasks.length ? (
            <i aria-hidden="true">
              <i style={{ width: `${load * 100}%` }} />
            </i>
          ) : null}
          <small>{text}</small>
        </span>
        {shown.map((t) => (
          <span key={t.id} data-slot="wk-task" data-done={t.status === "done" ? "" : undefined}>
            {t.time ? <time>{t.time}</time> : null}
            {t.title}
          </span>
        ))}
        {rest ? <small>{`+${rest} more`}</small> : null}
      </span>
    </button>
  );
}
