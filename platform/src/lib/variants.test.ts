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
    expect(parseVariant("taskNotes", null)).toBe("tab");
    expect(parseVariant("taskNotes", "что-то")).toBe("tab");
    expect(parseVariant("taskNotes", "icon")).toBe("icon");
  });

  test("read and write; default value clears storage entry", () => {
    const s = memStore();
    writeVariant("taskNotes", "icon", s);
    expect(s.m.get(VARIANTS.taskNotes.key)).toBe("icon");
    expect(readVariant("taskNotes", s)).toBe("icon");
    writeVariant("taskNotes", "tab", s);
    expect(s.m.has(VARIANTS.taskNotes.key)).toBe(false);
    expect(readVariant("taskNotes", s)).toBe("tab");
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
    expect(readVariant("taskNotes", broken)).toBe("tab");
    expect(() => writeVariant("taskNotes", "icon", broken)).not.toThrow();
    expect(readVariant("taskNotes", null)).toBe("tab");
  });

  test("each variant has a valid default among its options", () => {
    for (const def of Object.values(VARIANTS)) {
      expect(def.options.some((o) => o.value === def.fallback)).toBe(true);
    }
  });

  test("dashboard layout defaults to structured; calm persists on device", () => {
    const s = memStore();
    expect(readVariant("dashboard", s)).toBe("structured");
    expect(parseVariant("dashboard", "nope")).toBe("structured");
    writeVariant("dashboard", "calm", s);
    expect(s.m.get(VARIANTS.dashboard.key)).toBe("calm");
    expect(readVariant("dashboard", s)).toBe("calm");
    writeVariant("dashboard", "structured", s);
    expect(s.m.has(VARIANTS.dashboard.key)).toBe(false);
  });

  test("project cards default to legacy style; compact persists on device", () => {
    const s = memStore();
    expect(readVariant("projectCards", s)).toBe("default");
    writeVariant("projectCards", "compact", s);
    expect(readVariant("projectCards", s)).toBe("compact");
    writeVariant("projectCards", "default", s);
    expect(s.m.has(VARIANTS.projectCards.key)).toBe(false);
  });
});
