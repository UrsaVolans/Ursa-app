import { describe, expect, test } from "bun:test";
import { autoshiftToast, planAutoshift, type AutoshiftTask } from "./autoshift";
import { dayOf } from "./dates";
import type { BoardProject } from "./today-board";

const projects = new Map<string, BoardProject>([
  ["p-active", { id: "p-active", title: "Активный", status: "active", deletedAt: null }],
  ["p-frozen", { id: "p-frozen", title: "Заморозка", status: "frozen", deletedAt: null }],
]);

function task(partial: Partial<AutoshiftTask> & { id: string; date: string }): AutoshiftTask {
  return {
    title: partial.title ?? partial.id,
    note: "",
    dayPart: "morning",
    status: "open",
    order: 1,
    orderS: null,
    orderP: null,
    orderN: null,
    projectId: null,
    deletedAt: null,
    firstPlannedDate: partial.date,
    carriedCount: 0,
    nowDay: null,
    doneAt: null,
    rating: null,
    ...partial,
  };
}

describe("autoshift on stubbed dates (day starts at 04:00)", () => {
  test("repeating task (#84) does not shift: a missed occurrence stays on its own day", () => {
    const patches = planAutoshift(
      [
        task({ id: "pills", date: "2026-12-01", repeat: { unit: "day", every: 1 } }),
        task({ id: "plain", date: "2026-12-01", firstPlannedDate: "2026-12-01" }),
      ],
      projects,
      "2026-12-03",
    );
    expect(patches.map((p) => p.id)).toEqual(["plain"]);
  });

  test("before 04:00 Finland time, today is still yesterday — yesterday tasks are not treated as overdue", () => {
    // 2026-12-08 03:30 EET = 01:30Z → Ursa day is still 2026-12-07
    const today = dayOf("2026-12-08T01:30:00Z");
    expect(today).toBe("2026-12-07");
    const patches = planAutoshift(
      [task({ id: "a", date: "2026-12-07", firstPlannedDate: "2026-12-07" })],
      projects,
      today,
    );
    expect(patches).toEqual([]);
  });

  test("after 04:00, yesterday's open task shifts to today with carriedCount +1", () => {
    // 2026-12-08 04:00 EET = 02:00Z
    const today = dayOf("2026-12-08T02:00:00Z");
    expect(today).toBe("2026-12-08");
    const patches = planAutoshift(
      [
        task({
          id: "old",
          date: "2026-12-07",
          firstPlannedDate: "2026-12-07",
          carriedCount: 2,
          dayPart: "evening",
        }),
        task({ id: "done", date: "2026-12-07", status: "done" }),
        task({ id: "future", date: "2026-12-09" }),
        task({ id: "today", date: "2026-12-08" }),
      ],
      projects,
      today,
    );
    expect(patches).toEqual([
      {
        id: "old",
        date: "2026-12-08",
        firstPlannedDate: "2026-12-07",
        carriedCount: 3,
        nowDay: null,
        dayPart: "evening",
        time: null,
        toSomeday: false,
      },
    ]);
  });

  test("a carried task keeps its part of the day and loses its time (#665)", () => {
    const missed = { ...task({ id: "visit", date: "2026-12-07", dayPart: "day" }), time: "14:30" };
    expect(planAutoshift([missed], projects, "2026-12-08")).toMatchObject([
      { id: "visit", date: "2026-12-08", dayPart: "day", time: null },
    ]);
  });

  test("7+ days since firstPlannedDate moves task to someday (clears date)", () => {
    const today = "2026-12-15";
    const patches = planAutoshift(
      [
        task({
          id: "week",
          date: "2026-12-14",
          firstPlannedDate: "2026-12-08",
          carriedCount: 6,
        }),
        task({
          id: "six",
          date: "2026-12-14",
          firstPlannedDate: "2026-12-09",
          carriedCount: 5,
        }),
      ],
      projects,
      today,
    );
    expect(patches.find((p) => p.id === "week")).toMatchObject({
      date: null,
      toSomeday: true,
      firstPlannedDate: "2026-12-08",
      carriedCount: 7,
    });
    expect(patches.find((p) => p.id === "six")).toMatchObject({
      date: "2026-12-15",
      toSomeday: false,
      firstPlannedDate: "2026-12-09",
    });
  });

  test("without firstPlannedDate, elapsed days count from current task date", () => {
    const patches = planAutoshift(
      [task({ id: "x", date: "2026-12-01", firstPlannedDate: null })],
      projects,
      "2026-12-08",
    );
    expect(patches[0]).toMatchObject({
      date: null,
      toSomeday: true,
      firstPlannedDate: "2026-12-01",
    });
  });

  test("task in Now shifts to any with cleared nowDay", () => {
    const patches = planAutoshift(
      [
        task({
          id: "now",
          date: "2026-12-07",
          firstPlannedDate: "2026-12-07",
          nowDay: "2026-12-07",
          dayPart: "morning",
        }),
      ],
      projects,
      "2026-12-08",
    );
    expect(patches[0]).toMatchObject({
      date: "2026-12-08",
      nowDay: null,
      dayPart: "any",
      time: null,
      toSomeday: false,
    });
  });

  test("tasks in inactive projects do not shift", () => {
    const patches = planAutoshift(
      [
        task({
          id: "frozen",
          date: "2026-12-01",
          projectId: "p-frozen",
          firstPlannedDate: "2026-12-01",
        }),
      ],
      projects,
      "2026-12-08",
    );
    expect(patches).toEqual([]);
  });

  test("toast text matches prototype", () => {
    expect(autoshiftToast([])).toBeNull();
    expect(
      autoshiftToast([
        {
          id: "a",
          date: "2026-12-08",
          firstPlannedDate: "2026-12-07",
          carriedCount: 1,
          nowDay: null,
          dayPart: "any",
          time: null,
          toSomeday: false,
        },
        {
          id: "b",
          date: null,
          firstPlannedDate: "2026-12-01",
          carriedCount: 7,
          nowDay: null,
          dayPart: "any",
          time: null,
          toSomeday: true,
        },
      ]),
    ).toBe("Moved to today: 1 · week of deferrals → Someday: 1");
  });
});
