import { describe, expect, test } from "bun:test";
import {
  ATTENTION_QUIET_DAYS,
  goalsShare,
  projectsDash,
  type DashInput,
  type DashProject,
} from "./projects-dash";

const TODAY = "2026-12-16";

function at(day: string) {
  return `${day}T12:00:00Z`;
}

function base(over: Partial<DashInput> = {}): DashInput {
  return {
    projects: [],
    tasks: [],
    milestones: [],
    entries: [],
    notes: [],
    minutesByTask: new Map(),
    today: TODAY,
    currentYear: 2026,
    selectedYear: 2026,
    window: 7,
    ...over,
  };
}

function project(over: Partial<DashProject> & Pick<DashProject, "id" | "title">): DashProject {
  return { status: "active", createdAt: at(TODAY), ...over };
}

describe("projects dashboard", () => {
  test("splits project time from routine time inside the window", () => {
    const dash = projectsDash(
      base({
        tasks: [
          { id: "goal", projectId: "p", status: "open" },
          { id: "routine", projectId: null, status: "done" },
          { id: "gone", projectId: "p", status: "open", deletedAt: at(TODAY) },
        ],
        entries: [
          { taskId: "goal", day: "2026-12-10", minutes: 40 },
          { taskId: "goal", day: "2026-12-09", minutes: 15 },
          { taskId: "routine", day: "2026-12-16", minutes: 20 },
          { taskId: "routine", day: "2026-12-16", minutes: 5, deletedAt: at(TODAY) },
          { taskId: "gone", day: "2026-12-16", minutes: 100 },
          { taskId: "missing", day: "2026-12-16", minutes: 8 },
        ],
      }),
    );
    expect(dash.goalsMinutes).toBe(40);
    expect(dash.routineMinutes).toBe(20);

    const month = projectsDash(
      base({
        window: 30,
        tasks: [
          { id: "goal", projectId: "p", status: "open" },
          { id: "routine", projectId: null, status: "open" },
        ],
        entries: [
          { taskId: "goal", day: "2026-12-10", minutes: 40 },
          { taskId: "goal", day: "2026-12-09", minutes: 15 },
          { taskId: "routine", day: "2026-11-17", minutes: 7 },
          { taskId: "routine", day: "2026-11-16", minutes: 9 },
        ],
      }),
    );
    expect(month.goalsMinutes).toBe(55);
    expect(month.routineMinutes).toBe(7);
  });

  test("picks the closest upcoming deadline and its stage motion", () => {
    const dash = projectsDash(
      base({
        projects: [
          project({ id: "late", title: "Later", deadline: "2026-12-28" }),
          project({ id: "soon", title: "Soon", deadline: "2026-12-18" }),
          project({ id: "past", title: "Past", deadline: "2026-12-01" }),
          project({ id: "frozen", title: "Paused", deadline: "2026-12-17", status: "frozen" }),
        ],
        milestones: [
          { id: "a", projectId: "soon", order: 2, achieved: null },
          { id: "b", projectId: "soon", order: 1, achieved: "2026-12-10" },
          { id: "c", projectId: "soon", order: 3, achieved: "2026-12-20" },
        ],
      }),
    );
    expect(dash.nearest).toEqual({
      projectId: "soon",
      title: "Soon",
      deadline: "2026-12-18",
      daysUntil: 2,
      achieved: 1,
      total: 3,
    });
  });

  test("awaits a look when the next step is missing or the project has been quiet", () => {
    const dash = projectsDash(
      base({
        projects: [
          project({ id: "ok", title: "Tended", nextTaskId: "n", createdAt: at("2026-11-01") }),
          project({ id: "none", title: "No step", createdAt: at(TODAY) }),
          project({
            id: "done-next",
            title: "Finished step",
            nextTaskId: "old",
            createdAt: at(TODAY),
          }),
          project({ id: "quiet", title: "Still", nextTaskId: "q", createdAt: at("2026-12-01") }),
          project({
            id: "edge",
            title: "Just inside",
            nextTaskId: "e",
            createdAt: at("2026-12-02"),
          }),
          project({ id: "paused", title: "Frozen", status: "frozen", createdAt: at("2026-01-01") }),
        ],
        tasks: [
          { id: "n", projectId: "ok", status: "open" },
          { id: "old", projectId: "done-next", status: "done", doneAt: at(TODAY) },
          { id: "q", projectId: "quiet", status: "open" },
          { id: "e", projectId: "edge", status: "open" },
        ],
        notes: [{ projectId: "ok", date: "2026-12-15" }],
      }),
    );
    expect(dash.awaiting.map((p) => p.id)).toEqual(["done-next", "none", "quiet"]);
    const quiet = dash.awaiting.find((p) => p.id === "quiet");
    expect(quiet).toMatchObject({ missingNext: false, quietFor: 15 });
    expect(dash.awaiting.find((p) => p.id === "none")?.missingNext).toBe(true);
    expect(ATTENTION_QUIET_DAYS).toBe(14);
  });

  test("a recent note, stage, or logged minute keeps a project from counting as quiet", () => {
    const dash = projectsDash(
      base({
        projects: [
          project({ id: "noted", title: "Noted", nextTaskId: "n", createdAt: at("2026-11-01") }),
        ],
        tasks: [{ id: "n", projectId: "noted", status: "open" }],
        notes: [{ projectId: "noted", date: "2026-12-04" }],
        entries: [{ taskId: "n", day: "2026-12-10", minutes: 12 }],
        milestones: [{ id: "m", projectId: "noted", achieved: "2026-12-12" }],
      }),
    );
    expect(dash.awaiting).toEqual([]);
  });

  test("year summary counts statuses and hours, and past years become a review", () => {
    const minutesByTask = new Map([
      ["a", 90],
      ["b", 30],
      ["other", 500],
    ]);
    const now = projectsDash(
      base({
        projects: [
          project({ id: "p", title: "Garden", year: 2026, status: "active" }),
          project({ id: "f", title: "Course", year: 2026, status: "frozen" }),
          project({ id: "d", title: "Done one", year: 2026, status: "done" }),
        ],
        tasks: [
          { id: "a", projectId: "p", status: "done" },
          { id: "b", projectId: "d", status: "done" },
          { id: "other", projectId: "old", status: "done" },
          { id: "drop", projectId: "p", status: "open", deletedAt: at(TODAY) },
        ],
        minutesByTask,
      }),
    );
    expect(now.year).toMatchObject({
      year: 2026,
      review: false,
      minutes: 120,
      completed: 1,
      monthsFilled: 12,
      counts: { active: 1, frozen: 1, done: 1, closed: 0, cancelled: 0 },
    });

    const past = projectsDash(
      base({
        selectedYear: 2025,
        projects: [
          project({ id: "old", title: "Last year", year: 2025, status: "done" }),
          project({ id: "shut", title: "Closed", year: 2025, status: "closed" }),
        ],
        tasks: [{ id: "other", projectId: "old", status: "done" }],
        minutesByTask,
      }),
    );
    expect(past.year).toMatchObject({
      review: true,
      minutes: 500,
      completed: 1,
      monthsFilled: 12,
      counts: { active: 0, frozen: 0, done: 1, closed: 1, cancelled: 0 },
    });
  });

  test("motion lines follow milestone order and mark a missing next step", () => {
    const dash = projectsDash(
      base({
        projects: [
          project({ id: "b", title: "Beta", deadline: "2026-12-30", nextTaskId: "t" }),
          project({ id: "a", title: "Alpha", deadline: "2026-12-20" }),
          project({ id: "z", title: "Undated", status: "frozen" }),
        ],
        tasks: [{ id: "t", projectId: "b", status: "open" }],
        milestones: [
          { id: "2", projectId: "a", order: 2, achieved: null },
          { id: "1", projectId: "a", order: 1, achieved: "2026-12-01" },
        ],
      }),
    );
    expect(dash.motion.map((p) => p.id)).toEqual(["a", "b"]);
    expect(dash.motion[0]).toMatchObject({
      stages: [true, false],
      missingNext: true,
    });
    expect(dash.motion[1]?.missingNext).toBe(false);
  });
});

describe("goalsShare (#540)", () => {
  test("no tracked time gives no share", () => {
    expect(goalsShare(0, 0)).toBeNull();
  });
  test("whole percent of time toward goals", () => {
    expect(goalsShare(400, 255)).toBe(61);
    expect(goalsShare(30, 0)).toBe(100);
    expect(goalsShare(0, 15)).toBe(0);
  });
});
