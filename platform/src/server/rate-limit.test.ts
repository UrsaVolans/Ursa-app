import { describe, expect, test } from "bun:test";
import { RateLimit } from "./rate-limit";

describe("ограничение частоты", () => {
  test("не больше N за промежуток, у каждого агента свой счёт", () => {
    const limit = new RateLimit(2, 1000);
    expect([limit.allow("a", 0), limit.allow("a", 1), limit.allow("a", 2)]).toEqual([
      true,
      true,
      false,
    ]);
    expect(limit.allow("b", 3)).toBe(true);
    expect(limit.allow("a", 1001)).toBe(true);
  });
});
