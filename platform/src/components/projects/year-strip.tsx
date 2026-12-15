// Projects year strip (P5.8): 5 visible years, centered, edge loading without clipping (#89).
// Based on app/js/projects.js (selectYear, renderYears, extendYears).
// Motion, snapping, and extending are shared with the day strip (today/use-strip-motion.ts, #330).
import { useState } from "react";
import { type StripRange, useStripMotion } from "~/components/today/use-strip-motion";
import { currentYear } from "~/lib/projects";
import { cn } from "~/lib/utils";

/** Extend by one year toward the scroll direction. */
function stepYears(r: StripRange<number>, dir: -1 | 1): StripRange<number> {
  return dir < 0 ? { from: r.from - 1, to: r.to } : { from: r.from, to: r.to + 1 };
}

/** Load more when within 24 px of an edge. */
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
  /** Project years — expand the strip range upfront. */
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

  // Expand the window if selected year or project years go outside the current bounds (like yrsFrom/yrsTo).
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
