// Today type filter (All / Tasks / Habits / Notes, study 58): persisted in sessionStorage.
// Timeline is always the complete story of the day (170 A, 178), so effectiveDayFilter returns "all".
import type { GroupMode } from "./group-mode";

export type DayFilter = "all" | "tasks" | "habits" | "notes";

export const DAY_FILTERS: readonly { value: DayFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "tasks", label: "Tasks" },
  { value: "habits", label: "Habits" },
  { value: "notes", label: "Notes" },
];

export const DAY_FILTER_KEY = "ursa.today-filter";

type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;

function browserStore(): Store | null {
  try {
    if (typeof sessionStorage === "undefined") return null;
    return sessionStorage;
  } catch {
    return null;
  }
}

export function parseDayFilter(raw: string | null | undefined): DayFilter {
  if (raw === "tasks" || raw === "habits" || raw === "notes" || raw === "all") return raw;
  return "all";
}

export function readDayFilter(store: Store | null = browserStore()): DayFilter {
  if (!store) return "all";
  try {
    return parseDayFilter(store.getItem(DAY_FILTER_KEY));
  } catch {
    return "all";
  }
}

export function writeDayFilter(filter: DayFilter, store: Store | null = browserStore()): void {
  if (!store) return;
  try {
    if (filter === "all") store.removeItem(DAY_FILTER_KEY);
    else store.setItem(DAY_FILTER_KEY, filter);
  } catch {
    // private browsing, etc.
  }
}

/** Timeline always shows the complete day story without partial sub-filtering (study 170 A). */
export function effectiveDayFilter(filter: DayFilter, mode: GroupMode): DayFilter {
  return mode === "timeline" ? "all" : filter;
}
