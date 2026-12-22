import { describe, expect, test } from "bun:test";
import {
  dialArcs,
  dialLegend,
  edgeSpeed,
  pullClaim,
  rubber,
  settleTarget,
  springStep,
} from "./day-summary";

describe("day summary", () => {
  test("rubber resistance, settle target, spring step", () => {
    expect(rubber(50, 100)).toBe(50);
    expect(rubber(150, 100)).toBeLessThan(150);
    expect(rubber(150, 100)).toBeGreaterThan(100);
    expect(rubber(-40, 100)).toBeLessThan(0);
    expect(settleTarget(30, 0, 100)).toBe(0);
    expect(settleTarget(30, 1000, 100)).toBe(100);
    let s = { y: 0, v: 0, done: false };
    for (let i = 0; i < 200 && !s.done; i++) s = springStep(s.y, s.v, 100, 1 / 60);
    expect(s).toEqual({ y: 100, v: 0, done: true });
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

describe("edgeSpeed: edge auto-scroll", () => {
  test("idle in the middle", () => {
    expect(edgeSpeed(300, 100, 700, 60, 900)).toBe(0);
  });
  test("negative near top, positive near bottom, faster closer to the edge", () => {
    expect(edgeSpeed(130, 100, 700, 60, 900)).toBe(-450);
    expect(edgeSpeed(90, 100, 700, 60, 900)).toBe(-900);
    expect(edgeSpeed(670, 100, 700, 60, 900)).toBe(450);
    expect(edgeSpeed(800, 100, 700, 60, 900)).toBe(900);
  });
  test("disabled when container is shorter than two edge zones", () => {
    expect(edgeSpeed(110, 100, 200, 60, 900)).toBe(0);
  });
});

describe("dialArcs (#538)", () => {
  const p = (id: string, minutes: number) => ({ id, label: id, minutes, color: "red" });

  test("empty and zero-minute parts give no arcs", () => {
    expect(dialArcs([])).toEqual([]);
    expect(dialArcs([p("a", 0)])).toEqual([]);
  });

  test("a single sphere fills the ring without a gap", () => {
    const [arc] = dialArcs([p("a", 30)]);
    expect(arc.from).toBe(0);
    expect(arc.to).toBe(360);
  });

  test("arcs are ordered by minutes, proportional, and separated by the gap", () => {
    const arcs = dialArcs([p("small", 25), p("big", 50)], 4);
    expect(arcs.map((a) => a.id)).toEqual(["big", "small"]);
    const spans = arcs.map((a) => a.to - a.from);
    expect(spans[0] / spans[1]).toBeCloseTo(2);
    expect(spans[0] + spans[1] + 8).toBeCloseTo(360);
    expect(arcs[1].from - arcs[0].to).toBeCloseTo(4);
  });
});

describe("dialLegend (#538)", () => {
  const p = (id: string, minutes: number) => ({ id, label: id, minutes, color: "red" });

  test("up to three spheres are all listed, largest first", () => {
    const { rows, rest } = dialLegend([p("a", 10), p("b", 30), p("c", 20)]);
    expect(rows.map((r) => r.id)).toEqual(["b", "c", "a"]);
    expect(rest).toBeNull();
  });

  test("from four up the two largest are listed and the rest fold together", () => {
    const { rows, rest } = dialLegend([p("a", 10), p("b", 30), p("c", 20), p("d", 5), p("e", 0)]);
    expect(rows.map((r) => r.id)).toEqual(["b", "c"]);
    expect(rest).toEqual({ count: 2, minutes: 15, parts: [p("a", 10), p("d", 5)] });
  });
});
