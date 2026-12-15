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
    title: "Заметки в делах",
    hint: "Как сейчас — язычок под карточкой; А — две строки внутри дела; Б — значок, заметка по тапу",
    options: [
      { value: "tab", label: "Как сейчас" },
      { value: "show", label: "А · сразу" },
      { value: "icon", label: "Б · значок" },
    ],
    fallback: "tab",
  },
  projectCards: {
    key: "lifeapp.v.projectCards",
    title: "Карточки проектов",
    hint: "Как сейчас — обложки крупно или сеткой; компактные — горизонтальный список",
    options: [
      { value: "default", label: "Как сейчас" },
      { value: "compact", label: "Компактные" },
    ],
    fallback: "default",
  },
  spheresView: {
    key: "lifeapp.v.spheresView",
    title: "Шторка «Сфер»",
    hint: "Какой вид открывать первым: колесо баланса или звёзды; в самой шторке тоже можно переключить",
    options: [
      { value: "wheel", label: "Колесо" },
      { value: "stars", label: "Звёзды" },
    ],
    fallback: "wheel",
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
