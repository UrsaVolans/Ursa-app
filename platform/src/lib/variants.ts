// Variants between which the owner is still choosing (Variant 2, 13.12): переключатели в «Настройках».
// Хранятся на устройстве (localStorage), как флаг фроста (#354): в базу не пишем, пока не выбран финал.
// Новый спорный вариант — новая строка в VARIANTS; экран читает его через useVariant() (variants-hook).

type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;

export type VariantOption = { value: string; label: string };

export type VariantDef = {
  /** Ключ в localStorage */
  key: string;
  /** Подпись в «Настройках» */
  title: string;
  /** Подсказка под подписью */
  hint: string;
  options: readonly VariantOption[];
  /** Значение, пока ничего не выбрано (и при сбое хранилища) */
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

/** Событие в окне, когда вариант сменили в этой же вкладке (storage приходит только из других). */
export const VARIANT_EVENT = "ursa:variant";

function browserStore(): Store | null {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null;
  }
}

/** Значение из хранилища или запасное, если там пусто или что-то чужое. */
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
    // приватный режим: вариант просто не запомнится
  }
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(VARIANT_EVENT, { detail: name }));
  }
}
