import { describe, expect, test } from "bun:test";
import {
  dayHasPlan,
  isInactiveTask,
  calendarPlanDays,
  plannedDays,
  type PlanProject,
  type PlanTask,
} from "./day-plan";

const today = "2026-12-08";
const projects: PlanProject[] = [
  { id: "p-active", deletedAt: null, status: "active" },
  { id: "p-frozen", deletedAt: null, status: "frozen" },
];

function task(extra: Partial<PlanTask> & { date?: string | null }): PlanTask {
  return {
    deletedAt: null,
    status: "open",
    date: "2026-12-10",
    projectId: null,
    ...extra,
  };
}

describe("future day indicator dots (#67)", () => {
  test("repeating task (#84) never lights a dot — neither on series start nor occurrences", () => {
    const tasks = [
      task({ date: "2026-12-10", repeat: { unit: "day", every: 1 } }),
      task({ date: "2026-12-12" }),
    ];
    expect([...plannedDays(tasks, projects, today)]).toEqual(["2026-12-12"]);
  });

  test("open task on future day lights a dot; today, past, done, cancelled, and deleted do not", () => {
    const tasks = [
      task({ date: "2026-12-10" }),
      task({ date: "2026-12-10", status: "open" }), // two tasks collapse to one dot
      task({ date: "2026-12-11", status: "done" }),
      task({ date: "2026-12-12", status: "cancelled" }),
      task({ date: "2026-12-13", deletedAt: "2026-12-01T00:00:00.000Z" }),
      task({ date: today }),
      task({ date: "2026-12-07" }),
      task({ date: null }),
    ];
    expect([...plannedDays(tasks, projects, today)].sort()).toEqual(["2026-12-10"]);
  });

  test("task in inactive project does not light a dot", () => {
    expect(
      isInactiveTask(task({ projectId: "p-frozen" }), new Map(projects.map((p) => [p.id, p]))),
    ).toBe(true);
    expect(
      dayHasPlan(task({ projectId: "p-frozen" }), new Map(projects.map((p) => [p.id, p]))),
    ).toBe(false);
    expect([
      ...plannedDays([task({ date: "2026-12-10", projectId: "p-frozen" })], projects, today),
    ]).toEqual([]);
    expect([
      ...plannedDays([task({ date: "2026-12-10", projectId: "p-active" })], projects, today),
    ]).toEqual(["2026-12-10"]);
  });
});

describe("calendarPlanDays", () => {
  const of = (patch: Record<string, unknown>) => ({
    deletedAt: null,
    status: "open",
    date: "2026-12-10",
    ...patch,
  });
  const days = (tasks: ReturnType<typeof of>[]) =>
    [...calendarPlanDays(tasks, [], "2026-12-12")].sort();

  test("past days and today keep the dot of done tasks", () => {
    expect(days([of({ status: "done" }), of({ status: "done", date: "2026-12-12" })])).toEqual([
      "2026-12-10",
      "2026-12-12",
    ]);
  });

  test("a day to come counts open tasks only", () => {
    expect(days([of({ date: "2026-12-20" }), of({ status: "done", date: "2026-12-21" })])).toEqual([
      "2026-12-20",
    ]);
  });

  test("cancelled, deleted, repeating and undated tasks give no dot", () => {
    expect(
      days([
        of({ status: "cancelled" }),
        of({ deletedAt: new Date() }),
        of({ repeat: { freq: "day" } }),
        of({ date: null }),
      ]),
    ).toEqual([]);
  });
});
