// One-tap row of the five Today groupings under the panel handle (#536) plus a compact
// All / Tasks / Habits / Notes type filter button beside them (study 58, #591).
// Timeline is always the complete day story (170 A), so the filter button hides in Timeline.
import { startTransition, useEffect, useState } from "react";
import { Icon } from "~/components/icons/icon";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "~/components/ui/menu";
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
  filter = "all",
  onFilterChange,
}: {
  value: GroupMode;
  onChange: (m: GroupMode) => void;
  filter?: DayFilter;
  onFilterChange?: (f: DayFilter) => void;
}) {
  const activeOption = DAY_FILTERS.find((o) => o.value === filter);
  const showFilter = value !== "timeline" && Boolean(onFilterChange);
  const filtered = filter !== "all";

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
            <Icon name={m.icon} size={20} />
            {m.k === value ? <span>{m.short}</span> : null}
          </button>
        ))}
      </div>
      {showFilter && onFilterChange ? (
        <Menu>
          <MenuTrigger asChild>
            <button
              type="button"
              data-slot="modes-filter"
              data-active={filtered ? "" : undefined}
              aria-label={filtered ? `Filter: ${activeOption?.label}` : "Filter"}
              aria-haspopup="menu"
            >
              <Icon name="filter" size={18} />
              {filtered ? <i data-slot="modes-filter-dot" aria-hidden="true" /> : null}
            </button>
          </MenuTrigger>
          <MenuContent label="Show on Today" size="s" align="end">
            {DAY_FILTERS.map((opt) => (
              <MenuItem
                key={opt.value}
                data-slot="filter-opt"
                data-checked={filter === opt.value ? "" : undefined}
                onSelect={() => onFilterChange(opt.value)}
              >
                <span className="flex-1">{opt.label}</span>
                {filter === opt.value ? <Icon name="check" size={16} stroke={2.4} /> : null}
              </MenuItem>
            ))}
          </MenuContent>
        </Menu>
      ) : null}
    </div>
  );
}
