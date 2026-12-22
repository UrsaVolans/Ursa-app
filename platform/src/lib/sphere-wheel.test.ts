import { describe, expect, test } from "bun:test";
import type { BalanceData } from "./balance";
import {
  constellationScaleDays,
  periodContaining,
  periodLabel,
  QUIET_RADIUS_RATIO,
  shiftPeriod,
  sphereListLine,
  sphereListLines,
  STAR_RADIUS,
  starPoints,
  starOutline,
  starVeil,
  activeDaysLabel,
  activityBands,
  brightestRow,
  wheelRows,
} from "./sphere-wheel";

const spheres = [
  { id: "s1", title: "Здоровье", color: "#0f0" },
  { id: "s2", title: "Дом", color: "#f00" },
];
const data: BalanceData = {
  tasks: [
    { id: "a", status: "done", date: "2026-12-08", sphereIds: ["s1"] },
    { id: "b", status: "done", date: "2026-12-09", sphereIds: ["s1"] },
    { id: "c", status: "done", date: "2026-12-09", sphereIds: ["s2"] },
    { id: "d", status: "open", date: "2026-12-10", sphereIds: ["s2"] },
  ],
  timeEntries: [{ taskId: "a", day: "2026-12-08", minutes: 30, deletedAt: null }],
  habits: [],
  habitMarks: [],
  spheres: [{ id: "s1" }, { id: "s2" }],
  today: "2026-12-13",
};

describe("sphere wheel", () => {
  test("active days of the week, in calendar order", () => {
    const rows = wheelRows(spheres, "2026-12-07", "2026-12-13", data);
    expect(rows.map((r) => r.active)).toEqual([["2026-12-08", "2026-12-09"], ["2026-12-09"]]);
  });

  test("distance means active days: none rests near the centre, every day reaches the ring", () => {
    const row = (id: string, days: number) => ({
      id,
      title: id,
      color: "#00f",
      active: Array.from({ length: days }, (_, i) => `2026-12-${String(7 + i).padStart(2, "0")}`),
    });
    const [none, some, all] = starPoints([row("a", 0), row("b", 3), row("c", 7)], 7);
    expect(none!.r / STAR_RADIUS).toBeCloseTo(QUIET_RADIUS_RATIO);
    expect(some!.r).toBeGreaterThan(none!.r);
    expect(all!.r).toBeCloseTo(STAR_RADIUS);
  });

  test("in-progress week scales by elapsed days so far while completed weeks scale by 7", () => {
    const rows = [
      { id: "a", title: "A", color: "#0f0", active: ["2026-12-21", "2026-12-22"] },
      { id: "b", title: "B", color: "#f00", active: [] },
    ];
    // Tuesday of 21–27 Dec: 2 days elapsed → 2 active days reaches the outer ring
    expect(constellationScaleDays("2026-12-21", "2026-12-27", rows, "2026-12-22")).toBe(2);
    // Completed past week: full 7 days
    expect(constellationScaleDays("2026-12-14", "2026-12-20", rows, "2026-12-22")).toBe(7);
  });

  test("the brightest sphere has the most active days; the first one wins a tie", () => {
    const rows = wheelRows(spheres, "2026-12-07", "2026-12-13", data);
    expect(brightestRow(rows)?.id).toBe("s1");
    expect(brightestRow(wheelRows(spheres, "2026-11-02", "2026-11-08", data))?.id).toBe("s1");
    expect(brightestRow([])).toBeUndefined();
  });

  test("week and month ranges, and a compact label", () => {
    expect(periodContaining("week", "2026-12-16")).toEqual({
      from: "2026-12-14",
      to: "2026-12-20",
    });
    expect(shiftPeriod("week", "2026-12-14", -1)).toEqual({
      from: "2026-12-07",
      to: "2026-12-13",
    });
    expect(periodContaining("month", "2026-12-16")).toEqual({
      from: "2026-12-01",
      to: "2026-12-31",
    });
    expect(shiftPeriod("month", "2026-12-01", 1)).toEqual({
      from: "2027-01-01",
      to: "2027-01-31",
    });
    expect(shiftPeriod("month", "2026-03-01", -1)).toEqual({
      from: "2026-02-01",
      to: "2026-02-28",
    });
    expect(periodLabel("2026-12-14", "2026-12-20")).toBe("14–20 Dec");
    expect(periodLabel("2026-12-28", "2027-01-03")).toBe("28 Dec 2026 – 3 Jan 2027");
  });

  test("list lines name time, tasks, and habits without a percentage", () => {
    expect(sphereListLine(30, 2, 0)).toBe("30m · 2 tasks · 0 habits");
    expect(sphereListLine(0, 1, 1)).toBe("0m · 1 task · 1 habit");
    expect(sphereListLine(90, 0, 0)).not.toContain("%");
    const lines = sphereListLines(["s1", "s2"], "2026-12-07", "2026-12-13", {
      ...data,
      habits: [
        {
          id: "h1",
          title: "Walk",
          kind: "yesno",
          dir: "build",
          goal: 1,
          color: "#0f0",
          sphereIds: ["s1"],
          inBalance: true,
          startDate: "2026-12-01",
        },
      ],
      habitMarks: [{ id: "h1_2026-12-10", habitId: "h1", day: "2026-12-10", value: 1 }],
    });
    expect(lines.get("s1")).toBe("30m · 2 tasks · 1 habit");
    expect(lines.get("s2")).toBe("0m · 1 task · 0 habits");
  });

  test("captions stay gentle and the hairline follows active days", () => {
    expect([0, 1, 5].map(activeDaysLabel)).toEqual([
      "No days logged",
      "1 active day",
      "5 active days",
    ]);
    const bands = activityBands(wheelRows(spheres, "2026-12-07", "2026-12-13", data));
    expect(bands.map((b) => [b.id, b.weight])).toEqual([
      ["s1", 2],
      ["s2", 1],
    ]);
    expect(activityBands(wheelRows(spheres, "2026-11-02", "2026-11-08", data))).toEqual([]);
  });
});

describe("constellation outlines", () => {
  const star = (id: string, x: number, y: number) => ({ id, a: 0, r: 0, x, y });
  const square = [star("a", 0, 0), star("b", 100, 0), star("c", 50, 80)];
  test("two stars give one straight open segment in both themes", () => {
    const pair = square.slice(0, 2);
    expect(starOutline(pair)).toBe("M0.00 0.00L100.00 0.00");
    expect(starVeil(pair)).toBe(starOutline(pair));
    expect(starOutline(square.slice(0, 1))).toBe("");
  });
  test("three stars close the shape: straight sides or one cubic segment per star", () => {
    expect(starOutline(square)).toBe("M0.00 0.00L100.00 0.00L50.00 80.00Z");
    expect(starVeil(square).match(/C/g)).toHaveLength(3);
    expect(starVeil(square).endsWith("0.00 0.00Z")).toBe(true);
  });
  test("handles stay short next to a close neighbour, so the quiet centre never loops", () => {
    const pts = [star("a", 0, 0), star("b", 2, 0), star("c", 200, 100), star("d", -150, 120)];
    const n = starVeil(pts)
      .match(/-?\d+\.\d+/g)!
      .map(Number);
    // First segment a → b is 2 long: both handles stay within 40% of it
    expect(Math.hypot(n[2]! - n[0]!, n[3]! - n[1]!)).toBeLessThanOrEqual(0.81);
    expect(Math.hypot(n[6]! - n[4]!, n[7]! - n[5]!)).toBeLessThanOrEqual(0.81);
  });
});
