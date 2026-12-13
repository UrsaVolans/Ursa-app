import { describe, expect, test } from "bun:test";
import { carriedText, streakShort } from "./row-info";

describe("инфографика строк", () => {
  test("перенесено N×", () => {
    expect(carriedText(0)).toBeNull();
    expect(carriedText(undefined)).toBeNull();
    expect(carriedText(1)).toBe("перенесено 1×");
    expect(carriedText(4)).toBe("перенесено 4×");
  });

  test("серия привычки", () => {
    expect(streakShort(0, "build")).toBeNull();
    expect(streakShort(1, "build")).toBeNull();
    expect(streakShort(2, "build")).toBe("серия 2 дня");
    expect(streakShort(5, "build")).toBe("серия 5 дней");
    expect(streakShort(21, "quit")).toBe("без срыва 21 день");
  });
});
