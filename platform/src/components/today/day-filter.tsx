// «Все / Задачи / Привычки» (#117) — Segmented + sessionStorage.
import { useState } from "react";
import { Segmented } from "~/components/ui/segmented";
import { readDayFilter, writeDayFilter } from "~/lib/day-filter";
import type { DayFilter } from "~/lib/today-board";

const OPTIONS: { value: DayFilter; label: string }[] = [
  { value: "all", label: "Все" },
  { value: "tasks", label: "Задачи" },
  { value: "habits", label: "Привычки" },
];

export function DayFilterBar({
  value,
  onChange,
}: {
  value: DayFilter;
  onChange: (v: DayFilter) => void;
}) {
  return (
    <div data-slot="filters" className="mb-sp-8 flex gap-sp-4">
      <Segmented
        label="Фильтр дел и привычек"
        options={OPTIONS}
        value={value}
        onChange={onChange}
      />
    </div>
  );
}

/** Состояние фильтра с записью в sessionStorage. */
export function useDayFilter() {
  const [filter, setFilter] = useState<DayFilter>(() => readDayFilter());
  const change = (v: DayFilter) => {
    setFilter(v);
    writeDayFilter(v);
  };
  return [filter, change] as const;
}
