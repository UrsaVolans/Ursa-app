// Day circle of the month calendar (#110): date number, today, past day, dot over future planned days
// (#67) and photo of the day under a subtle dark veil (#467). Styled in calendar.css.
// The day strip on Today has its own day (day-strip.tsx) and shares the labels.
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
  /** Future day with open tasks — dot indicator (#67) */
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
      data-photo={photoSrc ? "" : undefined}
      aria-label={dayLabel(day)}
      aria-pressed={selected}
      className={cn(
        "day",
        day === today && "today",
        day < today && "past",
        selected && "sel",
        planned && "planned",
        photoSrc && "has-photo",
      )}
      onClick={onSelect}
    >
      {photoSrc ? (
        <span data-slot="day-photo" aria-hidden="true">
          <img src={photoSrc} alt="" />
        </span>
      ) : null}
      <b>{dayNum(day)}</b>
    </button>
  );
}
