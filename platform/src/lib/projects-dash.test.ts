import { describe, expect, test } from "bun:test";
import {
  ATTENTION_QUIET_DAYS,
  awaitingReasons,
  goalsShare,
  projectsDash,
  type DashInput,
  type DashProject,
  yearLine,
  yearReview,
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

  test("year summary counts statuses and hours of the selected year", () => {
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
      minutes: 120,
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
      minutes: 500,
      counts: { active: 0, frozen: 0, done: 1, closed: 1, cancelled: 0 },
    });
  });
});

describe("summary captions (#565)", () => {
  test("reasons count both causes and leave out an absent one", () => {
    const row = { id: "a", title: "A" };
    expect(awaitingReasons([{ ...row, missingNext: true, quietFor: 2 }])).toBe("1 no next step");
    expect(
      awaitingReasons([
        { ...row, missingNext: true, quietFor: 20 },
        { ...row, missingNext: false, quietFor: null },
      ]),
    ).toBe("1 no next step · 2 quiet >14 d");
  });
  test("year line names only what is present, with a bead per project", () => {
    const counts = { active: 2, frozen: 0, done: 1, closed: 3, cancelled: 1 };
    const year = { year: 2026, minutes: 8520, counts, continued: 0 };
    expect(yearLine(year, 2026)).toEqual({
      text: "142 h · 2 active · 1 done",
      beads: ["active", "active", "done"],
    });
    expect(yearLine({ ...year, minutes: 100 }, 2026).text).toBe("1 h 40 min · 2 active · 1 done");
    expect(yearLine(year, 2027).text).toBe("142 h · 1 completed · 2 active");
    const none = { active: 0, frozen: 0, done: 0, closed: 0, cancelled: 0 };
    expect(yearLine({ ...year, counts: none }, 2026)).toEqual({
      text: "no projects yet",
      beads: [],
    });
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

describe("rollover, latest milestone fallback, and year labels (#613)", () => {
  test("counts multi-year rollover projects in every assigned year", () => {
    const minutesByTask = new Map([["t1", 90]]);
    const res = projectsDash(
      base({
        selectedYear: 2027,
        projects: [project({ id: "p1", title: "Carry", year: 2026, years: [2026, 2027] })],
        tasks: [{ id: "t1", projectId: "p1", status: "open" }],
        minutesByTask,
      }),
    );
    expect(res.year.counts.active).toBe(1);
    expect(res.year.minutes).toBe(90);
  });

  test("falls back to latest achieved milestone when no deadline is ahead", () => {
    const res = projectsDash(
      base({
        projects: [project({ id: "p1", title: "Alpha" }), project({ id: "p2", title: "Beta" })],
        milestones: [
          { id: "m1", projectId: "p1", title: "First draft", achieved: "2026-11-20" },
          { id: "m2", projectId: "p2", title: "Ship v1", achieved: "2026-11-25" },
          { id: "m3", projectId: "p1", title: "Future", achieved: "2026-12-25" },
        ],
      }),
    );
    expect(res.nearest).toBeNull();
    expect(res.latestMilestone).toEqual({
      projectId: "p2",
      projectTitle: "Beta",
      milestoneTitle: "Ship v1",
      achieved: "2026-11-25",
    });
  });

  test("a past year is reviewed, a year ahead is planned, this year needs no words", () => {
    const counts = { active: 2, frozen: 0, done: 3, closed: 0, cancelled: 0 };
    const year = { year: 2026, minutes: 7080, counts, continued: 0 };
    expect(yearReview(year, 2026)).toBeNull();
    expect(yearReview(year, 2027)).toEqual({
      title: "Year summary · 2026",
      lead: "3 projects completed · 118 h total",
      sub: "Completed shelf is expanded below for review.",
    });
    expect(yearReview(year, 2025)).toEqual({
      title: "Planned horizon · 2026",
      lead: "2 ideas sketched for 2026 · nothing active yet",
      sub: "Open any planned project below to set its first step.",
    });
    expect(yearLine(year, 2025)).toEqual({
      text: "2 planned · 0 active yet",
      beads: ["frozen", "frozen"],
    });
    expect(yearLine({ ...year, continued: 1 }, 2025).text).toBe("1 planned · 1 continued");
  });

  test("a project planned only for a year ahead does not wait for attention", () => {
    const res = projectsDash(
      base({ projects: [project({ id: "p", title: "Later", year: 2027, createdAt: at(TODAY) })] }),
    );
    expect(res.awaiting).toEqual([]);
  });
});
