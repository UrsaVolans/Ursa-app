import { describe, expect, test } from "bun:test";
import type { BalanceData } from "./balance";
import {
  arcPath,
  lastActiveDay,
  periodContaining,
  periodLabel,
  QUIET_RADIUS_RATIO,
  rhythmPhrase,
  sectorPath,
  shiftPeriod,
  sphereListLine,
  sphereListLines,
  STAR_RADIUS,
  starPoints,
  starThreads,
  timeBands,
  wheelAverage,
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

  test("untouched stars rest in the central cluster; threads join neighbors", () => {
    const rows = wheelRows(spheres, "2026-12-07", "2026-12-13", data);
    const quiet = {
      id: "s3",
      title: "Quiet",
      color: "#00f",
      days: 0,
      share: 0,
      minutes: 0,
      count: 0,
    };
    const points = starPoints([...rows, quiet]);
    const q = points.find((p) => p.id === "s3")!;
    expect(q.r / STAR_RADIUS).toBeGreaterThanOrEqual(0.12);
    expect(q.r / STAR_RADIUS).toBeLessThanOrEqual(0.16);
    expect(q.r / STAR_RADIUS).toBeCloseTo(QUIET_RADIUS_RATIO);
    expect(points[0]!.r).toBeGreaterThan(q.r);
    const threads = starThreads(points);
    expect(threads).toHaveLength(3);
    expect(starThreads(points.slice(0, 2))).toHaveLength(1);
    expect(starThreads(points.slice(0, 1))).toHaveLength(0);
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

  test("insight phrasing stays gentle and the hairline uses minutes", () => {
    expect(rhythmPhrase(5, 5, null, "2026-12-16")).toBe("5 of 5 days");
    expect(rhythmPhrase(0, 7, "2026-12-12", "2026-12-16")).toBe("last time 4 days ago");
    expect(rhythmPhrase(0, 7, null, "2026-12-16")).toBe("quiet lately");
    expect(rhythmPhrase(0, 7, "2026-12-16", "2026-12-16")).not.toContain("%");
    const rows = wheelRows(spheres, "2026-12-07", "2026-12-13", data);
    const bands = timeBands(rows);
    expect(bands.map((b) => b.id)).toEqual(["s1"]);
    expect(bands[0]!.weight).toBe(1);
    expect(lastActiveDay("s1", "2026-12-14", data)).toBe("2026-12-09");
    expect(lastActiveDay("s2", "2026-12-07", data)).toBeNull();
  });
});
