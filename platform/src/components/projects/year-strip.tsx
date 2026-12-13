// Полоса годов «Проекты» (П5.8): 5 видимых лет, центр, догрузка у края, без обрезки (#89).
// Образец — app/js/projects.js (selectYear, renderYears, extendYears).
// Движение, доводка и догрузка — общие с полосой дней (today/use-strip-motion.ts, #330).
import { useState } from "react";
import { type StripRange, useStripMotion } from "~/components/today/use-strip-motion";
import { currentYear } from "~/lib/projects";
import { cn } from "~/lib/utils";

/** Догрузка — по году в сторону прокрутки. */
function stepYears(r: StripRange<number>, dir: -1 | 1): StripRange<number> {
  return dir < 0 ? { from: r.from - 1, to: r.to } : { from: r.from, to: r.to + 1 };
}

/** Догружать, когда до края меньше 24 px. */
function yearEdgeGap(): number {
  return 24;
}

export function YearStrip({
  selected,
  motionNonce,
  yearsHint,
  onSelect,
}: {
  selected: number;
  motionNonce: number;
  /** Годы проектов — расширяют ленту заранее */
  yearsHint: number[];
  onSelect: (year: number, opts?: { pop?: boolean }) => void;
}) {
  const cy = currentYear();
  const [range, setRange] = useState(() => {
    let lo = cy - 5;
    let hi = cy + 5;
    for (const y of yearsHint) {
      lo = Math.min(lo, y);
      hi = Math.max(hi, y);
    }
    lo = Math.min(lo, selected - 3);
    hi = Math.max(hi, selected + 3);
    return { from: lo, to: hi };
  });

  // Выбранный или годы проектов ушли за край — расширяем окно (как yrsFrom/yrsTo).
  let needFrom = Math.min(range.from, selected - 3, cy - 5);
  let needTo = Math.max(range.to, selected + 3, cy + 5);
  for (const y of yearsHint) {
    needFrom = Math.min(needFrom, y);
    needTo = Math.max(needTo, y);
  }
  if (needFrom < range.from || needTo > range.to) {
    setRange({ from: needFrom, to: needTo });
  }

  const { boxRef, barRef, selRef, pulse, endPulse, onScroll } = useStripMotion({
    selected,
    motionNonce,
    range,
    setRange,
    step: stepYears,
    itemSelector: "button",
    edgeGap: yearEdgeGap,
  });

  const years: number[] = [];
  for (let y = range.from; y <= range.to; y++) years.push(y);

  return (
    <div data-slot="yrs-frame" role="group" aria-label="Год">
      <div ref={boxRef} data-slot="yrs" onScroll={onScroll}>
        {years.map((y) => {
          const isSel = y === selected;
          return (
            <button
              key={y}
              type="button"
              ref={isSel ? selRef : undefined}
              data-y={y}
              aria-pressed={isSel}
              aria-current={y === cy ? "date" : undefined}
              className={cn(pulse === y && "dpulse")}
              onClick={() => {
                if (selected !== y) onSelect(y, { pop: true });
              }}
              onAnimationEnd={() => endPulse(y)}
            >
              {y}
            </button>
          );
        })}
        <i ref={barRef} className="daybar" aria-hidden="true" />
      </div>
    </div>
  );
}
