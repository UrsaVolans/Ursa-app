import { describe, expect, test } from "bun:test";
import {
  activeDays,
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

describe("сводка дня", () => {
  test("активные дни: дела и привычки «создать», без срывов и «бросить»", () => {
    const days = activeDays([t("a", "2026-12-10"), t("b", "2026-12-11", "open")], habits, [
      m("h1", "2026-12-12"),
      m("h1", "2026-12-09", 0),
      m("q1", "2026-12-08"),
    ]);
    expect([...days].sort()).toEqual(["2026-12-10", "2026-12-12"]);
  });

  test("серия: сегодня без дел не рвёт; рекорд", () => {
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

  test("неделя с понедельника", () => {
    // 13.12.2026 — воскресенье; неделя 07…13
    const w = weekDone(
      "2026-12-13",
      [t("a", "2026-12-07"), t("b", "2026-12-07"), t("c", "2026-12-14")],
      habits,
      [m("h1", "2026-12-13")],
    );
    expect(w.map((x) => x.count)).toEqual([2, 0, 0, 0, 0, 0, 1]);
    expect(w[0]!.day).toBe("2026-12-07");
  });

  test("резинка, куда доехать, пружина", () => {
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
