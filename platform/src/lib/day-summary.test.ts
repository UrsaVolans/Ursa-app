import { describe, expect, test } from "bun:test";
import {
  dialArcs,
  dialLegend,
  activeDays,
  edgeSpeed,
  pullClaim,
  rubber,
  settleTarget,
  springStep,
  summaryStreak,
  weekDone,
} from "./day-summary";

const t = (id: string, date: string, status = "done") => ({
  id,
  status,
  date: date as never,
  sphereIds: [],
});
const habits = [
  { id: "h1", dir: "build" },
  { id: "q1", dir: "quit" },
];
const m = (habitId: string, day: string, value = 1, slip = false) => ({
  id: `${habitId}_${day}`,
  habitId,
  day,
  value,
  slip,
});

describe("day summary", () => {
  test("active days: tasks and build habits, excluding slips and quit habits", () => {
    const days = activeDays([t("a", "2026-12-10"), t("b", "2026-12-11", "open")], habits, [
      m("h1", "2026-12-12"),
      m("h1", "2026-12-09", 0),
      m("q1", "2026-12-08"),
    ]);
    expect([...days].sort()).toEqual(["2026-12-10", "2026-12-12"]);
  });

  test("streak: empty today does not break it; tracks best record", () => {
    const set = new Set(["2026-12-01", "2026-12-02", "2026-12-03", "2026-12-11", "2026-12-12"]);
    expect(summaryStreak(set as never, "2026-12-13", "2026-12-13")).toEqual({
      current: 2,
      best: 3,
    });
    expect(summaryStreak(set as never, "2026-12-10", "2026-12-13").current).toBe(0);
    expect(summaryStreak(new Set() as never, "2026-12-13", "2026-12-13")).toEqual({
      current: 0,
      best: 0,
    });
  });

  test("Monday-start week", () => {
    // 2026-12-13 is Sunday; week 07…13
    const w = weekDone(
      "2026-12-13",
      [t("a", "2026-12-07"), t("b", "2026-12-07"), t("c", "2026-12-14")],
      habits,
      [m("h1", "2026-12-13")],
    );
    expect(w.map((x) => x.count)).toEqual([2, 0, 0, 0, 0, 0, 1]);
    expect(w[0]!.day).toBe("2026-12-07");
  });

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
