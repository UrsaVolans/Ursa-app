// One day of the month calendar: the circle with the number or the photo of the day under a veil,
// and the plan dot below it. Styled in calendar.css. The day strip on Today has its own day
// (day-strip.tsx) and shares the labels.
import { useDayPhotoSrc } from "~/data/use-day-photos";
import type { Day } from "~/lib/dates";
import { MONTHS } from "~/lib/format";
import { cn } from "~/lib/utils";

export function dayNum(day: Day): number {
  return Number(day.slice(8, 10));
}

export function dayLabel(day: Day): string {
  return `${dayNum(day)} ${MONTHS[Number(day.slice(5, 7)) - 1]!.toLowerCase()}`;
}

export function DayCircle({
  day,
  today,
  selected,
  planned,
  photoId = null,
  onSelect,
}: {
  day: Day;
  today: Day;
  selected: boolean;
  /** The day has plans: a dot under the circle */
  planned: boolean;
  /** Photo of the day record ID (#467) */
  photoId?: string | null;
  onSelect: () => void;
}) {
  const photoSrc = useDayPhotoSrc(photoId);

  return (
    <button
      type="button"
      data-slot="day"
      data-d={day}
      aria-label={dayLabel(day)}
      aria-pressed={selected}
      className={cn(
        "day",
        day === today && "today",
        selected && "sel",
        planned && "planned",
        photoSrc && "has-photo",
      )}
      onClick={onSelect}
    >
      <span data-slot="cal-disc">
        {photoSrc ? (
          <span data-slot="day-photo" aria-hidden="true">
            <img src={photoSrc} alt="" />
          </span>
        ) : null}
        <b>{dayNum(day)}</b>
      </span>
      <i data-slot="cal-dot" aria-hidden="true" />
    </button>
  );
}
