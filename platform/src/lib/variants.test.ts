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

describe("on-device variants", () => {
  test("empty or unknown value falls back to default", () => {
    expect(parseVariant("taskNotes", null)).toBe("icon");
    expect(parseVariant("taskNotes", "tab")).toBe("icon");
    expect(parseVariant("taskNotes", "show")).toBe("show");
  });

  test("read and write; default value clears storage entry", () => {
    const s = memStore();
    writeVariant("taskNotes", "show", s);
    expect(s.m.get(VARIANTS.taskNotes.key)).toBe("show");
    expect(readVariant("taskNotes", s)).toBe("show");
    writeVariant("taskNotes", "icon", s);
    expect(s.m.has(VARIANTS.taskNotes.key)).toBe(false);
    expect(readVariant("taskNotes", s)).toBe("icon");
  });

  test("unavailable storage falls back to default", () => {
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
    expect(readVariant("taskNotes", broken)).toBe("icon");
    expect(() => writeVariant("taskNotes", "show", broken)).not.toThrow();
    expect(readVariant("taskNotes", null)).toBe("icon");
  });

  test("each variant has a valid default among its options", () => {
    for (const def of Object.values(VARIANTS)) {
      expect(def.options.some((o) => o.value === def.fallback)).toBe(true);
    }
  });
});
