// Years above the project list (#565): a quiet left-aligned row, scrolling sideways when long.
// The centred endless strip (year-strip) stays on Diary and the sphere screen.
import { useLayoutEffect, useRef } from "react";

export function ProjectYears({
  years,
  selected,
  onSelect,
}: {
  years: number[];
  selected: number;
  onSelect: (year: number) => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  // Keep the selected year in view: a long row starts scrolled to it
  useLayoutEffect(() => {
    const el = box.current;
    const on = el?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (el && on) el.scrollLeft = on.offsetLeft - (el.clientWidth - on.offsetWidth) / 2;
  }, [selected, years.length]);

  return (
    <div ref={box} data-slot="years" data-quiet="" role="group" aria-label="Year">
      {years.map((y) => (
        <button
          key={y}
          type="button"
          data-y={y}
          aria-pressed={y === selected}
          onClick={() => onSelect(y)}
        >
          <span>{y}</span>
        </button>
      ))}
    </div>
  );
}
