// Menu visibility preferences (study 139, #597): device-local switches for Menu items.
// Hiding an item removes it from Menu and omits empty groups while preserving all data.

export const MENU_HIDDEN_KEY = "ursa.menu-hidden";
export const MENU_VIS_EVENT = "ursa:menu-visibility";

export type MenuItemMeta = {
  id: string;
  label: string;
  group: string;
  soon?: boolean;
};

/** Groups in the order of Menu; the first holds what already works. */
export const MENU_GROUPS = [
  "Available now",
  "Mind & Time",
  "Money & Stuff",
  "Care & Calm",
] as const;

export const MENU_ITEM_CATALOG: readonly MenuItemMeta[] = [
  { id: "habits", label: "Habits", group: "Available now" },
  { id: "inbox", label: "Inbox", group: "Available now" },
  { id: "feedback", label: "Idea or bug", group: "Available now" },
  { id: "notes", label: "Notes", group: "Available now" },
  { id: "ideas", label: "Idea catcher", group: "Mind & Time", soon: true },
  { id: "events", label: "Events & Trips", group: "Mind & Time", soon: true },
  { id: "shopping", label: "Shopping", group: "Money & Stuff", soon: true },
  { id: "subscriptions", label: "Subscriptions", group: "Money & Stuff", soon: true },
  { id: "medicine", label: "Medicine", group: "Care & Calm", soon: true },
  { id: "pets", label: "Pets", group: "Care & Calm", soon: true },
  { id: "breathing", label: "Breathing", group: "Care & Calm", soon: true },
];

const VALID_IDS = new Set(MENU_ITEM_CATALOG.map((item) => item.id));

type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;

function browserStore(): Store | null {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null;
  }
}

export function parseHiddenMenu(raw: string | null | undefined): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const seen = new Set<string>();
    for (const v of parsed) {
      if (typeof v === "string" && VALID_IDS.has(v)) seen.add(v);
    }
    return [...seen];
  } catch {
    return [];
  }
}

/** The stored value as written: a stable snapshot for useSyncExternalStore. */
export function readHiddenMenuRaw(store: Store | null = browserStore()): string | null {
  try {
    return store?.getItem(MENU_HIDDEN_KEY) ?? null;
  } catch {
    return null;
  }
}

export function subscribeHiddenMenu(listener: () => void): () => void {
  const onStorage = (e: StorageEvent) => {
    if (e.key === MENU_HIDDEN_KEY || e.key === null) listener();
  };
  window.addEventListener(MENU_VIS_EVENT, listener);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(MENU_VIS_EVENT, listener);
    window.removeEventListener("storage", onStorage);
  };
}

export function readHiddenMenu(store: Store | null = browserStore()): string[] {
  if (!store) return [];
  try {
    return parseHiddenMenu(store.getItem(MENU_HIDDEN_KEY));
  } catch {
    return [];
  }
}

export function writeHiddenMenu(
  ids: readonly string[],
  store: Store | null = browserStore(),
): void {
  if (!store) return;
  const clean = [...new Set(ids.filter((id) => VALID_IDS.has(id)))];
  try {
    if (clean.length === 0) store.removeItem(MENU_HIDDEN_KEY);
    else store.setItem(MENU_HIDDEN_KEY, JSON.stringify(clean));
  } catch {
    // private browsing
  }
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(MENU_VIS_EVENT));
  }
}

export function toggleHiddenMenuId(ids: readonly string[], id: string): string[] {
  if (!VALID_IDS.has(id)) return [...ids];
  return ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id];
}
