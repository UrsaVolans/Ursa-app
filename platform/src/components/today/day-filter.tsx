// "Все / Задачи / Привычки / Заметки" (All / Tasks / Habits / Notes) filter + Inbox icon (#117, #195, Variant 2).
import { startTransition, useEffect, useState } from "react";
import { Icon } from "~/components/icons/icon";
import { useInboxCount } from "~/components/today/inbox-sheet";
import { Segmented } from "~/components/ui/segmented";
import { readDayFilter, writeDayFilter } from "~/lib/day-filter";
import type { DayFilter } from "~/lib/today-board";
import { cn } from "~/lib/utils";

const OPTIONS: { value: DayFilter; label: string }[] = [
  { value: "all", label: "Все" },
  { value: "tasks", label: "Задачи" },
  { value: "habits", label: "Привычки" },
  { value: "notes", label: "Заметки" },
];

export function DayFilterBar({
  value,
  onChange,
  onOpenInbox,
}: {
  value: DayFilter;
  onChange: (v: DayFilter) => void;
  onOpenInbox: () => void;
}) {
  const count = useInboxCount();
  const empty = count === 0;

  return (
    <div data-slot="filters" className="mb-sp-8 flex gap-sp-4">
      <Segmented
        label="Фильтр дел и привычек"
        options={OPTIONS}
        value={value}
        onChange={onChange}
      />
      <button
        type="button"
        data-slot="inbox-btn"
        aria-label={empty ? "Входящие и когда-нибудь: пусто" : "Входящие и когда-нибудь"}
        className={cn(
          "grid size-btn-l flex-none place-items-center rounded-pill bg-soft text-ink shadow-card transition-colors",
          empty && "text-line",
        )}
        onClick={onOpenInbox}
      >
        <Icon name="inbox" size={20} />
      </button>
    </div>
  );
}

/** Filter state persisted in sessionStorage. */
export function useDayFilter() {
  const [filter, setFilter] = useState<DayFilter>("all");
  useEffect(() => {
    startTransition(() => setFilter(readDayFilter()));
  }, []);
  const change = (v: DayFilter) => {
    setFilter(v);
    writeDayFilter(v);
  };
  return [filter, change] as const;
}
