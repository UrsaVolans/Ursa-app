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

export const MENU_ITEM_CATALOG: readonly MenuItemMeta[] = [
  { id: "habits", label: "Habits", group: "Active" },
  { id: "inbox", label: "Inbox", group: "Active" },
  { id: "notes", label: "Notes", group: "Active" },
  { id: "feedback", label: "Idea or bug", group: "Active" },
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
