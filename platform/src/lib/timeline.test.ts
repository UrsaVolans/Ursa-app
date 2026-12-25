import { describe, expect, test } from "bun:test";
import type { HabitMarkRecord } from "./habits";
import { buildTimeline, partOfMinutes, type TimelineRow, ursaMinutes } from "./timeline";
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
          ? r.id
          : `${r.time ?? "–"} ${r.id}`,
  );

describe("timeline", () => {
  test("the clock of the day starts at 04:00", () => {
    expect(ursaMinutes("04:00")).toBe(0);
    expect(ursaMinutes("12:00")).toBe(480);
    expect(ursaMinutes("18:00")).toBe(840);
    expect(ursaMinutes("03:59")).toBeGreaterThan(ursaMinutes("23:45"));
    expect(partOfMinutes(479)).toBe("morning");
    expect(partOfMinutes(480)).toBe("day");
    expect(partOfMinutes(ursaMinutes("00:30"))).toBe("evening");
  });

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
