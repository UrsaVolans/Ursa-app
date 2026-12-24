// Year and month of the habit page: the year is for looking only, a day of the month opens its sheet.
// Target: docs/design-reference.md, "Habit page". Look: styles/habit-page.css.
import { type CSSProperties, useState } from "react";
import { Icon } from "~/components/icons/icon";
import { addDays, type Day, diffDays, monthOf, weekday, weekStart } from "~/lib/dates";
import { MONTHS, WEEKDAYS_SHORT } from "~/lib/format";
import {
  habitCellMap,
  type HabitCell,
  type HabitMarkRecord,
  habitMonths,
  habitMonthText,
  habitPeriod,
  type HabitRecord,
  habitWeekPeriod,
  monthDays,
  periodText,
} from "~/lib/habits";

type Props = { habit: HabitRecord; marks: ReadonlyMap<string, HabitMarkRecord>; todayDay: Day };

export function HabitCalendar({
  habit,
  marks,
  todayDay,
  onDay,
}: Props & { onDay: (day: Day) => void }) {
  const now = monthOf(todayDay);
  const months = habitMonths(habit, marks, todayDay);
  const [chosen, setChosen] = useState<{ month: string; from: 1 | -1 } | null>(null);
  const month = chosen && months.includes(chosen.month) ? chosen.month : now;
  const at = months.indexOf(month);
  const turn = (from: 1 | -1) => setChosen({ month: months[at + from]!, from });

  const days = monthDays(month);
  const cells = habitCellMap(habit, days, marks, todayDay);
  const week = habitWeekPeriod(habit, marks, todayDay);
  const name = MONTHS[Number(month.slice(5)) - 1]!;

  return (
    <>
      <HabitYear habit={habit} marks={marks} todayDay={todayDay} year={month.slice(0, 4)} />
      <div data-slot="hmonth-head">
        <div aria-live="polite">
          <h2>{name}</h2>
          <span>{habitMonthText(habit, month, marks, todayDay)}</span>
        </div>
        <button
          type="button"
          aria-label="Previous month"
          disabled={at <= 0}
          onClick={() => turn(-1)}
        >
          <Icon name="chevronDown" size={20} stroke={1.9} />
        </button>
        <button
          type="button"
          aria-label="Next month"
          disabled={at >= months.length - 1 || month >= now}
          onClick={() => turn(1)}
        >
          <Icon name="chevronDown" size={20} stroke={1.9} />
        </button>
      </div>
      <div data-slot="hmonth-week" aria-hidden="true">
        {WEEKDAYS_SHORT.map((d) => (
          <span key={d}>{d[0]}</span>
        ))}
      </div>
      <div
        key={month}
        data-slot="hmonth"
        data-from={chosen?.month === month ? chosen.from : undefined}
      >
        {days.map((day, i) => (
          <DayCell
            key={day}
            day={day}
            cell={cells.get(day)!}
            label={`${i + 1} ${name}`}
            isToday={day === todayDay}
            style={i ? undefined : { gridColumnStart: weekday(day) + 1 }}
            onOpen={() => onDay(day)}
          />
        ))}
      </div>
      {month === now && week.total ? (
        <p data-slot="hweek">This week {periodText(week)} so far</p>
      ) : null}
    </>
  );
}

const CELL_WORDS: Record<HabitCell["state"], string> = {
  off: "not planned",
  future: "ahead",
  done: "done",
  part: "partly done",
  used: "within the limit so far",
  none: "not done",
};

function DayCell({
  day,
  cell,
  label,
  isToday,
  style,
  onOpen,
}: {
  day: Day;
  cell: HabitCell;
  label: string;
  isToday: boolean;
  style?: CSSProperties;
  onOpen: () => void;
}) {
  const level = cell.state === "part" || cell.state === "used" ? cell.share : 0;
  return (
    <button
      type="button"
      data-day={day}
      data-state={cell.state}
      data-today={isToday ? "" : undefined}
      disabled={cell.state === "off" || cell.state === "future"}
      aria-label={`${label}, ${CELL_WORDS[cell.state]}`}
      style={style}
      onClick={onOpen}
    >
      <span>
        <i style={{ scale: `1 ${level}` }} />
        <b>{Number(day.slice(8))}</b>
      </span>
    </button>
  );
}

const COLUMNS = 53;

function HabitYear({ habit, marks, todayDay, year }: Props & { year: string }) {
  const first = `${year}-01-01`;
  const last = `${year}-12-31`;
  const start = weekStart(first);
  const list = Array.from({ length: diffDays(first, last) + 1 }, (_, i) => addDays(first, i));
  const cells = habitCellMap(habit, list, marks, todayDay);
  const period = habitPeriod(habit, first, last, marks, todayDay);
  return (
    <section data-slot="hyear" aria-label={year}>
      <h2>
        {year}
        <span>{period.total ? periodText(period) : ""}</span>
      </h2>
      <div data-slot="hyear-map" aria-hidden="true">
        {list.map((day, i) => (
          <i
            key={day}
            data-state={day > todayDay ? "future" : cells.get(day)!.state}
            data-today={day === todayDay ? "" : undefined}
            style={i ? undefined : { gridRowStart: weekday(day) + 1 }}
          />
        ))}
      </div>
      <div data-slot="hyear-months" aria-hidden="true">
        {MONTHS.map((name, m) => {
          const day = `${year}-${String(m + 1).padStart(2, "0")}-01`;
          const column = Math.floor(diffDays(start, day) / 7);
          return (
            <span key={name} style={{ left: `${(column / COLUMNS) * 100}%` }}>
              {name[0]}
            </span>
          );
        })}
      </div>
    </section>
  );
}
