// Today grouping mode (task 8 / P5.6): day parts · spheres · projects · "Сейчас и Потом" (Now & Later).
// Selection persists for the day until tomorrow via localStorage + settings.groupMode, as in prototype
import type { UiIconName } from "~/components/icons/paths";
import type { Day } from "./dates";
import { today } from "./dates";

export const GROUP_MODES = [
  { k: "parts", name: "Parts of day", short: "Parts of day", icon: "modeParts" as UiIconName },
  { k: "projects", name: "By projects", short: "Projects", icon: "modeProjects" as UiIconName },
  { k: "spheres", name: "By spheres", short: "Spheres", icon: "modeSpheres" as UiIconName },
  { k: "now", name: "Now and Later", short: "Now / Later", icon: "modeNow" as UiIconName },
  { k: "timeline", name: "Timeline", short: "Timeline", icon: "modeTimeline" as UiIconName },
] as const;

export type GroupMode = (typeof GROUP_MODES)[number]["k"];

export type GroupModeValue = { m: GroupMode; day: Day; at: string };

export const ORDER_KEY = {
  parts: "order",
  spheres: "orderS",
  projects: "orderP",
  now: "orderN",
  timeline: "order",
} as const satisfies Record<GroupMode, "order" | "orderS" | "orderP" | "orderN">;

export type OrderField = (typeof ORDER_KEY)[GroupMode];

export const GROUP_MODE_KEY = "lifeapp.groupMode";

type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;

function browserStore(): Store | null {
  try {
    if (typeof localStorage === "undefined") return null;
    return localStorage;
  } catch {
    return null;
  }
}

export function isGroupMode(v: string | null | undefined): v is GroupMode {
  return GROUP_MODES.some((m) => m.k === v);
}

export function modeOf(k: string | null | undefined) {
  return GROUP_MODES.find((m) => m.k === k) ?? GROUP_MODES[0];
}

/** Parse stored mode JSON; returns null for unknown keys. */
export function parseGroupMode(raw: unknown): GroupModeValue | null {
  if (!raw || typeof raw !== "object") return null;
  const o = raw as { m?: unknown; day?: unknown; at?: unknown };
  if (typeof o.m !== "string" || !isGroupMode(o.m)) return null;
  if (typeof o.day !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(o.day)) return null;
  if (typeof o.at !== "string") return null;
  return { m: o.m, day: o.day as Day, at: o.at };
}

export function readLocalGroupMode(store: Store | null = browserStore()): GroupModeValue | null {
  if (!store) return null;
  try {
    return parseGroupMode(JSON.parse(store.getItem(GROUP_MODE_KEY) || "null"));
  } catch {
    return null;
  }
}

export function writeLocalGroupMode(
  value: GroupModeValue,
  store: Store | null = browserStore(),
): void {
  if (!store) return;
  try {
    store.setItem(GROUP_MODE_KEY, JSON.stringify(value));
  } catch {
    // private browsing, etc.
  }
}

/**
 * Active mode: newer between settings and localStorage, provided its day equals today;
 * otherwise defaults to day parts (matches curMode in prototype).
 */
export function curMode(
  settingsMode: GroupModeValue | null | undefined,
  localMode: GroupModeValue | null | undefined,
  todayDay: Day = today(),
): GroupMode {
  const candidates = [settingsMode, localMode]
    .filter((x): x is GroupModeValue => !!x && !!x.m)
    .sort((a, b) => String(b.at || "").localeCompare(String(a.at || "")));
  const c = candidates[0];
  return c && c.day === todayDay && isGroupMode(c.m) ? c.m : "parts";
}

export function makeGroupMode(m: GroupMode, day: Day = today()): GroupModeValue {
  return { m, day, at: new Date().toISOString() };
}
