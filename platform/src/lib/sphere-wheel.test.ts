import { describe, expect, test } from "bun:test";
import type { BalanceData } from "./balance";
import {
  arcPath,
  nextRating,
  ratingAverage,
  sectorPath,
  starPoints,
  validRating,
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

describe("колесо сфер", () => {
  test("активные дни, доли и минуты за неделю", () => {
    const rows = wheelRows(spheres, "2026-12-07", "2026-12-13", data);
    expect(rows.map((r) => r.days)).toEqual([2, 1]);
    expect(rows[0]!.minutes).toBe(30);
    expect(rows[0]!.share + rows[1]!.share).toBe(100);
    expect(rows[0]!.share).toBeGreaterThan(rows[1]!.share);
    expect(wheelAverage(rows)).toBe("1,5");
    expect(wheelAverage([])).toBe("0");
  });

  test("геометрия: сектор и дуга — пути SVG, звёзды дальше у большей доли", () => {
    expect(sectorPath(100, 34, 96, 0, Math.PI / 2)).toMatch(/^M.+Z$/);
    expect(arcPath(100, 96, 0, 1)).toMatch(/^M.+A96 96/);
    const rows = wheelRows(spheres, "2026-12-07", "2026-12-13", data);
    const [a, b] = starPoints(rows);
    expect(a!.r).toBeGreaterThan(b!.r);
  });
});

describe("самооценка сфер", () => {
  const s = (id: string, rating?: number | null) => ({ id, title: id, color: "#000", rating });
  test("среднее — только по оценённым, с запятой", () => {
    expect(ratingAverage([s("a", 6), s("b", 7), s("c", null), s("d")])).toBe("6,5");
    expect(ratingAverage([s("a", null)])).toBeNull();
  });
  test("годится только целое 1–10", () => {
    expect(validRating(1)).toBe(true);
    expect(validRating(10)).toBe(true);
    expect(validRating(0)).toBe(false);
    expect(validRating(11)).toBe(false);
    expect(validRating(5.5)).toBe(false);
    expect(validRating("5")).toBe(false);
  });
  test("тап по той же оценке снимает её", () => {
    expect(nextRating(7, 7)).toBeNull();
    expect(nextRating(7, 3)).toBe(3);
    expect(nextRating(null, 3)).toBe(3);
  });
});
