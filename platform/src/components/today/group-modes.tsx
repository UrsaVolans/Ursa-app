// One-tap row of the five Today groupings under the panel handle (#536) and the filter at its end
// (study 58, #591): a sheet "Show" with All, Tasks, Habits and Notes. A chosen filter is written under
// the name of the grouping. Timeline is always the whole story of the day, so it has no filter.
import { startTransition, useEffect, useState } from "react";
import { Icon } from "~/components/icons/icon";
import { Sheet } from "~/components/ui/sheet";
import { DAY_FILTERS, type DayFilter, readDayFilter, writeDayFilter } from "~/lib/day-filter";
import { GROUP_MODES, type GroupMode } from "~/lib/group-mode";

export function useDayFilter() {
  const [filter, setFilter] = useState<DayFilter>("all");
  useEffect(() => {
    startTransition(() => setFilter(readDayFilter()));
  }, []);
  const change = (next: DayFilter) => {
    setFilter(next);
    writeDayFilter(next);
  };
  return [filter, change] as const;
}

export function GroupModes({
  value,
  onChange,
  filter,
  onFilterChange,
}: {
  value: GroupMode;
  onChange: (m: GroupMode) => void;
  filter: DayFilter;
  onFilterChange: (f: DayFilter) => void;
}) {
  const [open, setOpen] = useState(false);
  const shown = DAY_FILTERS.find((o) => o.value === filter) ?? DAY_FILTERS[0]!;
  const canFilter = value !== "timeline";
  const filtered = canFilter && shown.value !== "all";

  return (
    <div data-slot="modes">
      <div data-slot="modes-group" role="group" aria-label="Groupings">
        {GROUP_MODES.map((m) => (
          <button
            key={m.k}
            type="button"
            data-mode={m.k}
            aria-label={m.name}
            aria-pressed={m.k === value}
            onClick={() => onChange(m.k)}
          >
            <Icon name={m.icon} size={20} stroke={1.55} />
            {m.k === value ? (
              <span>
                {m.short}
                {filtered ? <small>{shown.label}</small> : null}
              </span>
            ) : null}
          </button>
        ))}
      </div>
      {canFilter ? (
        <button
          type="button"
          data-slot="modes-filter"
          data-active={filtered ? "" : undefined}
          aria-label={filtered ? `Filter: ${shown.label}` : "Filter"}
          aria-haspopup="dialog"
          onClick={() => setOpen(true)}
        >
          <Icon name="filter" size={20} stroke={1.55} />
        </button>
      ) : null}
      <Sheet open={open} onOpenChange={setOpen} title="Show">
        <div data-slot="filter-list" role="radiogroup" aria-label="Show">
          {DAY_FILTERS.map((o) => (
            <button
              key={o.value}
              type="button"
              role="radio"
              data-slot="filter-opt"
              aria-checked={o.value === filter}
              onClick={() => {
                onFilterChange(o.value);
                setOpen(false);
              }}
            >
              <span>{o.label}</span>
              {o.value === filter ? <Icon name="check" size={18} stroke={2} /> : null}
            </button>
          ))}
        </div>
      </Sheet>
    </div>
  );
}
