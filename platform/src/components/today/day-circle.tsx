// Day circle — shared by the day strip (P5.3) and month calendar (#110):
// date number and weekday, today highlight, past day, dot over future planned days (#67),
// and photo of the day under a subtle dark veil with outer bottom-right badge (#467).
// Styled in today.css (.day) and theme-d.css.
import type { Ref } from "react";
import { Icon } from "~/components/icons/icon";
import { useDayPhotoSrc } from "~/data/use-day-photos";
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
  photoId = null,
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
  /** Photo of the day record ID (#467) */
  photoId?: string | null;
  /** Tap pulse animation (day strip) */
  pulse?: boolean;
  /** Weekday label below the number; the calendar shows weekday labels above the grid */
  showWeekday?: boolean;
  ref?: Ref<HTMLButtonElement>;
  onSelect: () => void;
  onPulseEnd?: () => void;
}) {
  const photoSrc = useDayPhotoSrc(photoId);
  const hasPhoto = Boolean(photoSrc);

  return (
    <button
      type="button"
      ref={ref}
      data-slot="day"
      data-d={day}
      data-photo={hasPhoto ? "" : undefined}
      aria-label={dayLabel(day)}
      aria-pressed={selected}
      className={cn(
        "day",
        day === today && "today",
        day < today && "past",
        selected && "sel",
        planned && "planned",
        pulse && "dpulse",
        hasPhoto && "has-photo",
      )}
      onClick={onSelect}
      onAnimationEnd={onPulseEnd}
    >
      {photoSrc ? (
        <span data-slot="day-photo" aria-hidden="true">
          <img src={photoSrc} alt="" />
        </span>
      ) : null}
      <b>{dayNum(day)}</b>
      {showWeekday ? <small>{WEEKDAYS_SHORT[weekday(day)]}</small> : null}
      {hasPhoto ? (
        <span data-slot="day-photo-badge" aria-hidden="true">
          <Icon name="camera" size={9} stroke={2.2} />
        </span>
      ) : null}
    </button>
  );
}
