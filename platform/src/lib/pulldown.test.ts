import { describe, expect, test } from "bun:test";
import { pullClaim, releaseGoal } from "./pulldown";

describe("release", () => {
  test("without a flick the nearer end wins", () => {
    expect(releaseGoal(0.49, 0)).toBe(0);
    expect(releaseGoal(0.5, 0)).toBe(1);
    expect(releaseGoal(0.1, 0.3)).toBe(0);
  });
  test("a flick decides the direction", () => {
    expect(releaseGoal(0.1, 0.4)).toBe(1);
    expect(releaseGoal(0.9, -0.4)).toBe(0);
  });
});

describe("pullClaim: gesture arbitration on panel", () => {
  const closedTop = { open: false, atTop: true, zone: false };
  test("waits while finger stays within slop", () => {
    expect(pullClaim(2, 5, closedTop)).toBe("wait");
  });
  test("horizontal drag is passed (day strip, swipe)", () => {
    expect(pullClaim(20, 10, closedTop)).toBe("pass");
  });
  test("list at top: downward drags sheet, upward scrolls", () => {
    expect(pullClaim(0, 10, closedTop)).toBe("pull");
    expect(pullClaim(0, -10, closedTop)).toBe("pass");
  });
  test("scrolled list: downward scrolls list, except on filter bar which pulls sheet", () => {
    expect(pullClaim(0, 10, { open: false, atTop: false, zone: false })).toBe("pass");
    expect(pullClaim(0, 10, { open: false, atTop: false, zone: true })).toBe("pull");
  });
  test("open summary lets any vertical gesture move the sheet", () => {
    const open = { open: true, atTop: false, zone: false };
    expect(pullClaim(0, -10, open)).toBe("pull");
    expect(pullClaim(0, 10, open)).toBe("pull");
    expect(pullClaim(15, -10, open)).toBe("pass");
  });
});
