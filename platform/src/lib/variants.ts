// Variants under owner evaluation (Variant 2): toggles in Settings.
// Stored per device in localStorage (like the frosted glass flag, #354) without DB persistence yet.
// Add new disputed variants in VARIANTS; screens read them via useVariant().

type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;

export type VariantOption = { value: string; label: string };

export type VariantDef = {
  /** localStorage key */
  key: string;
  /** Label in Settings */
  title: string;
  /** Caption below the label */
  hint: string;
  options: readonly VariantOption[];
  /** Fallback when unset or storage fails */
  fallback: string;
};

export const VARIANTS = {
  taskNotes: {
    key: "lifeapp.v.taskNotes",
    title: "Notes on tasks",
    hint: "As now — tab under the card; A — two lines inside the task; B — icon, note on tap",
    options: [
      { value: "tab", label: "As now" },
      { value: "show", label: "A · inline" },
      { value: "icon", label: "B · icon" },
    ],
    fallback: "tab",
  },
  projectCards: {
    key: "lifeapp.v.projectCards",
    title: "Project cards",
    hint: "As now — large covers or grid; compact — horizontal list",
    options: [
      { value: "default", label: "As now" },
      { value: "compact", label: "Compact" },
    ],
    fallback: "default",
  },
  spheresView: {
    key: "lifeapp.v.spheresView",
    title: "Spheres sheet",
    hint: "Which view opens first: balance wheel or stars; you can switch in the sheet too",
    options: [
      { value: "wheel", label: "Wheel" },
      { value: "stars", label: "Stars" },
    ],
    fallback: "wheel",
  },
  dashboard: {
    key: "lifeapp.v.dashboard",
    title: "Dashboard layout",
    hint: "Structured tiles or a calm editorial layout for the Today and Projects pull-downs",
    options: [
      { value: "structured", label: "Structured" },
      { value: "calm", label: "Calm" },
    ],
    fallback: "structured",
  },
} as const satisfies Record<string, VariantDef>;

export type VariantName = keyof typeof VARIANTS;
export type VariantValue<N extends VariantName> = (typeof VARIANTS)[N]["options"][number]["value"];

/** Window event fired when a variant changes in the same tab (storage event covers other tabs). */
export const VARIANT_EVENT = "ursa:variant";

function browserStore(): Store | null {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null;
  }
}

/** Value from storage, or fallback when empty or invalid. */
export function parseVariant<N extends VariantName>(
  name: N,
  raw: string | null | undefined,
): VariantValue<N> {
  const def: VariantDef = VARIANTS[name];
  return (def.options.some((o) => o.value === raw) ? raw : def.fallback) as VariantValue<N>;
}

export function readVariant<N extends VariantName>(
  name: N,
  store: Store | null = browserStore(),
): VariantValue<N> {
  if (!store) return parseVariant(name, null);
  try {
    return parseVariant(name, store.getItem(VARIANTS[name].key));
  } catch {
    return parseVariant(name, null);
  }
}

export function writeVariant<N extends VariantName>(
  name: N,
  value: VariantValue<N>,
  store: Store | null = browserStore(),
): void {
  if (!store) return;
  const def: VariantDef = VARIANTS[name];
  try {
    if (value === def.fallback) store.removeItem(def.key);
    else store.setItem(def.key, value);
  } catch {
    // private browsing: choice will simply not persist
  }
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(VARIANT_EVENT, { detail: name }));
  }
}
