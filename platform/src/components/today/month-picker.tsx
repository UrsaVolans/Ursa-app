// One month to choose a day from, opened in place under "Date" in the task sheet. Weeks begin on
// Monday; the arrows change the month. Look: styles/sheets.css.
import { useState } from "react";
import { Icon } from "~/components/icons/icon";
import { addMonths, type Month, monthGrid } from "~/lib/calendar";
import { type Day, monthOf } from "~/lib/dates";
import { dayLabelLong, MONTHS } from "~/lib/format";
import { WEEKDAYS_TWO } from "~/lib/task-sheet";

export function MonthPicker({
  value,
  start,
  onPick,
  onRows,
  max,
}: {
  value: Day | null;
  /** Its month is shown first */
  start: Day;
  onPick: (day: Day) => void;
  /** Weeks in the shown month: the sheet grows with them */
  onRows: (rows: number) => void;
  /** Later days cannot be chosen */
  max?: Day;
}) {
  const [month, setMonth] = useState<Month>(() => monthOf(value ?? start));
  const { lead, days } = monthGrid(month);
  const turn = (n: number) => {
    const next = addMonths(month, n);
    setMonth(next);
    onRows(monthGrid(next).rows);
  };

  return (
    <div data-slot="month-pick" role="group" aria-label="Choose a day">
      <div data-slot="month-head">
        <span aria-live="polite">
          {MONTHS[Number(month.slice(5)) - 1]} {month.slice(0, 4)}
        </span>
        <button type="button" aria-label="Previous month" onClick={() => turn(-1)}>
          <Icon name="back" size={18} stroke={1.55} />
        </button>
        <button type="button" aria-label="Next month" onClick={() => turn(1)}>
          <Icon name="back" size={18} stroke={1.55} className="rotate-180" />
        </button>
      </div>
      <div data-slot="month-grid">
        {WEEKDAYS_TWO.map((w) => (
          <em key={w} aria-hidden="true">
            {w}
          </em>
        ))}
        {days.map((d, i) => (
          <button
            key={d}
            type="button"
            data-day={d}
            aria-label={dayLabelLong(d)}
            aria-pressed={d === value}
            disabled={max !== undefined && d > max}
            style={i === 0 ? { gridColumnStart: lead + 1 } : undefined}
            onClick={() => onPick(d)}
          >
            {Number(d.slice(8))}
          </button>
        ))}
      </div>
    </div>
  );
}
