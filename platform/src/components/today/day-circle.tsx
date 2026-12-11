// Кружок дня — общий для полосы дней (П5.3) и календаря месяца (#110):
// число и день недели, «сегодня», прошедший день, точка над будущим днём с делами (#67).
// Вид — today.css (.day). Фото дневника в прошедших днях добавит #160 — здесь, сразу в оба места.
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
  /** Будущий день с открытыми делами — точка (#67) */
  planned: boolean;
  /** Пульс после тапа (полоса дней) */
  pulse?: boolean;
  /** День недели под числом; в календаре подписи — над сеткой */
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
