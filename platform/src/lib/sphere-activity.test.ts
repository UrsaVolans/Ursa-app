import { describe, expect, test } from "bun:test";
import type { BalanceData, BalanceTask } from "./balance";
import { activityLoadRange, activityRange, activityText, sphereActivity } from "./sphere-activity";

// Всё выдуманное. 2026-12-10 — четверг; неделя 2026-12-07 (пн) … 2026-12-13 (вс).
const TODAY = "2026-12-10";

const task = (id: string, extra: Partial<BalanceTask> = {}): BalanceTask => ({
  id,
  status: "open",
  date: null,
  doneAt: null,
  deletedAt: null,
  sphereIds: ["сфера"],
  ...extra,
});

const data = (extra: Partial<BalanceData> = {}): BalanceData => ({
  tasks: [],
  timeEntries: [],
  habits: [],
  habitMarks: [],
  spheres: [{ id: "сфера", order: 1 }],
  today: TODAY,
  ...extra,
});

describe("периоды", () => {
  test("неделя — с понедельника, месяц и год — календарные", () => {
    expect(activityRange("week", TODAY)).toEqual({ from: "2026-12-07", to: "2026-12-13" });
    expect(activityRange("month", TODAY)).toEqual({ from: "2026-12-01", to: "2026-12-31" });
    expect(activityRange("month", "2026-02-15")).toEqual({ from: "2026-02-01", to: "2026-02-28" });
    expect(activityRange("year", TODAY)).toEqual({ from: "2026-01-01", to: "2026-12-31" });
  });

  test("загрузка покрывает неделю на стыке лет", () => {
    // 2027-01-01 — пятница: неделя начинается 2026-12-28
    expect(activityLoadRange("2027-01-01")).toEqual({ from: "2026-12-28", to: "2027-12-31" });
    expect(activityLoadRange(TODAY)).toEqual({ from: "2026-01-01", to: "2026-12-31" });
  });
});

describe("активность сферы", () => {
  test("день с делом и день с 15+ минутами активны, день с 10 минутами без дела — нет", () => {
    const d = data({
      tasks: [task("сделано", { status: "done", date: "2026-12-07" }), task("время"), task("мало")],
      timeEntries: [
        { taskId: "время", day: "2026-12-08", minutes: 20, deletedAt: null },
        { taskId: "мало", day: "2026-12-09", minutes: 10, deletedAt: null },
      ],
    });
    const a = sphereActivity("сфера", "week", d);
    expect(a.total).toBe(7);
    expect(a.active).toBe(2);
    expect(a.days.filter((x) => x.active).map((x) => x.day)).toEqual(["2026-12-07", "2026-12-08"]);
    expect(a.days.find((x) => x.day === "2026-12-09")).toMatchObject({
      minutes: 10,
      active: false,
    });
    expect(a.maxMinutes).toBe(20);
    // Пятница и дальше — впереди
    expect(a.days.filter((x) => x.future).map((x) => x.day)).toEqual([
      "2026-12-11",
      "2026-12-12",
      "2026-12-13",
    ]);
  });

  test("месяц и год: дней столько, сколько в периоде", () => {
    expect(sphereActivity("сфера", "month", data()).days).toHaveLength(31);
    expect(sphereActivity("сфера", "year", data())).toMatchObject({
      total: 365,
      active: 0,
      maxMinutes: 0,
    });
  });
});

test("«N из M дней» — в родительном падеже", () => {
  expect(activityText(3, 7)).toBe("3 из 7 дней");
  expect(activityText(12, 31)).toBe("12 из 31 дня");
  expect(activityText(0, 30)).toBe("0 из 30 дней");
  expect(activityText(40, 365)).toBe("40 из 365 дней");
  expect(activityText(1, 11)).toBe("1 из 11 дней");
});
