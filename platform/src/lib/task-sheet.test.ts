import { describe, expect, test } from "bun:test";
import {
  changedFields,
  chipList,
  chipRow,
  dateHeading,
  nextOrderInPart,
  orderSheetSpheres,
  rankProjects,
  rankSpheres,
  recentProjectIds,
  recentSphereIds,
  sameSphereSet,
  sheetProjects,
  spentOf,
  visibleSheetSpheres,
  whenKeyOf,
} from "./task-sheet";

describe("date", () => {
  const now = "2026-12-19"; // Saturday

  test("segment of the control", () => {
    expect(whenKeyOf(null, now)).toBeNull();
    expect(whenKeyOf(now, now)).toBe("today");
    expect(whenKeyOf("2026-12-20", now)).toBe("tomorrow");
    expect(whenKeyOf("2026-12-18", now)).toBe("date");
  });

  test("heading names the day, and the year when it is another one", () => {
    expect(dateHeading(null, now)).toBe("No date");
    expect(dateHeading(now, now)).toBe("Today · 19 Dec");
    expect(dateHeading("2026-12-20", now)).toBe("Tomorrow · 20 Dec");
    expect(dateHeading("2026-12-25", now)).toBe("Fri · 25 Dec");
    expect(dateHeading("2027-01-01", now)).toBe("Fri · 1 Jan 2027");
  });
});

describe("suggested spheres and projects", () => {
  test("the chosen ones and suggestions, three in all; all the chosen ones when more", () => {
    expect(chipRow({ ranked: ["a", "b", "c", "d"], selected: [] })).toEqual(["a", "b", "c"]);
    expect(chipRow({ ranked: ["a", "b", "c"], selected: ["d"] })).toEqual(["d", "a", "b"]);
    const many = ["a", "b", "c", "d"];
    expect(chipRow({ ranked: ["e"], selected: many })).toEqual(many);
  });

  test("a tap never moves the chips on the screen", () => {
    const shown = ["a", "b", "c"];
    expect(chipRow({ ranked: shown, selected: ["c"], shown })).toEqual(shown);
    expect(chipRow({ ranked: ["b", "a"], selected: ["d"], shown })).toEqual(["a", "b", "d"]);
  });

  test("the full list keeps the shown row first", () => {
    expect(chipList(["a", "b", "c", "d"], ["c", "a"])).toEqual(["c", "a", "b", "d"]);
  });

  test("spheres: recent first; a chosen project leaves its own", () => {
    const live = ["a", "b", "c"];
    expect(rankSpheres(live, ["c", "gone"], [])).toEqual(["c", "a", "b"]);
    expect(rankSpheres(live, ["c", "a"], ["a", "b"])).toEqual(["a", "b"]);
  });

  test("projects: of the chosen spheres, more matches first, then recent", () => {
    const of: Record<string, string[]> = { p1: ["a"], p2: ["a", "b"], p3: ["c"], p4: ["b"] };
    const rank = (recent: string[], spheres: string[]) =>
      rankProjects(["p1", "p2", "p3", "p4"], recent, new Set(spheres), (id) => of[id] ?? []);
    expect(rank(["p4"], ["a", "b"])).toEqual(["p2", "p4", "p1"]);
    expect(rank(["p3"], [])).toEqual(["p3", "p1", "p2", "p4"]);
    expect(rank([], ["z"])).toEqual([]);
  });

  test("recent projects come from the tasks changed last", () => {
    const t = (projectId: string | null, day: string, deletedAt: Date | null = null) => ({
      projectId,
      updatedAt: new Date(`${day}T10:00:00Z`),
      deletedAt,
    });
    const tasks = [
      t("p1", "2026-12-01"),
      t("p2", "2026-12-05"),
      t("p1", "2026-12-07"),
      t(null, "2026-12-08"),
      t("p3", "2026-12-09", new Date()),
    ];
    expect(recentProjectIds(tasks)).toEqual(["p1", "p2"]);
  });
});

test("a draft keeps only the changed fields (#655)", () => {
  const base = { title: "Walk", note: "", ids: ["a"] };
  expect(changedFields(base, { ...base, ids: ["a"] })).toEqual({});
  expect(changedFields(base, { ...base, note: "Bring water", ids: [] })).toEqual({
    note: "Bring water",
    ids: [],
  });
});

describe("spheres in the habit sheet", () => {
  test("shows selected spheres and up to 3 recent", () => {
    const live = ["a", "b", "c", "d", "e", "f"];
    const { shown, order } = orderSheetSpheres(live, new Set(["c"]), ["f", "e", "d", "a"]);
    expect([...shown]).toEqual(["c", "f", "e", "d"]);
    expect(order.slice(0, 4)).toEqual(["c", "f", "e", "d"]);
    expect(visibleSheetSpheres(live, new Set(["c"]), shown, false, order)).toEqual([
      "c",
      "f",
      "e",
      "d",
    ]);
    expect(visibleSheetSpheres(live, new Set(["c"]), shown, true, order)).toHaveLength(6);
  });
});

describe("order in day part", () => {
  test("next order", () => {
    const tasks = [
      { id: "1", date: "2026-12-08", dayPart: "morning", order: 2, deletedAt: null },
      { id: "2", date: "2026-12-08", dayPart: "morning", order: 5, deletedAt: null },
      { id: "3", date: "2026-12-08", dayPart: "day", order: 9, deletedAt: null },
    ];
    expect(nextOrderInPart(tasks, "2026-12-08", "morning")).toBe(6);
    expect(nextOrderInPart(tasks, "2026-12-08", "morning", "2")).toBe(3);
  });
});

describe("task minutes for a day", () => {
  test("sums minutes for matching task, excluding deleted entries", () => {
    const rows = [
      { taskId: "t1", day: "2026-12-08", minutes: 30, deletedAt: new Date() },
      { taskId: "t2", day: "2026-12-08", minutes: 45 },
    ];
    expect(spentOf(rows, "t2")).toBe(45);
    expect(spentOf(rows, "t1")).toBe(0);
    expect(spentOf(undefined, "t2")).toBe(0);
  });
});

describe("recent spheres", () => {
  test("newest updated tasks first, deduplicated and excluding deleted", () => {
    const tasks = [
      { id: "old", updatedAt: new Date("2026-12-01T10:00:00Z"), deletedAt: null },
      { id: "new", updatedAt: new Date("2026-12-07T10:00:00Z"), deletedAt: null },
      { id: "gone", updatedAt: new Date("2026-12-08T10:00:00Z"), deletedAt: new Date() },
    ];
    const links: Record<string, string[]> = { old: ["a", "b"], new: ["b", "c"], gone: ["z"] };
    expect(recentSphereIds(tasks, (id) => links[id] ?? [])).toEqual(["b", "c", "a"]);
  });
});

describe("spheres unchanged check", () => {
  test("same set in any order", () => {
    expect(sameSphereSet(["a", "b"], new Set(["b", "a"]))).toBe(true);
    expect(sameSphereSet(["a", "b"], new Set(["a"]))).toBe(false);
    expect(sameSphereSet(["a"], new Set(["a", "c"]))).toBe(false);
    expect(sameSphereSet([], new Set())).toBe(true);
  });
});

describe("projects in task menu", () => {
  const p = (id: string, extra: Record<string, unknown> = {}) => ({
    id,
    status: "active",
    year: 2026,
    order: 1,
    deletedAt: null as Date | null,
    ...extra,
  });

  test("active projects from this year or without year, in order", () => {
    const all = [
      p("b", { order: 2 }),
      p("a", { order: 1 }),
      p("noyear", { year: null, order: 3 }),
      p("other", { year: 2025 }),
      p("frozen", { status: "frozen" }),
      p("gone", { deletedAt: new Date() }),
    ];
    expect(sheetProjects(all, null, "2026-12-08").map((x) => x.id)).toEqual(["a", "b", "noyear"]);
  });

  test("a project continued into the next year is offered in both years (#617)", () => {
    const all = [p("walk", { year: 2025, years: [2025, 2026] })];
    expect(sheetProjects(all, null, "2025-12-31")).toHaveLength(1);
    expect(sheetProjects(all, null, "2026-01-02")).toHaveLength(1);
    expect(sheetProjects(all, null, "2027-01-02")).toHaveLength(0);
  });

  test("currently selected project stays at the end even if otherwise filtered out", () => {
    const all = [p("a"), p("other", { year: 2025 }), p("gone", { deletedAt: new Date() })];
    expect(sheetProjects(all, "other", "2026-12-08").map((x) => x.id)).toEqual(["a", "other"]);
    expect(sheetProjects(all, "gone", "2026-12-08").map((x) => x.id)).toEqual(["a"]);
  });
});
