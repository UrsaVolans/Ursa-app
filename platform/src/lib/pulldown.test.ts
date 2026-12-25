import { describe, expect, test } from "bun:test";
import { pullClaim, releaseGoal, settling, travelOf } from "./pulldown";

describe("travel of the summary panel", () => {
  test("Today: its own time per theme, shorter for a shorter way, never below 120 ms", () => {
    expect(settling(travelOf("today"), 0, 1).ms).toBe(370);
    expect(settling(travelOf("today"), 1, 0).ms).toBe(340);
    expect(settling(travelOf("today", true), 0, 1).ms).toBe(360);
    expect(settling(travelOf("today", true), 1, 0).ms).toBe(330);
    expect(settling(travelOf("today"), 0.5, 1).ms).toBe(245);
    expect(settling(travelOf("today"), 1, 1).ms).toBe(120);
  });

  test("Projects and Spheres: the full time for any distance", () => {
    expect(settling(travelOf("projects"), 0, 1).ms).toBe(300);
    expect(settling(travelOf("projects"), 0.4, 0).ms).toBe(320);
    expect(settling(travelOf("spheres"), 0.9, 1).ms).toBe(320);
    expect(settling(travelOf("spheres"), 1, 0).ms).toBe(340);
  });

  test("decelerates from the start to the goal", () => {
    const { at } = settling(travelOf("projects"), 0.2, 1);
    expect(at(0)).toBe(0.2);
    expect(at(1)).toBe(1);
    expect(at(0.5) - at(0)).toBeGreaterThan(at(1) - at(0.5));
  });
});

describe("release", () => {
  const today = travelOf("today");
  const lists = travelOf("spheres");
  test("without a flick the nearer end wins", () => {
    expect(releaseGoal(today, 0.49, 0, 10)).toBe(0);
    expect(releaseGoal(today, 0.5, 0, 10)).toBe(1);
  });
  test("a flick decides the direction", () => {
    expect(releaseGoal(today, 0.1, 0.4, 10)).toBe(1);
    expect(releaseGoal(today, 0.9, -0.4, 10)).toBe(0);
    expect(releaseGoal(today, 0.1, 0.36, 10)).toBe(0);
    expect(releaseGoal(lists, 0.1, 0.36, 10)).toBe(1);
  });
  test("on Today a movement older than 77 ms is not a flick", () => {
    expect(releaseGoal(today, 0.1, 2, 80)).toBe(0);
    expect(releaseGoal(lists, 0.1, 2, 80)).toBe(1);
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
