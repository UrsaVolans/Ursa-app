// "Все / Задачи / Привычки" (All / Tasks / Habits) filter on Today (#117): persisted in sessionStorage like lifeapp.screen.
import type { DayFilter } from "./today-board";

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
