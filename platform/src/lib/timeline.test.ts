import { describe, expect, test } from "bun:test";
import { buildTimeline, periodOfMinutes, ursaMinutes } from "./timeline";
import type { BoardHabit, BoardTask } from "./today-board";
import type { HabitMarkRecord } from "./habits";

const day = "2026-12-18";
const task = (id: string, part = "morning", status = "done"): BoardTask => ({
  id,
  title: id,
  note: "",
  date: day,
  dayPart: part,
  status,
  order: null,
  projectId: null,
  deletedAt: null,
  createdAt: day + "T10:00:00Z",
  sphereIds: [],
});
const habit = (id: string, kind: "yesno" | "count" = "yesno", part = "morning"): BoardHabit => ({
  itemKind: "habit",
  id,
  title: id,
  habitKind: kind,
  dir: "build",
  goal: kind === "yesno" ? 1 : 3,
  unit: "",
  step: 1,
  weekdays: [],
  dayPart: part,
  color: "",
  order: null,
  projectId: null,
  archived: false,
  deletedAt: null,
  createdAt: day + "T10:00:00Z",
  sphereIds: [],
});
const build = (o: Partial<Parameters<typeof buildTimeline>[0]> = {}) =>
  buildTimeline({
    day,
    todayDay: day,
    nowMs: Date.parse("2026-12-18T10:00:00Z"),
    filter: "all",
    tasks: [],
    habits: [],
    habitMarks: new Map(),
    dayLogs: [],
    projects: new Map(),
    ...o,
  });
describe("timeline", () => {
  test("Ursa clock and periods wrap at 04:00", () => {
    expect(ursaMinutes("04:00")).toBe(0);
    expect(ursaMinutes("12:00")).toBe(480);
    expect(ursaMinutes("18:00")).toBe(840);
    expect(ursaMinutes("00:30")).toBe(1230);
    expect(ursaMinutes("03:59")).toBeGreaterThan(ursaMinutes("23:45"));
    expect(periodOfMinutes(1230)).toBe("evening");
  });
  test("interleaves completed tasks, notes and habits by time", () => {
    const h = habit("h");
    const mark: HabitMarkRecord & { updatedAt: string } = {
      id: "h_" + day,
      habitId: "h",
      day,
      value: 1,
      updatedAt: "2026-12-18T09:30:00+02:00",
    };
    const out = build({
      tasks: [{ ...task("t"), doneAt: "2026-12-18T08:30:00+02:00" }],
      habits: [h],
      habitMarks: new Map([[mark.id, mark]]),
      dayLogs: [{ id: "n", day, time: "09:00", text: "x", createdAt: day, deletedAt: null }],
    });
    expect(
      out.nodes
        .filter((n) => ["done-task", "note", "done-habit"].includes(n.kind))
        .map((n) => n.kind),
    ).toEqual(["done-task", "note", "done-habit"]);
  });
  test("partial multi-step stays open today and appears in past story", () => {
    const h = habit("h", "count");
    const mark: HabitMarkRecord = { id: "h_" + day, habitId: "h", day, value: 1 };
    expect(
      build({ habits: [h], habitMarks: new Map([[mark.id, mark]]) }).nodes.some(
        (n) => n.kind === "open-habit",
      ),
    ).toBe(true);
    const past = build({
      day: "2026-12-17",
      habits: [h],
      habitMarks: new Map([["h_2026-12-17", { ...mark, id: "h_2026-12-17", day: "2026-12-17" }]]),
    });
    expect(past.nodes.some((n) => n.kind === "done-habit" && !n.completed)).toBe(true);
  });
  test("compresses empty periods and past has no now", () => {
    const out = build({
      day: "2026-12-17",
      todayDay: day,
      tasks: [{ ...task("t"), date: "2026-12-17" }],
    });
    expect(out.nodes.some((n) => n.kind === "now")).toBe(false);
    expect(out.nodes.filter((n) => n.kind === "anchor").map((n) => n.period)).toEqual(["morning"]);
  });
  test("anytime open items leave nodes", () => {
    const out = build({ tasks: [task("t", "any", "open")], habits: [habit("h", "yesno", "any")] });
    expect(out.anytime).toHaveLength(2);
    expect(out.nodes.some((n) => n.kind.startsWith("open"))).toBe(false);
  });
  test("filters tasks, habits and notes", () => {
    const args = {
      tasks: [task("t")],
      habits: [habit("h")],
      dayLogs: [{ id: "n", day, time: "09:00", text: "x", createdAt: day, deletedAt: null }],
    };
    expect(
      build({ ...args, filter: "tasks" }).nodes.some(
        (n) => n.kind === "note" || n.kind === "done-habit",
      ),
    ).toBe(false);
    expect(
      build({ ...args, filter: "habits" }).nodes.some(
        (n) => n.kind === "done-task" || n.kind === "note",
      ),
    ).toBe(false);
    expect(build(args).nodes.some((n) => n.kind === "note")).toBe(true);
  });
});
