import { describe, expect, test } from "bun:test";
import { carriedText, streakShort } from "./row-info";

describe("row info captions", () => {
  test("carried over N×", () => {
    expect(carriedText(0)).toBeNull();
    expect(carriedText(undefined)).toBeNull();
    expect(carriedText(1)).toBe("carried over 1×");
    expect(carriedText(4)).toBe("carried over 4×");
  });

  test("habit streak", () => {
    expect(streakShort(0, "build")).toBeNull();
    expect(streakShort(1, "build")).toBeNull();
    expect(streakShort(2, "build")).toBe("streak 2 days");
    expect(streakShort(5, "build")).toBe("streak 5 days");
    expect(streakShort(21, "quit")).toBe("without a slip 21 days");
  });
});
