import { describe, expect, test } from "bun:test";
import { calendarScrollBehavior } from "./scroll-center";

describe("calendarScrollBehavior", () => {
  test("without smooth — auto", () => {
    expect(calendarScrollBehavior(false)).toBe("auto");
  });

  test("with smooth and no matchMedia — smooth", () => {
    expect(calendarScrollBehavior(true)).toBe("smooth");
  });
});
