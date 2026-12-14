// Month strip and year progress fill — app/js/projects.js (renderProjects).
// Keeps block height stable when switching years (#77) via a fixed min-height in CSS.
import { MONTHS } from "~/lib/format";
import { monthClass, monthShort, yearProgressFrac } from "~/lib/projects";
import { cn } from "~/lib/utils";

export function MonthBar({ year }: { year: number }) {
  const frac = yearProgressFrac(year);
  return (
    <div data-slot="months" role="img" aria-label={`Прошло ${Math.round(frac * 100)} % года`}>
      <i className="mfill" style={{ width: `${(frac * 100).toFixed(2)}%` }} aria-hidden="true" />
      {MONTHS.map((_, i) => (
        <span key={i} className={cn(monthClass(i, year))}>
          {monthShort(i)}
        </span>
      ))}
    </div>
  );
}
