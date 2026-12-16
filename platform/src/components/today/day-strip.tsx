// Today day strip (P5.3): weeks, sliding active bar, centering, edge load-more, dots (#67).
// Day circle is shared with the month calendar (day-circle.tsx, #110); motion is shared with the year strip (use-strip-motion.ts, #330).
// Based on prototype (renderDays, selectDay, scrollSelIntoCenter, extendDays).
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { plannedDaysQuery } from "~/data/planned-days";
import { useDayPhotoMap } from "~/data/use-day-photos";
import { type Day, addDays, today as ursaToday, weekStart } from "~/lib/dates";
import { DayCircle } from "./day-circle";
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
  /** Increments on tap / "↶" — triggers tap pulse and smooth pill slide */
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

  const { boxRef, barRef, selRef, pulse, endPulse, onScroll } = useStripMotion({
    selected,
    motionNonce,
    range,
    setRange,
    step: stepWeeks,
    itemSelector: "[data-slot='week']",
    edgeGap: weekEdgeGap,
  });

  const weeks = weeksBetween(range.from, range.to);

  return (
    <div data-slot="days-frame">
      <div ref={boxRef} data-slot="days" role="group" aria-label="Weekdays" onScroll={onScroll}>
        {weeks.map((weekMon) => (
          <div key={weekMon} data-slot="week" className="week">
            {Array.from({ length: 7 }, (_, i) => {
              const day = addDays(weekMon, i);
              const isSel = day === selected;
              const photoId = photoMap.get(day) ?? null;
              return (
                <DayCircle
                  key={day}
                  day={day}
                  today={today}
                  selected={isSel}
                  planned={planned.has(day)}
                  photoId={photoId}
                  pulse={pulse === day}
                  ref={isSel ? selRef : undefined}
                  onSelect={() => {
                    if (isSel && photoId && onOpenPhoto) {
                      onOpenPhoto(day);
                      return;
                    }
                    onSelect(day, { pop: true });
                  }}
                  onPulseEnd={() => endPulse(day)}
                />
              );
            })}
          </div>
        ))}
        <i ref={barRef} data-slot="daybar" className="daybar" aria-hidden="true" />
      </div>
    </div>
  );
}
