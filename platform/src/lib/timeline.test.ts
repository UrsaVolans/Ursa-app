import { describe, expect, test } from "bun:test";
import type { HabitMarkRecord } from "./habits";
import { buildTimeline, type TimelineRow } from "./timeline";
import type { BoardHabit, BoardTask } from "./today-board";

const day = "2026-12-18";
const before = "2026-12-17";
const task = (id: string, dayPart: string, more: Partial<BoardTask> = {}): BoardTask => ({
  id,
  title: id,
  note: "",
  date: day,
  dayPart,
  status: "open",
  order: null,
  projectId: null,
  deletedAt: null,
  createdAt: "2026-12-10T10:00:00Z",
  sphereIds: [],
  ...more,
});
const habit = (id: string, dayPart: string, more: Partial<BoardHabit> = {}): BoardHabit => ({
  itemKind: "habit",
  id,
  title: id,
  habitKind: "yesno",
  dir: "build",
  goal: 1,
  unit: "",
  step: 1,
  weekdays: [],
  dayPart,
  color: "",
  order: null,
  projectId: null,
  archived: false,
  deletedAt: null,
  createdAt: "2026-12-10T10:00:00Z",
  sphereIds: [],
  ...more,
});
const marked = (habitId: string, on: string, value: number, at?: string, slip = false) => {
  const mark = { id: `${habitId}_${on}`, habitId, day: on, value, slip, updatedAt: at };
  return [mark.id, mark as HabitMarkRecord] as const;
};
const note = (id: string, time: string, on = day) => ({
  id,
  day: on,
  time,
  text: id,
  createdAt: `${on}T00:00:00Z`,
  deletedAt: null,
});
/** 13:00 in Helsinki */
const nowMs = Date.parse("2026-12-18T11:00:00Z");
const build = (o: Partial<Parameters<typeof buildTimeline>[0]> = {}) =>
  buildTimeline({
    day,
    todayDay: day,
    nowMs,
    tasks: [],
    habits: [],
    habitMarks: new Map(),
    dayLogs: [],
    projects: new Map(),
    ...o,
  });
const read = (rows: readonly TimelineRow[]) =>
  rows.map((r) =>
    r.kind === "label"
      ? `[${r.text}]`
      : r.kind === "now"
        ? `Now ${r.time}`
        : r.kind === "open"
          ? [r.time, r.id].filter(Boolean).join(" ")
          : `${r.time ?? "–"} ${r.id}`,
  );

describe("timeline", () => {
  test("today: the past by time, Now, then what is open by part of the day", () => {
    const out = build({
      tasks: [
        task("Walk", "morning", { status: "done", doneAt: "2026-12-18T08:30:00+02:00" }),
        task("Letter", "evening", { status: "done", doneAt: "2026-12-18T12:15:00+02:00" }),
        task("Call", "morning"),
        task("Plan", "day"),
        task("Tidy up", "any"),
      ],
      habits: [habit("Stretch", "morning"), habit("Read", "evening")],
      habitMarks: new Map([marked("Stretch", day, 1, "2026-12-18T09:30:00+02:00")]),
      dayLogs: [note("Snow", "09:00")],
    });
    expect(read(out.rows)).toEqual([
      "[Morning]",
      "08:30 Walk",
      "09:00 Snow",
      "09:30 Stretch",
      "[Day]",
      "12:15 Letter",
      "Now 13:00",
      "[Morning]",
      "Call",
      "[Day]",
      "Plan",
      "[Evening]",
      "Read",
    ]);
    expect(out.anytime.map((x) => x.id)).toEqual(["Tidy up"]);
    expect(new Set(out.rows.map((r) => r.id)).size).toBe(out.rows.length);
  });

  test("tasks with a time go first in their part, by time (#665)", () => {
    const out = build({
      nowMs: Date.parse("2026-12-18T07:00:00Z"), // 09:00 in Helsinki
      tasks: [
        task("Plan", "day", { order: 1 }),
        task("Call", "day", { order: 2, time: "16:00" }),
        task("Visit", "day", { order: 3, time: "14:30" }),
        task("Film", "evening", { time: "01:00" }),
        task("Concert", "evening", { time: "19:00" }),
      ],
    });
    expect(read(out.rows)).toEqual([
      "Now 09:00",
      "[Day]",
      "14:30 Visit",
      "16:00 Call",
      "Plan",
      "[Evening]",
      "19:00 Concert",
      "01:00 Film",
    ]);
    expect(out.next).toBe("Visit");
  });

  test("a passed time stays below Now until the task is done (#665)", () => {
    const visit = task("Visit", "morning", { time: "11:30" });
    const later = task("Call", "day", { time: "16:00" });
    const open = build({ tasks: [visit, later] });
    expect(read(open.rows)).toEqual([
      "Now 13:00",
      "[Morning]",
      "11:30 Visit",
      "[Day]",
      "16:00 Call",
    ]);
    expect(open.next).toBe("Call");

    const done = { ...visit, status: "done", doneAt: "2026-12-18T12:10:00+02:00" };
    expect(read(build({ tasks: [done] }).rows)).toEqual(["[Day]", "12:10 Visit", "Now 13:00"]);
  });

  test("another day has no Now: each part tells its story, then what stayed open", () => {
    const out = build({
      day: before,
      tasks: [
        task("Walk", "morning", {
          date: before,
          status: "done",
          doneAt: "2026-12-17T08:30:00+02:00",
        }),
        task("Call", "morning", { date: before }),
      ],
      dayLogs: [note("Late snow", "00:20", before)],
    });
    expect(read(out.rows)).toEqual([
      "[Morning]",
      "08:30 Walk",
      "Call",
      "[Evening]",
      "00:20 Late snow",
    ]);
  });

  test("a mark made on another day has no time and stands in its part", () => {
    const done = task("Walk", "evening", {
      date: before,
      status: "done",
      doneAt: "2026-12-18T09:00:00+02:00",
    });
    expect(read(build({ day: before, tasks: [done] }).rows)).toEqual(["[Evening]", "– Walk"]);
  });

  test("a partly done habit stays open, a limit is kept only after the day", () => {
    const water = habit("Water", "morning", { habitKind: "count", goal: 3 });
    const sweets = habit("Sweets", "day", { dir: "quit" });
    const today = build({
      habits: [water, sweets],
      habitMarks: new Map([marked("Water", day, 1)]),
    });
    expect(read(today.rows)).toEqual(["Now 13:00", "[Morning]", "Water", "[Day]", "Sweets"]);
    const past = build({
      day: before,
      habits: [water, sweets],
      habitMarks: new Map([marked("Water", before, 1)]),
    });
    expect(read(past.rows)).toEqual(["[Morning]", "Water", "[Day]", "– Sweets"]);
    const slip = build({
      day: before,
      habits: [sweets],
      habitMarks: new Map([marked("Sweets", before, 1, undefined, true)]),
    });
    expect(read(slip.rows)).toEqual(["[Day]", "Sweets"]);
  });

  test("a row marked in this view stays where it was", () => {
    const tasks = [
      task("Call", "morning", { status: "done", doneAt: "2026-12-18T12:59:00+02:00", order: 1 }),
      task("Plan", "morning", { order: 2 }),
    ];
    expect(read(build({ tasks, kept: new Set(["Call"]) }).rows)).toEqual([
      "Now 13:00",
      "[Morning]",
      "Call",
      "Plan",
    ]);
    expect(read(build({ tasks }).rows)[1]).toBe("12:59 Call");
  });

  test("a mark without a time never stands ahead of the present", () => {
    const tasks = [task("Letter", "evening", { status: "done" })];
    expect(read(build({ tasks }).rows)).toEqual(["[Day]", "– Letter", "Now 13:00"]);
  });
});
