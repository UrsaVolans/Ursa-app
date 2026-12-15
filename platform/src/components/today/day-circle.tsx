// Day circle — shared by the day strip (P5.3) and month calendar (#110):
// date number and weekday, today highlight, past day, dot over future planned days (#67).
// Styled in today.css (.day). Diary photo on past days will be added in #160 in both places.
import type { Ref } from "react";
import { type Day, weekday } from "~/lib/dates";
import { MONTHS, WEEKDAYS_SHORT } from "~/lib/format";
import { cn } from "~/lib/utils";

function dayNum(day: Day): number {
  return Number(day.slice(8, 10));
}

function dayLabel(day: Day): string {
  return `${dayNum(day)} ${MONTHS[Number(day.slice(5, 7)) - 1]!.toLowerCase()}`;
}

export function DayCircle({
  day,
  today,
  selected,
  planned,
  pulse = false,
  showWeekday = true,
  ref,
  onSelect,
  onPulseEnd,
}: {
  day: Day;
  today: Day;
  selected: boolean;
  /** Future day with open tasks — dot indicator (#67) */
  planned: boolean;
  /** Tap pulse animation (day strip) */
  pulse?: boolean;
  /** Weekday label below the number; the calendar shows weekday labels above the grid */
  showWeekday?: boolean;
  ref?: Ref<HTMLButtonElement>;
  onSelect: () => void;
  onPulseEnd?: () => void;
}) {
  return (
    <button
      type="button"
      ref={ref}
      data-slot="day"
      data-d={day}
      aria-label={dayLabel(day)}
      aria-pressed={selected}
      className={cn(
        "day",
        day === today && "today",
        day < today && "past",
        selected && "sel",
        planned && "planned",
        pulse && "dpulse",
      )}
      onClick={onSelect}
      onAnimationEnd={onPulseEnd}
    >
      <b>{dayNum(day)}</b>
      {showWeekday ? <small>{WEEKDAYS_SHORT[weekday(day)]}</small> : null}
    </button>
  );
}
