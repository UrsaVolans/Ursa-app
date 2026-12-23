import { describe, expect, test } from "bun:test";
import {
  dateForWhen,
  nextOrderInPart,
  orderSheetSpheres,
  recentSphereIds,
  sameSphereSet,
  sheetProjects,
  spentOf,
  taskPresetFromText,
  visibleSheetSpheres,
  whenKeyOf,
} from "./task-sheet";

describe("when", () => {
  test("key and date", () => {
    expect(whenKeyOf("2026-12-08", "2026-12-08")).toBe("today");
    expect(whenKeyOf("2026-12-09", "2026-12-08")).toBe("tomorrow");
    expect(whenKeyOf(null, "2026-12-08")).toBe("none");
    expect(whenKeyOf("2026-12-20", "2026-12-08")).toBe("custom");
    expect(dateForWhen("today", "2026-12-08")).toBe("2026-12-08");
    expect(dateForWhen("tomorrow", "2026-12-08")).toBe("2026-12-09");
    expect(dateForWhen("none")).toBe(null);
  });
});

describe("spheres in sheet", () => {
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

describe("text from another sheet (#338)", () => {
  test("short text goes into title", () => {
    expect(taskPresetFromText("  купить хлеб ")).toEqual({ title: "купить хлеб", note: "" });
  });
  test("multi-line text puts first line in title and rest in note", () => {
    expect(taskPresetFromText("позвонить\nспросить про сроки\nи цену")).toEqual({
      title: "позвонить",
      note: "спросить про сроки\nи цену",
    });
  });
  test("long line preserves tail in note", () => {
    const long = "а".repeat(250);
    const { title, note } = taskPresetFromText(long);
    expect(title).toHaveLength(200);
    expect(title + note).toBe(long);
  });
  test("empty input", () => {
    expect(taskPresetFromText("   ")).toEqual({ title: "", note: "" });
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
