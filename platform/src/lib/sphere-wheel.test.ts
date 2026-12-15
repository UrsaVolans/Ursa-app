import { describe, expect, test } from "bun:test";
import type { BalanceData } from "./balance";
import { arcPath, sectorPath, starPoints, wheelAverage, wheelRows } from "./sphere-wheel";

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
  test("active days, shares, and minutes for the week", () => {
    const rows = wheelRows(spheres, "2026-12-07", "2026-12-13", data);
    expect(rows.map((r) => r.days)).toEqual([2, 1]);
    expect(rows[0]!.minutes).toBe(30);
    expect(rows[0]!.share + rows[1]!.share).toBe(100);
    expect(rows[0]!.share).toBeGreaterThan(rows[1]!.share);
    expect(wheelAverage(rows)).toBe("1,5");
    expect(wheelAverage([])).toBe("0");
  });

  test("geometry: sector and arc are valid SVG paths; stars with larger share sit farther out", () => {
    expect(sectorPath(100, 34, 96, 0, Math.PI / 2)).toMatch(/^M.+Z$/);
    expect(arcPath(100, 96, 0, 1)).toMatch(/^M.+A96 96/);
    const rows = wheelRows(spheres, "2026-12-07", "2026-12-13", data);
    const [a, b] = starPoints(rows);
    expect(a!.r).toBeGreaterThan(b!.r);
  });
});
