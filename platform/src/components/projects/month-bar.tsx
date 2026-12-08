// Полоса месяцев и заливка прогресса года — app/js/projects.js (renderProjects).
// Высота блока не прыгает при смене года (#77): фиксированный min-height в CSS.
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
