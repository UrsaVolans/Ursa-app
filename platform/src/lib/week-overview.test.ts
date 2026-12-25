import { describe, expect, test } from "bun:test";
import type { BoardTask } from "./today-board";
import { loadText, weekOverview, weekTitle } from "./week-overview";

const task = (id: string, fields: Partial<BoardTask> = {}): BoardTask => ({
  id,
  title: `Fictitious ${id}`,
  note: "",
  date: "2026-12-23",
  dayPart: "any",
  status: "open",
  order: 1,
  projectId: null,
  deletedAt: null,
  createdAt: "2026-12-01T10:00:00Z",
  sphereIds: [],
  ...fields,
});
const none = new Map();

describe("week overview", () => {
  test("seven days from Monday; tasks of other weeks stay out", () => {
    const week = weekOverview([task("a"), task("b", { date: "2026-12-28" })], none, "2026-12-27");
    expect(week.map((d) => d.day)).toEqual([
      "2026-12-21",
      "2026-12-22",
      "2026-12-23",
      "2026-12-24",
      "2026-12-25",
      "2026-12-26",
      "2026-12-27",
    ]);
    expect(week.map((d) => d.tasks.length)).toEqual([0, 0, 1, 0, 0, 0, 0]);
  });

  test("by part of the day, with a time first, after midnight last", () => {
    const [, , wed] = weekOverview(
      [
        task("any"),
        task("night", { dayPart: "evening", time: "01:00" }),
        task("late", { dayPart: "evening", time: "23:00" }),
        task("evening", { dayPart: "evening" }),
        task("morning", { dayPart: "morning" }),
      ],
      none,
      "2026-12-23",
    );
    expect(wed!.tasks.map((t) => t.id)).toEqual(["morning", "late", "night", "evening", "any"]);
  });

  test("a repeating task counts on each of its days", () => {
    const series = task("s", {
      date: "2026-12-21",
      repeat: { unit: "week", every: 1, weekdays: [0, 3] },
      repeatDone: ["2026-12-21"],
    });
    const week = weekOverview([series], none, "2026-12-21");
    expect(week.map((d) => d.tasks.length)).toEqual([1, 0, 0, 1, 0, 0, 0]);
    expect(week.map((d) => d.done)).toEqual([1, 0, 0, 0, 0, 0, 0]);
  });

  test("the load is measured by the fullest day; an empty week has none", () => {
    const week = weekOverview(
      [task("a"), task("b"), task("c", { date: "2026-12-24" })],
      none,
      "2026-12-23",
    );
    expect(week.map((d) => d.load)).toEqual([0, 0, 1, 0.5, 0, 0, 0]);
    expect(weekOverview([], none, "2026-12-23").every((d) => d.load === 0)).toBe(true);
  });

  test("cancelled and deleted tasks and tasks of paused projects are left out", () => {
    const paused = new Map([
      ["p", { id: "p", title: "Dummy", status: "frozen", deletedAt: null } as never],
    ]);
    const week = weekOverview(
      [
        task("c", { status: "cancelled" }),
        task("d", { deletedAt: "2026-12-20T10:00:00Z" }),
        task("p", { projectId: "p" }),
      ],
      paused,
      "2026-12-23",
    );
    expect(week.every((d) => d.tasks.length === 0)).toBe(true);
  });
});

test("words of the load", () => {
  expect(loadText({ tasks: [], done: 0 })).toBe("Nothing planned");
  expect(loadText({ tasks: [task("a")], done: 0 })).toBe("1 task");
  expect(loadText({ tasks: [task("a"), task("b")], done: 1 })).toBe("1 of 2 done");
});

test("title of a week", () => {
  expect(weekTitle("2026-12-23", "2026-12-26")).toBe("21 – 27 Dec");
  expect(weekTitle("2026-12-30", "2026-12-26")).toBe("28 Dec – 3 Jan");
  expect(weekTitle("2027-02-03", "2026-12-26")).toBe("1 – 7 Feb 2027");
});
