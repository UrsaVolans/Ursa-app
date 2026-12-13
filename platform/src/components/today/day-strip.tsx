// Полоса дней «Сегодня» (П5.3): недели, переезжающая полоска, центр, догрузка у края, точки (#67).
// Кружок дня — общий с календарём месяца (day-circle.tsx, #110); движение — общее с полосой годов (use-strip-motion.ts, #330).
// Образец — app/js/today.js (renderDays, selectDay, scrollSelIntoCenter, extendDays).
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { plannedDaysQuery } from "~/data/planned-days";
import { type Day, addDays, today as ursaToday, weekStart } from "~/lib/dates";
import { DayCircle } from "./day-circle";
import { type StripRange, useStripMotion } from "./use-strip-motion";

function weeksBetween(from: Day, to: Day): Day[] {
  const out: Day[] = [];
  for (let d = from; d <= to; d = addDays(d, 7)) out.push(d);
  return out;
}

/** Догрузка — по неделе в сторону прокрутки. */
function stepWeeks(r: StripRange<Day>, dir: -1 | 1): StripRange<Day> {
  return dir < 0 ? { from: addDays(r.from, -7), to: r.to } : { from: r.from, to: addDays(r.to, 7) };
}

/** Догружать, когда до края меньше 40 % ширины ленты. */
function weekEdgeGap(box: HTMLElement): number {
  return box.clientWidth * 0.4;
}

export function DayStrip({
  selected,
  /** Увеличивается при тапе / «↶» — пульс и плавный переезд полоски */
  motionNonce,
  onSelect,
}: {
  selected: Day;
  motionNonce: number;
  onSelect: (day: Day, opts?: { pop?: boolean }) => void;
}) {
  const today = ursaToday();
  const mon = weekStart(selected);
  const [range, setRange] = useState(() => ({
    from: addDays(mon, -14),
    to: addDays(mon, 14),
  }));

  // Выбранный ушёл за край ленты — расширяем окно (как в прототипе).
  if (mon < range.from || mon > range.to) {
    setRange({ from: addDays(mon, -14), to: addDays(mon, 14) });
  }

  const plannedQ = useQuery(plannedDaysQuery);
  const planned = new Set(plannedQ.data ?? []);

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
      <div ref={boxRef} data-slot="days" role="group" aria-label="Дни недели" onScroll={onScroll}>
        {weeks.map((weekMon) => (
          <div key={weekMon} data-slot="week" className="week">
            {Array.from({ length: 7 }, (_, i) => {
              const day = addDays(weekMon, i);
              const isSel = day === selected;
              return (
                <DayCircle
                  key={day}
                  day={day}
                  today={today}
                  selected={isSel}
                  planned={planned.has(day)}
                  pulse={pulse === day}
                  ref={isSel ? selRef : undefined}
                  onSelect={() => onSelect(day, { pop: true })}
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
