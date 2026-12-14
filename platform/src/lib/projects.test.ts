import { describe, expect, test } from "bun:test";
import {
  closedAtForStatus,
  currentYear,
  deadlineRing,
  doneMinutes,
  formatDeadlineChip,
  isEndedStatus,
  lighten,
  liveProjects,
  monthClass,
  mute,
  okCover,
  pastelGradient,
  projectCardDateLabel,
  projectCardTaskProgress,
  projectDeadlineText,
  projectStartLabel,
  projectStats,
  projectTaskBuckets,
  projectYear,
  toggleProjectStatus,
  yearProgressFrac,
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

  test("year progress: past / future / current", () => {
    const mid = new Date("2026-07-02T12:00:00+03:00");
    expect(yearProgressFrac(2025, mid)).toBe(1);
    expect(yearProgressFrac(2027, mid)).toBe(0);
    const frac = yearProgressFrac(2026, mid);
    expect(frac).toBeGreaterThan(0.4);
    expect(frac).toBeLessThan(0.7);
  });

  test("month cell class", () => {
    const mid = new Date("2026-07-02T12:00:00+03:00");
    expect(monthClass(6, 2026, mid)).toBe("cur");
    expect(monthClass(8, 2026, mid)).toBe("fut");
    expect(monthClass(0, 2026, mid)).toBe("");
    expect(monthClass(0, 2027, mid)).toBe("fut");
  });
});

describe("projects: deadline and list", () => {
  test("compact card task progress excludes cancelled and deleted tasks", () => {
    const tasks = [
      { projectId: "p1", status: "done" },
      { projectId: "p1", status: "open" },
      { projectId: "p1", status: "cancelled" },
      { projectId: "p1", status: "done", deletedAt: new Date() },
      { projectId: "p2", status: "open" },
    ];
    expect(projectCardTaskProgress("p1", tasks)).toEqual({ done: 1, total: 2, remaining: 1 });
    expect(projectCardTaskProgress("p3", tasks)).toEqual({ done: 0, total: 0, remaining: 0 });
  });

  test("short date and start day in Ursa timezone", () => {
    expect(projectCardDateLabel("2026-12-01")).toBe("1 дек");
    expect(projectStartLabel("2026-12-01T10:00:00.000Z")).toBe("1 дек");
    expect(projectStartLabel(null)).toBe("—");
  });

  test("deadline progress ring", () => {
    const r = deadlineRing(
      { deadline: "2026-07-10", createdAt: "2026-07-01T00:00:00.000Z", status: "active" },
      "2026-07-05",
    );
    expect(r).not.toBeNull();
    expect(r!.n).toBe(5);
    expect(r!.late).toBe(false);
    expect(r!.frac).toBeGreaterThan(0);
    expect(r!.label).toMatch(/день|дня|дней/);
  });

  test("overdue deadline", () => {
    const r = deadlineRing(
      { deadline: "2026-07-01", createdAt: "2026-06-01T00:00:00.000Z", status: "active" },
      "2026-07-05",
    );
    expect(r!.late).toBe(true);
    expect(r!.n).toBe(-4);
  });

  test("completed project has no deadline ring", () => {
    expect(
      deadlineRing(
        { deadline: "2026-07-10", createdAt: "2026-07-01T00:00:00.000Z", status: "done" },
        "2026-07-05",
      ),
    ).toBeNull();
  });

  test("deadline chip caption", () => {
    expect(formatDeadlineChip("2026-12-20")).toBe("20 дек 2026");
  });

  test("deadline text on project screen", () => {
    expect(projectDeadlineText({ deadline: "2026-07-10", status: "active" }, "2026-07-05")).toEqual(
      {
        text: "осталось 5 дней",
        late: false,
      },
    );
    expect(projectDeadlineText({ deadline: "2026-07-05", status: "active" }, "2026-07-05")).toEqual(
      {
        text: "дедлайн сегодня",
        late: false,
      },
    );
    expect(projectDeadlineText({ deadline: "2026-07-01", status: "active" }, "2026-07-05")).toEqual(
      {
        text: "просрочен на 4 дня",
        late: true,
      },
    );
    expect(
      projectDeadlineText({ deadline: "2026-07-10", status: "done" }, "2026-07-05"),
    ).toBeNull();
    expect(
      projectDeadlineText({ deadline: "2026-07-10", status: "cancelled" }, "2026-07-05"),
    ).toBeNull();
    expect(projectDeadlineText({ deadline: null, status: "active" }, "2026-07-05")).toBeNull();
  });

  test("Russian plural forms for days in deadline text", () => {
    expect(
      projectDeadlineText({ deadline: "2026-07-06", status: "active" }, "2026-07-05")!.text,
    ).toBe("осталось 1 день");
    expect(
      projectDeadlineText({ deadline: "2026-07-07", status: "active" }, "2026-07-05")!.text,
    ).toBe("осталось 2 дня");
    expect(
      projectDeadlineText({ deadline: "2026-07-26", status: "active" }, "2026-07-05")!.text,
    ).toBe("осталось 21 день");
  });

  test("status: tapping active status reverts to open", () => {
    expect(toggleProjectStatus("active", "done")).toBe("done");
    expect(toggleProjectStatus("done", "done")).toBe("active");
    expect(toggleProjectStatus("frozen", "cancelled")).toBe("cancelled");
    expect(toggleProjectStatus("frozen", "frozen")).toBe("active");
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
    expect(closedAtForStatus("frozen", { status: "closed", closedAt: kept })).toBeNull();
    expect(toggleProjectStatus("active", "closed")).toBe("closed");
    expect(toggleProjectStatus("closed", "closed")).toBe("active");
  });

  test("closed (#76) without deadline shows neither ring nor text", () => {
    expect(
      deadlineRing(
        { deadline: "2026-07-10", createdAt: "2026-07-01T00:00:00.000Z", status: "closed" },
        "2026-07-05",
      ),
    ).toBeNull();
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

  test("project counters and completed minutes", () => {
    const tasks = [
      { id: "a", projectId: "p1", status: "open", deletedAt: null },
      { id: "b", projectId: "p1", status: "done", deletedAt: null },
      { id: "c", projectId: "p2", status: "done", deletedAt: null },
    ];
    const mins = new Map([
      ["a", 30],
      ["b", 15],
      ["c", 100],
    ]);
    expect(projectStats("p1", tasks, mins)).toEqual({ min: 45, done: 1 });
    expect(doneMinutes(["b"], mins)).toBe(15);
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
        deadline: null,
        status: "active",
        nextTaskId: null,
        links: [],
        obsidianNote: "",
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
        deadline: null,
        status: "active",
        nextTaskId: null,
        links: [],
        obsidianNote: "",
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
        deadline: null,
        status: "active",
        nextTaskId: null,
        links: [],
        obsidianNote: "",
        closedAt: null,
        sphereIds: [],
      },
    ]);
    expect(list.map((p) => p.id)).toEqual(["a", "b"]);
  });
});
