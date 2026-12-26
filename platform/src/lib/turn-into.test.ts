import { describe, expect, test } from "bun:test";
import type { Draft, Row } from "~/data/collections";
import type { HabitRecord } from "./habits";
import {
  habitLeaving,
  habitLosesText,
  ideaLeaving,
  kindInText,
  ruleWeekdays,
  seedText,
  taskLeaving,
  textSeed,
} from "./turn-into";

const TODAY = "2026-12-09"; // Wednesday
const at = new Date("2026-12-09T10:00:00Z");
const base = { id: "t1", title: "Fictitious" } as Draft<"tasks">;
const task = (over: Partial<Row<"tasks">>) =>
  ({ id: "t1", status: "open", date: TODAY, repeat: null, ...over }) as Row<"tasks">;
const leaving = (over: Partial<Row<"tasks">>, spentDays: string[] = []) =>
  taskLeaving(base, task(over), { today: TODAY, spentDays, at });

test("an idea stays and names what it became (#625)", () => {
  expect(ideaLeaving("tasks", "t1")).toEqual({ grownKind: "task", grownId: "t1" });
  expect(ideaLeaving("dayLogs", "n1")).toEqual({ grownKind: "note", grownId: "n1" });
  expect([kindInText("task"), kindInText("idea")]).toEqual(["a task", "an idea"]);
});

describe("what is carried over", () => {
  test("title and note become the lines of a note and come back", () => {
    const seed = { title: "Water seedlings", note: "Only\nthe small ones" };
    expect(seedText(seed)).toBe("Water seedlings\nOnly\nthe small ones");
    expect(textSeed(seedText(seed))).toEqual(seed);
    expect(seedText({ title: "Alone", note: " " })).toBe("Alone");
  });

  test("a habit keeps a short name only", () => {
    expect(habitLosesText({ title: "Walk", note: "" })).toBe(false);
    expect(habitLosesText({ title: "Walk", note: "in the park" })).toBe(true);
    expect(habitLosesText({ title: "x".repeat(81), note: "" })).toBe(true);
  });

  test("weekly rules become days, others do not", () => {
    expect(ruleWeekdays({ unit: "week", every: 1, weekdays: [5, 1] }, 0)).toEqual([1, 5]);
    expect(ruleWeekdays({ unit: "week", every: 1 }, 5)).toEqual([5]);
    expect(ruleWeekdays({ unit: "week", every: 2, weekdays: [1] }, 0)).toBeNull();
    expect(ruleWeekdays({ unit: "day", every: 1 }, 0)).toBeNull();
    expect(ruleWeekdays(null, 0)).toBeNull();
  });
});

describe("what stays of a task", () => {
  test("an empty one goes, a completed one stays, one with time is cancelled", () => {
    expect(leaving({})).toBe("remove");
    expect(leaving({ status: "done" }, [TODAY])).toBe("keep");
    expect(leaving({}, ["2026-12-01"])).toEqual({ status: "cancelled" });
  });

  const daily = { repeat: { unit: "day" as const, every: 1 }, date: "2026-12-01" };

  test("a series ends before today", () => {
    expect(leaving({ ...daily, repeatDone: ["2026-12-02"] })).toMatchObject({
      status: "done",
      repeat: { until: "2026-12-08" },
      repeatDone: ["2026-12-02"],
    });
  });

  test("a series marked or timed today keeps today", () => {
    const until = { repeat: { until: TODAY } };
    expect(leaving({ ...daily, repeatDone: [TODAY] })).toMatchObject(until);
    expect(leaving(daily, [TODAY])).toMatchObject(until);
  });

  test("a series that has not begun goes", () => {
    expect(leaving({ ...daily, date: TODAY })).toBe("remove");
  });
});

test("a habit goes to the archive; a marked today stays its day", () => {
  const habit = { archived: false, startDate: "2026-11-01", updatedAt: at } as HabitRecord;
  expect(habitLeaving(habit, { today: TODAY, markedToday: false })).toEqual({
    archived: true,
    endDate: "2026-12-08",
  });
  expect(habitLeaving(habit, { today: TODAY, markedToday: true }).endDate).toBe(TODAY);
  const old = { ...habit, archived: true, endDate: "2026-11-20" } as HabitRecord;
  expect(habitLeaving(old, { today: TODAY, markedToday: false }).endDate).toBe("2026-11-20");
});
