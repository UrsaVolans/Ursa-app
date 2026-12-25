import { describe, expect, test } from "bun:test";
import type { BalanceData, BalanceTask } from "./balance";
import {
  activityLabel,
  activityRange,
  firstActiveDay,
  habitCheckIns,
  passedText,
  shiftActivity,
  sphereActivity,
} from "./sphere-activity";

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

const week = activityRange("week", TODAY);
const done = (id: string, date: string) => task(id, { status: "done", date });

describe("periods", () => {
  test("week starts on Monday; month and year are calendar periods; February of a leap year", () => {
    expect(week).toEqual({ from: "2026-12-07", to: "2026-12-13" });
    expect(activityRange("month", TODAY)).toEqual({ from: "2026-12-01", to: "2026-12-31" });
    expect(activityRange("month", "2028-02-15")).toEqual({ from: "2028-02-01", to: "2028-02-29" });
    expect(activityRange("year", TODAY)).toEqual({ from: "2026-01-01", to: "2026-12-31" });
    expect(shiftActivity("month", "2028-03-31", -1)).toEqual({
      from: "2028-02-01",
      to: "2028-02-29",
    });
    expect(shiftActivity("week", "2027-01-05", -1)).toEqual({
      from: "2026-12-28",
      to: "2027-01-03",
    });
    expect(shiftActivity("year", TODAY, 1).from).toBe("2027-01-01");
  });

  test("labels across months and years", () => {
    const label = (p: "week" | "month" | "year", day: string) =>
      activityLabel(p, activityRange(p, day), TODAY);
    expect(label("week", TODAY)).toBe("7–13 December");
    expect(label("week", "2026-11-30")).toBe("30 November – 6 December");
    expect(label("week", "2025-12-10")).toBe("8–14 December 2025");
    expect(label("week", "2027-01-01")).toBe("28 December 2026 – 3 January 2027");
    expect(label("month", TODAY)).toBe("December 2026");
    expect(label("year", TODAY)).toBe("2026");
  });
});

describe("sphere activity", () => {
  test("a completed task or 15 minutes make a day active; 10 minutes do not", () => {
    const d = data({
      tasks: [done("сделано", "2026-12-07"), task("время"), task("мало")],
      timeEntries: [
        { taskId: "время", day: "2026-12-08", minutes: 20, deletedAt: null },
        { taskId: "мало", day: "2026-12-09", minutes: 10, deletedAt: null },
      ],
    });
    const a = sphereActivity("сфера", week, d);
    expect(a.days).toHaveLength(7);
    expect(a.active).toBe(2);
    expect(a.days.filter((x) => x.active).map((x) => x.day)).toEqual(["2026-12-07", "2026-12-08"]);
  });

  test("today joins both numbers only when it is active; days ahead never", () => {
    const quiet = sphereActivity("сфера", week, data({ tasks: [done("a", "2026-12-07")] }));
    expect([quiet.active, quiet.passed]).toEqual([1, 3]);
    const busy = sphereActivity("сфера", week, data({ tasks: [done("a", TODAY)] }));
    expect([busy.active, busy.passed]).toEqual([1, 4]);
    expect(busy.days.filter((d) => d.future)).toHaveLength(3);
    expect(passedText(1)).toBe("of 1 day");
    expect(passedText(6)).toBe("of 6 days");
  });

  test("the first active day comes from tasks, habits or logged minutes", () => {
    expect(firstActiveDay("сфера", data(), null)).toBeNull();
    const d = data({ tasks: [done("a", "2026-11-03")] });
    expect(firstActiveDay("сфера", d, null)).toBe("2026-11-03");
    expect(firstActiveDay("сфера", d, "2026-10-01")).toBe("2026-10-01");
    expect(firstActiveDay("другая", d, null)).toBeNull();
  });

  test("habits kept in the period; an archived one stays only where it was kept", () => {
    const habit = (id: string, extra = {}) => ({
      id,
      title: id,
      sphereIds: ["сфера"],
      startDate: "2026-12-01",
      kind: "yesno" as const,
      dir: "build" as const,
      goal: 1,
      color: "#F08A3C",
      ...extra,
    });
    const marks = [
      {
        id: "kept_2026-12-07",
        habitId: "kept",
        day: "2026-12-07",
        value: 1,
        slip: false,
        deletedAt: null,
      },
    ];
    const rows = habitCheckIns(
      "сфера",
      week,
      [habit("kept"), habit("gone", { archived: true }), habit("else", { sphereIds: [] })],
      marks,
      TODAY,
    );
    expect(rows.map((r) => [r.habit.id, r.days])).toEqual([["kept", 1]]);
  });
});
