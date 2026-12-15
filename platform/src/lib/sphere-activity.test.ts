import { describe, expect, test } from "bun:test";
import type { BalanceData, BalanceTask } from "./balance";
import { activityLoadRange, activityRange, activityText, sphereActivity } from "./sphere-activity";

// Everything here is fictitious. 2026-12-10 is Thursday; week 2026-12-07 (Mon) … 2026-12-13 (Sun).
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

describe("periods", () => {
  test("week starts on Monday; month and year are calendar periods", () => {
    expect(activityRange("week", TODAY)).toEqual({ from: "2026-12-07", to: "2026-12-13" });
    expect(activityRange("month", TODAY)).toEqual({ from: "2026-12-01", to: "2026-12-31" });
    expect(activityRange("month", "2026-02-15")).toEqual({ from: "2026-02-01", to: "2026-02-28" });
    expect(activityRange("year", TODAY)).toEqual({ from: "2026-01-01", to: "2026-12-31" });
  });

  test("fetch range covers weeks spanning year boundaries", () => {
    // 2027-01-01 is Friday: week starts 2026-12-28
    expect(activityLoadRange("2027-01-01")).toEqual({ from: "2026-12-28", to: "2027-12-31" });
    expect(activityLoadRange(TODAY)).toEqual({ from: "2026-01-01", to: "2026-12-31" });
  });
});

describe("sphere activity", () => {
  test("day with completed task or 15+ minutes is active; 10 minutes without completion is not", () => {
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
    // Friday onward is in the future
    expect(a.days.filter((x) => x.future).map((x) => x.day)).toEqual([
      "2026-12-11",
      "2026-12-12",
      "2026-12-13",
    ]);
  });

  test("month and year return exact number of days in period", () => {
    expect(sphereActivity("сфера", "month", data()).days).toHaveLength(31);
    expect(sphereActivity("сфера", "year", data())).toMatchObject({
      total: 365,
      active: 0,
      maxMinutes: 0,
    });
  });
});

test('"N of M days" uses Russian genitive plural', () => {
  expect(activityText(3, 7)).toBe("3 из 7 дней");
  expect(activityText(12, 31)).toBe("12 из 31 дня");
  expect(activityText(0, 30)).toBe("0 из 30 дней");
  expect(activityText(40, 365)).toBe("40 из 365 дней");
  expect(activityText(1, 11)).toBe("1 из 11 дней");
});
