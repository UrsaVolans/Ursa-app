import { describe, expect, test } from "bun:test";
import { parseVariant, readVariant, VARIANTS, writeVariant } from "./variants";

function memStore() {
  const m = new Map<string, string>();
  return {
    m,
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
    removeItem: (k: string) => void m.delete(k),
  };
}

describe("варианты на устройстве", () => {
  test("пусто или чужое значение — запасной вариант", () => {
    expect(parseVariant("taskNotes", null)).toBe("tab");
    expect(parseVariant("taskNotes", "что-то")).toBe("tab");
    expect(parseVariant("taskNotes", "icon")).toBe("icon");
  });

  test("запись и чтение; запасной вариант не хранится", () => {
    const s = memStore();
    writeVariant("taskNotes", "icon", s);
    expect(s.m.get(VARIANTS.taskNotes.key)).toBe("icon");
    expect(readVariant("taskNotes", s)).toBe("icon");
    writeVariant("taskNotes", "tab", s);
    expect(s.m.has(VARIANTS.taskNotes.key)).toBe(false);
    expect(readVariant("taskNotes", s)).toBe("tab");
  });

  test("хранилище недоступно — запасной вариант", () => {
    const broken = {
      getItem: () => {
        throw new Error("нет");
      },
      setItem: () => {
        throw new Error("нет");
      },
      removeItem: () => {
        throw new Error("нет");
      },
    };
    expect(readVariant("taskNotes", broken)).toBe("tab");
    expect(() => writeVariant("taskNotes", "icon", broken)).not.toThrow();
    expect(readVariant("taskNotes", null)).toBe("tab");
  });

  test("у каждого варианта запасное значение — одно из своих", () => {
    for (const def of Object.values(VARIANTS)) {
      expect(def.options.some((o) => o.value === def.fallback)).toBe(true);
    }
  });

  test("карточки проектов по умолчанию старые, компактные запоминаются", () => {
    const s = memStore();
    expect(readVariant("projectCards", s)).toBe("default");
    writeVariant("projectCards", "compact", s);
    expect(readVariant("projectCards", s)).toBe("compact");
    writeVariant("projectCards", "default", s);
    expect(s.m.has(VARIANTS.projectCards.key)).toBe(false);
  });
});
