// Today day strip (P5.3): whole weeks from Monday to Sunday, a swipe moves by a week, the selected day
// keeps its place in the week. Edge load-more and centring are shared with the year strip
// (use-strip-motion.ts, #330). Styles: main-screens.css.
import { useQuery } from "@tanstack/react-query";
import { type Ref, useState } from "react";
import { plannedDaysQuery } from "~/data/planned-days";
import { useDayPhotoMap, useDayPhotoSrc } from "~/data/use-day-photos";
import { type Day, addDays, today as ursaToday, weekStart, weekday } from "~/lib/dates";
import { WEEKDAYS_SHORT } from "~/lib/format";
import { cn } from "~/lib/utils";
import { dayLabel, dayNum } from "./day-circle";
import { type StripRange, useStripMotion } from "./use-strip-motion";

function weeksBetween(from: Day, to: Day): Day[] {
  const out: Day[] = [];
  for (let d = from; d <= to; d = addDays(d, 7)) out.push(d);
  return out;
}

/** Extend by one week toward the scroll direction. */
function stepWeeks(r: StripRange<Day>, dir: -1 | 1): StripRange<Day> {
  return dir < 0 ? { from: addDays(r.from, -7), to: r.to } : { from: r.from, to: addDays(r.to, 7) };
}

/** Load more when within 40% of the strip width from an edge. */
function weekEdgeGap(box: HTMLElement): number {
  return box.clientWidth * 0.4;
}

export function DayStrip({
  selected,
  /** Increments on a tap and on the way back to today: the strip glides to the week of the day */
  motionNonce,
  onSelect,
  onOpenPhoto,
}: {
  selected: Day;
  motionNonce: number;
  onSelect: (day: Day, opts?: { pop?: boolean }) => void;
  /** Re-tapping the already-selected day circle when it has a photo opens the photo sheet (#467). */
  onOpenPhoto?: (day: Day) => void;
}) {
  const today = ursaToday();
  const mon = weekStart(selected);
  const [range, setRange] = useState(() => ({
    from: addDays(mon, -14),
    to: addDays(mon, 14),
  }));

  // Expand the window if the selected day goes outside the strip bounds (matches prototype).
  if (mon < range.from || mon > range.to) {
    setRange({ from: addDays(mon, -14), to: addDays(mon, 14) });
  }

  const plannedQ = useQuery(plannedDaysQuery);
  const planned = new Set(plannedQ.data ?? []);
  const photoMap = useDayPhotoMap();

  const { boxRef, selRef, onScroll } = useStripMotion({
    selected,
    motionNonce,
    range,
    setRange,
    step: stepWeeks,
    itemSelector: "[data-slot='week']",
    anchor: "[data-slot='week']",
    edgeGap: weekEdgeGap,
  });

  const weeks = weeksBetween(range.from, range.to);

  return (
    <div
      ref={boxRef}
      data-slot="days"
      data-pull=""
      role="group"
      aria-label="Weekdays"
      onScroll={onScroll}
    >
      {weeks.map((weekMon) => (
        <div key={weekMon} data-slot="week">
          {Array.from({ length: 7 }, (_, i) => {
            const day = addDays(weekMon, i);
            const isSel = day === selected;
            const photoId = photoMap.get(day) ?? null;
            return (
              <StripDay
                key={day}
                day={day}
                today={today}
                selected={isSel}
                planned={planned.has(day)}
                photoId={photoId}
                ref={isSel ? selRef : undefined}
                onSelect={() => {
                  if (isSel && photoId && onOpenPhoto) onOpenPhoto(day);
                  else onSelect(day, { pop: true });
                }}
              />
            );
          })}
        </div>
      ))}
    </div>
  );
}

/** One day: the letter of the weekday above a circle with the number or the photo of the day. */
function StripDay({
  day,
  today,
  selected,
  planned,
  photoId,
  ref,
  onSelect,
}: {
  day: Day;
  today: Day;
  selected: boolean;
  /** Future day with open tasks: a dot under the circle (#67) */
  planned: boolean;
  photoId: string | null;
  ref?: Ref<HTMLButtonElement>;
  onSelect: () => void;
}) {
  const photoSrc = useDayPhotoSrc(photoId);
  return (
    <button
      type="button"
      ref={ref}
      data-slot="day"
      data-d={day}
      data-photo={photoSrc ? "" : undefined}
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
      <small>{WEEKDAYS_SHORT[weekday(day)]![0]}</small>
      <b>
        {photoSrc ? <img src={photoSrc} alt="" aria-hidden="true" /> : null}
        <span>{dayNum(day)}</span>
      </b>
    </button>
  );
}
