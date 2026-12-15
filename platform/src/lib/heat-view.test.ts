// Heat-map view mode (11.4): parsing and browser storage persistence.
import { describe, expect, test } from "bun:test";
import { HEAT_VIEW_KEY, parseHeatView, readHeatView, writeHeatView } from "./heat-view";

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

describe("heat-map view mode (11.4)", () => {
  test("string parsing", () => {
    expect(parseHeatView(null)).toBe("both");
    expect(parseHeatView("year")).toBe("year");
    expect(parseHeatView("month")).toBe("month");
    expect(parseHeatView("weird")).toBe("both");
  });

  test("reading and writing", () => {
    const store = memoryStore();
    expect(readHeatView(store)).toBe("both");
    writeHeatView("year", store);
    expect(store.data[HEAT_VIEW_KEY]).toBe("year");
    expect(readHeatView(store)).toBe("year");
    writeHeatView("month", store);
    expect(readHeatView(store)).toBe("month");
    expect(readHeatView(null)).toBe("both");
  });
});
