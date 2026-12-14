// Heat-map view mode on habit page (11.4): "Год / Месяц / Оба" (Year / Month / Both). Choice persists
// in localStorage like grouping mode; defaults on server.

export type HeatView = "year" | "month" | "both";

export const HEAT_VIEW_KEY = "ursa.habit-heat-view";
export const HEAT_VIEW_DEFAULT: HeatView = "both";

type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;

function browserStore(): Store | null {
  try {
    if (typeof localStorage === "undefined") return null;
    return localStorage;
  } catch {
    return null;
  }
}

export function parseHeatView(raw: string | null | undefined): HeatView {
  if (raw === "year" || raw === "month" || raw === "both") return raw;
  return HEAT_VIEW_DEFAULT;
}

export function readHeatView(store: Store | null = browserStore()): HeatView {
  if (!store) return HEAT_VIEW_DEFAULT;
  try {
    return parseHeatView(store.getItem(HEAT_VIEW_KEY));
  } catch {
    return HEAT_VIEW_DEFAULT;
  }
}

export function writeHeatView(view: HeatView, store: Store | null = browserStore()): void {
  if (!store) return;
  try {
    store.setItem(HEAT_VIEW_KEY, view);
  } catch {
    // private browsing, etc.
  }
}
