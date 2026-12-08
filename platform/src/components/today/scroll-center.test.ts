import { describe, expect, test } from "bun:test";
import { calendarScrollBehavior } from "./scroll-center";

describe("calendarScrollBehavior", () => {
  test("без smooth — auto", () => {
    expect(calendarScrollBehavior(false)).toBe("auto");
  });

  test("со smooth без matchMedia — smooth", () => {
    expect(calendarScrollBehavior(true)).toBe("smooth");
  });
});
