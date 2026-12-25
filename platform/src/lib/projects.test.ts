import { describe, expect, test } from "bun:test";
import {
  closedAtForStatus,
  continuedFrom,
  currentYear,
  formatDeadlineChip,
  isEndedStatus,
  lighten,
  liveProjects,
  mute,
  okCover,
  pastelGradient,
  moveProjectYearPatch,
  projectCaption,
  projectDeadlineText,
  rolloverCaption,
  projectInFocus,
  projectLatestYear,
  projectRowSub,
  projectScreenYear,
  projectSignal,
  projectStageCount,
  projectTaskList,
  projectTaskBuckets,
  projectWaits,
  projectYear,
  projectYears,
  removeFromYearPatch,
  reorderWithin,
  shelfCaption,
} from "./projects";

describe("projects: cover and color", () => {
  test("okCover accepts data URLs and covers/", () => {
    expect(okCover("data:image/jpeg;base64,abc+/=")).toBe(true);
    expect(okCover("covers/garden.jpg")).toBe(true);
    expect(okCover("https://x/y.jpg")).toBe(false);
    expect(okCover(null)).toBe(false);
  });

  test("mute / lighten / pastel", () => {
    expect(mute("#8B6CF0", 0.2)).toMatch(/^#[0-9a-f]{6}$/);
    expect(lighten("#8B6CF0", 0.5)).toMatch(/^rgb\(\d+,\d+,\d+\)$/);
    expect(pastelGradient("#8B6CF0")).toContain("radial-gradient");
  });
});

describe("projects: year and months", () => {
  test("current year and projectYear", () => {
    const cy = currentYear(new Date("2026-06-15T12:00:00+03:00"));
    expect(cy).toBe(2026);
    expect(projectYear({ year: null }, cy)).toBe(2026);
    expect(projectYear({ year: 2024 }, cy)).toBe(2024);
  });

  test("years: this year with neighbours, stretched to projects and the selection", () => {
    expect(projectYears([], 2026, 2026)).toEqual([2025, 2026, 2027]);
    expect(projectYears([2023, 2026], 2026, 2026)).toEqual([2023, 2024, 2025, 2026, 2027]);
    expect(projectYears([], 2029, 2026)).toEqual([2025, 2026, 2027, 2028, 2029]);
  });
});

describe("projects: deadline and list", () => {
  test("stage count includes only live milestones achieved up to today", () => {
    const ms = [
      { id: "m1", projectId: "p1", achieved: "2026-12-01" },
      { id: "m2", projectId: "p1", achieved: "2026-12-20" },
      { id: "m3", projectId: "p1", achieved: null },
      { id: "m4", projectId: "p1", achieved: "2026-12-01", deletedAt: new Date() },
      { id: "m5", projectId: "p2", achieved: "2026-12-01" },
    ];
    expect(projectStageCount("p1", ms, "2026-12-10")).toEqual({ achieved: 1, total: 3 });
    expect(projectStageCount("p3", ms, "2026-12-10")).toEqual({ achieved: 0, total: 0 });
  });

  test("row subtitle joins sphere and stages", () => {
    expect(projectRowSub("Family", { achieved: 1, total: 3 })).toBe("Family · 1 of 3 stages");
    expect(projectRowSub("Family", { achieved: 0, total: 0 })).toBe("Family");
    expect(projectRowSub(null, { achieved: 1, total: 1 })).toBe("1 of 1 stage");
    expect(projectRowSub(null, { achieved: 0, total: 0 })).toBe("");
  });

  const next = [{ id: "t1", projectId: "p1", status: "open" }];
  const garden = {
    id: "p1",
    title: "Garden",
    status: "active" as const,
    nextTaskId: "t1",
    createdAt: "2026-12-01T10:00:00Z",
  };
  const quiet = { tasks: next, entries: [], notes: [], milestones: [], nowDay: "2026-12-20" };
  const worked = { ...quiet, entries: [{ taskId: "t1", day: "2026-12-18", minutes: 30 }] };

  test("one signal: deadline, then no next step, then quiet, then the last activity", () => {
    const due = (deadline: string) =>
      projectSignal({ ...quiet, project: { ...garden, deadline, nextTaskId: null } });
    expect(due("2026-12-31")).toEqual({ text: "Due 31 Dec", tone: "warn" });
    expect(due("2026-12-20")).toEqual({ text: "Due today", tone: "warn" });
    expect(due("2026-12-03")).toEqual({ text: "Was due 3 Dec", tone: "muted" });
    expect(projectSignal({ ...worked, project: { ...garden, nextTaskId: null } })).toEqual({
      text: "No next step",
      tone: "warn",
    });
    expect(projectSignal({ ...quiet, project: garden })).toEqual({
      text: "Quiet 19 d",
      tone: "muted",
    });
    expect(projectSignal({ ...worked, project: garden })).toEqual({
      text: "2 d ago",
      tone: "muted",
    });
    expect(projectSignal({ ...quiet, project: { ...garden, status: "frozen" } })).toBeNull();
  });

  test("the filter tells why a project waits, whatever its deadline", () => {
    const project = { ...garden, deadline: "2026-12-31" };
    expect(projectWaits({ ...quiet, project })?.text).toBe("Quiet 19 d");
    expect(projectWaits({ ...worked, project })).toBeNull();
  });

  test("caption of a card: stages and a signal; without stages only the deadline", () => {
    const stages = { achieved: 1, total: 3 };
    const none = { achieved: 0, total: 0 };
    expect(projectCaption({ ...worked, project: garden, stages })).toEqual({
      lead: "1 of 3",
      signal: { text: "2 d ago", tone: "muted" },
    });
    expect(projectCaption({ ...worked, project: garden, stages: none })).toEqual({
      lead: "No stages yet",
      signal: null,
    });
    const focus = { ...worked, stages: none, sphereTitle: "Health", focus: true };
    expect(projectCaption({ ...focus, project: garden })).toEqual({
      lead: "Health",
      signal: { text: "1 active day", tone: "muted" },
    });
    expect(
      projectCaption({ ...focus, project: { ...garden, deadline: "2026-12-31" } }).signal?.text,
    ).toBe("Due 31 Dec");
  });

  test("row of a shelf: what happened, when and the total time", () => {
    const closedAt = "2026-11-03T10:00:00Z";
    const row = (status: "frozen" | "done" | "closed" | "cancelled", o = {}) =>
      shelfCaption({ project: { status, closedAt }, sphereTitle: "Home", year: 2026, ...o });
    expect(row("done", { minutes: 190 })).toBe("Home · Finished 3 Nov · 3 h 10 min");
    expect(row("frozen")).toBe("Home · Paused 3 Nov");
    expect(row("closed", { minutes: 60 })).toBe("Home · Closed 3 Nov");
    expect(row("cancelled", { year: 2025 })).toBe("Home · Cancelled 3 Nov 2026");
    expect(shelfCaption({ project: { status: "frozen", closedAt: null }, year: 2026 })).toBe(
      "Paused",
    );
  });

  test("a project leaves one board and stays on the others", () => {
    const p = { year: 2026, years: [2026, 2027], focusYears: [2027] };
    expect(continuedFrom(p, 2027, 2026)).toBe(2026);
    expect(continuedFrom({ year: 2027 }, 2027, 2026)).toBeNull();
    expect(removeFromYearPatch(p, 2027, 2026)).toEqual({
      year: 2026,
      years: [2026],
      focusYears: [],
      starred: false,
    });
    expect(removeFromYearPatch({ year: 2027 }, 2027, 2026)).toBeNull();
  });

  test("deadline chip caption", () => {
    expect(formatDeadlineChip("2026-12-20")).toBe("20 dec 2026");
  });

  test("deadline text on project screen", () => {
    const text = (deadline: string) =>
      projectDeadlineText({ deadline, status: "active" }, "2026-07-05");
    expect(text("2026-07-10")).toEqual({ text: "5 d left · 10 Jul", overdue: false });
    expect(text("2026-07-05")).toEqual({ text: "Due today", overdue: false });
    expect(text("2026-07-01")).toEqual({ text: "Was due 1 Jul", overdue: true });
    expect(
      projectDeadlineText({ deadline: "2026-07-10", status: "done" }, "2026-07-05"),
    ).toBeNull();
    expect(
      projectDeadlineText({ deadline: "2026-07-10", status: "cancelled" }, "2026-07-05"),
    ).toBeNull();
    expect(projectDeadlineText({ deadline: null, status: "active" }, "2026-07-05")).toBeNull();
  });

  test("closedAt on status changes", () => {
    expect(closedAtForStatus("active")).toBeNull();
    expect(closedAtForStatus("done")).toBeInstanceOf(Date);
    const kept = new Date("2026-01-01T00:00:00.000Z");
    expect(closedAtForStatus("done", { status: "done", closedAt: kept })).toEqual(kept);
    expect(closedAtForStatus("active", { status: "done", closedAt: kept })).toBeNull();
  });

  test("closed (#76): sets closedAt and preserves it across terminal status switches", () => {
    expect(closedAtForStatus("closed")).toBeInstanceOf(Date);
    const kept = new Date("2026-01-01T00:00:00.000Z");
    expect(closedAtForStatus("closed", { status: "done", closedAt: kept })).toEqual(kept);
    expect(closedAtForStatus("cancelled", { status: "closed", closedAt: kept })).toEqual(kept);
    expect(closedAtForStatus("active", { status: "closed", closedAt: kept })).toBeNull();
    // Frozen has a day of its own; one frozen before the day was stored does not get a made-up one
    expect(closedAtForStatus("frozen", { status: "closed", closedAt: kept })).not.toEqual(kept);
    expect(closedAtForStatus("frozen", { status: "frozen", closedAt: kept })).toEqual(kept);
    expect(closedAtForStatus("frozen", { status: "frozen", closedAt: null })).toBeNull();
  });

  test("closed (#76) without deadline hides deadline text", () => {
    expect(
      projectDeadlineText({ deadline: "2026-07-10", status: "closed" }, "2026-07-05"),
    ).toBeNull();
  });

  test("isProjectClosed: done, closed, cancelled → true; open, frozen → false", () => {
    expect(isEndedStatus("done")).toBe(true);
    expect(isEndedStatus("closed")).toBe(true);
    expect(isEndedStatus("cancelled")).toBe(true);
    expect(isEndedStatus("active")).toBe(false);
    expect(isEndedStatus("frozen")).toBe(false);
    expect(isEndedStatus(null)).toBe(false);
    expect(isEndedStatus(undefined)).toBe(false);
  });

  test("project task buckets", () => {
    const tasks = [
      {
        id: "n",
        status: "open",
        date: "2026-07-01",
        order: 1,
        createdAt: "2026-06-01",
        doneAt: null,
        deletedAt: null,
      },
      {
        id: "d1",
        status: "open",
        date: "2026-07-02",
        order: 1,
        createdAt: "2026-06-02",
        doneAt: null,
        deletedAt: null,
      },
      {
        id: "s1",
        status: "open",
        date: null,
        order: 1,
        createdAt: "2026-06-03",
        doneAt: null,
        deletedAt: null,
      },
      {
        id: "done",
        status: "done",
        date: "2026-06-20",
        order: 1,
        createdAt: "2026-06-01",
        doneAt: "2026-06-21",
        deletedAt: null,
      },
      {
        id: "gone",
        status: "cancelled",
        date: null,
        order: 1,
        createdAt: "2026-06-01",
        doneAt: null,
        deletedAt: null,
      },
    ];
    const b = projectTaskBuckets({ nextTaskId: "n" }, tasks);
    expect(b.next?.id).toBe("n");
    expect(b.dated.map((t) => t.id)).toEqual(["d1"]);
    expect(b.someday.map((t) => t.id)).toEqual(["s1"]);
    expect(b.done.map((t) => t.id)).toEqual(["done"]);
  });

  test("tasks of the screen: done today stay in place, older ones leave", () => {
    const task = (id: string, o: Partial<{ status: string; date: string | null }> = {}) => ({
      id,
      status: "open",
      date: null as string | null,
      order: null,
      createdAt: new Date("2026-07-01T10:00:00Z"),
      ...o,
    });
    const tasks = [
      task("undated"),
      task("later", { date: "2026-07-09" }),
      task("done-today", { date: "2026-07-05", status: "done" }),
      task("done-before", { status: "done" }),
      task("next", { status: "done" }),
    ];
    const list = projectTaskList({ nextTaskId: "next" }, tasks, (t) =>
      ["done-today", "next"].includes(t.id),
    );
    expect(list.next).toBe(tasks[4]!);
    expect(list.rows.map((t) => t.id)).toEqual(["done-today", "later", "undated"]);
  });

  test("liveProjects filters deleted and sorts", () => {
    const list = liveProjects([
      {
        id: "b",
        title: "B",
        order: 2,
        deletedAt: null,
        createdAt: new Date(0),
        updatedAt: new Date(0),
        vision: "",
        icon: null,
        cover: null,
        year: 2026,
        years: null,
        focusYears: null,
        deadline: null,
        status: "active",
        nextTaskId: null,
        currentStageId: null,
        pinnedNoteId: null,
        links: [],
        obsidianNote: "",
        starred: false,
        closedAt: null,
        sphereIds: [],
      },
      {
        id: "a",
        title: "A",
        order: 1,
        deletedAt: null,
        createdAt: new Date(0),
        updatedAt: new Date(0),
        vision: "",
        icon: null,
        cover: null,
        year: 2026,
        years: null,
        focusYears: null,
        deadline: null,
        status: "active",
        nextTaskId: null,
        currentStageId: null,
        pinnedNoteId: null,
        links: [],
        obsidianNote: "",
        starred: false,
        closedAt: null,
        sphereIds: [],
      },
      {
        id: "gone",
        title: "Gone",
        order: 0,
        deletedAt: new Date(),
        createdAt: new Date(0),
        updatedAt: new Date(0),
        vision: "",
        icon: null,
        cover: null,
        year: 2026,
        years: null,
        focusYears: null,
        deadline: null,
        status: "active",
        nextTaskId: null,
        currentStageId: null,
        pinnedNoteId: null,
        links: [],
        obsidianNote: "",
        starred: false,
        closedAt: null,
        sphereIds: [],
      },
    ]);
    expect(list.map((p) => p.id)).toEqual(["a", "b"]);
  });
});

describe("year rollover and per-year Focus (study 165 A)", () => {
  test("rolloverCandidates orders previous year Focus first, then other prev year, then earlier", async () => {
    const {
      canContinue,
      continueProjectIntoYearPatch,
      projectInFocus,
      projectInYear,
      rolloverCandidates,
      toggleProjectFocusPatch,
    } = await import("./projects");

    const list = [
      { id: "p-focus", year: 2026, status: "active" as const, starred: true, deletedAt: null },
      { id: "p-other", year: 2026, status: "active" as const, starred: false, deletedAt: null },
      { id: "p-old", year: 2025, status: "frozen" as const, starred: false, deletedAt: null },
      { id: "p-done", year: 2026, status: "done" as const, starred: false, deletedAt: null },
      { id: "p-next", year: 2027, status: "active" as const, starred: false, deletedAt: null },
      { id: "p-there", years: [2025, 2027], status: "active" as const, deletedAt: null },
    ];
    const groups = rolloverCandidates(list, 2027, 2026);
    expect(groups.prevFocus.map((p) => p.id)).toEqual(["p-focus"]);
    expect(groups.prevOther.map((p) => p.id)).toEqual(["p-other"]);
    // One that is on the board already stays listed, not choosable
    expect(groups.earlier.map((p) => p.id)).toEqual(["p-old", "p-there"]);
    expect(canContinue(groups, 2027, 2026)).toBe(true);
    const there = { prevFocus: [], prevOther: [], earlier: [list.at(-1)!] };
    expect(canContinue(there, 2027, 2026)).toBe(false);

    // Continuing into 2027 keeps 2026 Focus intact and does NOT auto-star 2027
    const continued = { ...list[0]!, ...continueProjectIntoYearPatch(list[0]!, 2027, 2026) };
    expect(projectInYear(continued, 2026, 2026)).toBe(true);
    expect(projectInYear(continued, 2027, 2026)).toBe(true);
    expect(projectInFocus(continued, 2026, 2026)).toBe(true);
    expect(projectInFocus(continued, 2027, 2026)).toBe(false);

    // Toggling Focus on 2027 only affects 2027
    const focused2027 = { ...continued, ...toggleProjectFocusPatch(continued, 2027, 2026) };
    expect(projectInFocus(focused2027, 2026, 2026)).toBe(true);
    expect(projectInFocus(focused2027, 2027, 2026)).toBe(true);
  });
});

describe("caption of a project in the chooser", () => {
  test("stages with the current one, else the status; frozen says so", () => {
    const path = [
      { title: "Yarn", state: "reached" as const },
      { title: "Sleeves", state: "current" as const },
    ];
    const text = (status: "active" | "frozen", stages = path) =>
      rolloverCaption({ status, sphereTitle: "Creativity", path: stages });
    expect(text("active")).toBe("Creativity · Sleeves · 1 of 2");
    expect(text("active", [path[0]!])).toBe("Creativity · 1 of 1");
    expect(text("active", [])).toBe("Creativity · In progress");
    expect(text("frozen")).toBe("Creativity · Frozen");
  });
});

describe("projects: moving between years and ordering (#617)", () => {
  test("a continued project moves its latest year; earlier boards and Focus stay", () => {
    const p = { year: 2026, years: [2026, 2027], focusYears: [2026, 2027], starred: true };
    expect(projectLatestYear(p, 2026)).toBe(2027);
    expect(moveProjectYearPatch(p, 2028, 2026)).toEqual({
      year: 2026,
      years: [2026, 2028],
      focusYears: [2026, 2028],
      starred: true,
    });
    expect(moveProjectYearPatch(p, 2027, 2026)).toBeNull();
  });

  test("a starred single-year project keeps its Focus on the new year", () => {
    const moved = moveProjectYearPatch({ year: 2026, focusYears: [2026] }, 2027, 2026)!;
    expect(moved.years).toEqual([2027]);
    expect(projectInFocus(moved, 2027, 2026)).toBe(true);
  });

  test("the project screen toggles Focus of this year, or of the latest board", () => {
    expect(projectScreenYear({ years: [2026, 2027] }, 2026)).toBe(2026);
    expect(projectScreenYear({ years: [2024, 2025] }, 2026)).toBe(2025);
  });

  test("dragging a subset rearranges only the places it held", () => {
    const all = ["a", "x", "b", "y", "c"].map((id, i) => ({ id, order: i + 1 }));
    expect(reorderWithin(all, ["c", "a", "b"])).toEqual([
      { id: "c", order: 1 },
      { id: "a", order: 3 },
      { id: "b", order: 5 },
    ]);
    expect(reorderWithin(all, ["a", "b", "c"])).toEqual([]);
  });
});
