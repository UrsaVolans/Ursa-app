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

describe("heat-map view mode (11.4, #463)", () => {
  test("string parsing", () => {
    expect(parseHeatView(null)).toBe("month");
    expect(parseHeatView("week")).toBe("week");
    expect(parseHeatView("month")).toBe("month");
    expect(parseHeatView("year")).toBe("year");
    // Legacy stored "both" falls back cleanly to "month"
    expect(parseHeatView("both")).toBe("month");
    expect(parseHeatView("weird")).toBe("month");
  });

  test("reading and writing", () => {
    const store = memoryStore();
    expect(readHeatView(store)).toBe("month");
    writeHeatView("week", store);
    expect(store.data[HEAT_VIEW_KEY]).toBe("week");
    expect(readHeatView(store)).toBe("week");
    writeHeatView("year", store);
    expect(readHeatView(store)).toBe("year");
    expect(readHeatView(null)).toBe("month");
  });
});
