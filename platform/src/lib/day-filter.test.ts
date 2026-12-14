import { describe, expect, test } from "bun:test";
import { DAY_FILTER_KEY, parseDayFilter, readDayFilter, writeDayFilter } from "./day-filter";

function memoryStore(initial: Record<string, string> = {}) {
  const data = { ...initial };
  return {
    getItem: (k: string) => (k in data ? data[k]! : null),
    setItem: (k: string, v: string) => {
      data[k] = v;
    },
    removeItem: (k: string) => {
      delete data[k];
    },
    data,
  };
}

describe("day filter (#117)", () => {
  test("string parsing", () => {
    expect(parseDayFilter(null)).toBe("all");
    expect(parseDayFilter("tasks")).toBe("tasks");
    expect(parseDayFilter("habits")).toBe("habits");
    expect(parseDayFilter("notes")).toBe("notes");
    expect(parseDayFilter("weird")).toBe("all");
  });

  test("reading and writing storage", () => {
    const store = memoryStore();
    expect(readDayFilter(store)).toBe("all");
    writeDayFilter("tasks", store);
    expect(store.data[DAY_FILTER_KEY]).toBe("tasks");
    expect(readDayFilter(store)).toBe("tasks");
    writeDayFilter("habits", store);
    expect(readDayFilter(store)).toBe("habits");
    writeDayFilter("all", store);
    expect(store.data[DAY_FILTER_KEY]).toBeUndefined();
    expect(readDayFilter(store)).toBe("all");
  });
});
