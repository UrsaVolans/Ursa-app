import { describe, expect, test } from "bun:test";
import {
  DAY_FILTER_KEY,
  effectiveDayFilter,
  parseDayFilter,
  readDayFilter,
  writeDayFilter,
} from "./day-filter";

function memoryStore() {
  const map = new Map<string, string>();
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => {
      map.set(k, v);
    },
    removeItem: (k: string) => {
      map.delete(k);
    },
  };
}

describe("day-filter", () => {
  test("parses valid filters and defaults invalid values to all", () => {
    expect(parseDayFilter("tasks")).toBe("tasks");
    expect(parseDayFilter("habits")).toBe("habits");
    expect(parseDayFilter("notes")).toBe("notes");
    expect(parseDayFilter("all")).toBe("all");
    expect(parseDayFilter("bogus")).toBe("all");
    expect(parseDayFilter(null)).toBe("all");
  });

  test("persists non-default filter in storage and clears on all", () => {
    const store = memoryStore();
    writeDayFilter("habits", store);
    expect(store.getItem(DAY_FILTER_KEY)).toBe("habits");
    expect(readDayFilter(store)).toBe("habits");
    writeDayFilter("all", store);
    expect(store.getItem(DAY_FILTER_KEY)).toBeNull();
    expect(readDayFilter(store)).toBe("all");
  });

  test("effectiveDayFilter disables sub-filtering in Timeline mode (170 A)", () => {
    expect(effectiveDayFilter("habits", "parts")).toBe("habits");
    expect(effectiveDayFilter("notes", "projects")).toBe("notes");
    expect(effectiveDayFilter("habits", "timeline")).toBe("all");
    expect(effectiveDayFilter("notes", "timeline")).toBe("all");
  });
});
