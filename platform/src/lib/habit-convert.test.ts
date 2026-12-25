import { describe, expect, test } from "bun:test";
import { convertHabits } from "./habit-convert";

const at = "2026-12-10T12:00:00.000Z"; // Thu
const stamp = "2026-12-01T09:00:00.000Z";

const habit = (extra: Record<string, unknown> = {}) => ({
  id: "h",
  kind: "yesno",
  dir: "quit",
  goal: 1,
  weekdays: [0, 1, 2, 3, 4, 5, 6],
  startDate: "2026-12-07",
  createdAt: stamp,
  updatedAt: stamp,
  deletedAt: null,
  ...extra,
});
const mark = (day: string, value: number, slip: boolean, extra: Record<string, unknown> = {}) => ({
  id: `h_${day}`,
  habitId: "h",
  day,
  value,
  slip,
  createdAt: stamp,
  updatedAt: stamp,
  deletedAt: null,
  ...extra,
});
type Mark = { day: string; value: number; slip: boolean; deletedAt: unknown };
const days = (list: readonly unknown[]) =>
  (list as Mark[])
    .filter((m) => !m.deletedAt)
    .map((m) => [m.day, m.value, m.slip] as const)
    .sort((a, b) => a[0].localeCompare(b[0]));

describe("habits of older files (#657)", () => {
  test("giving something up becomes yes/no: days without a slip are marked, today stays open", () => {
    const out = convertHabits([habit()], [mark("2026-12-08", 1, true)], at);
    expect(out.habits[0]).toMatchObject({ kind: "yesno", dir: "build", goal: 1, inBalance: false });
    expect(days(out.habitMarks)).toEqual([
      ["2026-12-07", 1, false],
      ["2026-12-08", 0, false],
      ["2026-12-09", 1, false],
    ]);
  });

  test("only planned days are marked, and none after the end", () => {
    const h = habit({ weekdays: [0, 2], archived: true, endDate: "2026-12-08" });
    expect(days(convertHabits([h], [], at).habitMarks)).toEqual([["2026-12-07", 1, false]]);
  });

  test("a deleted mark of a kept day comes back; a deleted habit gets no marks", () => {
    const gone = mark("2026-12-07", 1, true, { deletedAt: stamp });
    const h = habit({ archived: true, endDate: "2026-12-07" });
    expect(days(convertHabits([h], [gone], at).habitMarks)).toEqual([["2026-12-07", 1, false]]);
    expect(convertHabits([habit({ deletedAt: stamp })], [], at).habitMarks).toEqual([]);
  });

  test("a limit keeps its rule and its marks; Quantity becomes Count", () => {
    const m = mark("2026-12-08", 3, true);
    const cups = convertHabits([habit({ kind: "count", goal: 2, inBalance: true })], [m], at);
    expect(cups.habits[0]).toMatchObject({ kind: "count", dir: "quit", goal: 2, inBalance: true });
    expect(cups.habitMarks).toEqual([m]);
    const steps = habit({ kind: "amount", dir: "build", goal: 8000, unit: "steps" });
    const out = convertHabits([steps], [], at);
    expect(out.habits[0]).toMatchObject({ kind: "count", dir: "build", goal: 8000, unit: "steps" });
    expect(out.habits[0]).not.toHaveProperty("inBalance");
  });

  test("a converted file is not changed by a second pass", () => {
    const once = convertHabits([habit()], [mark("2026-12-08", 1, true)], at);
    const twice = convertHabits(once.habits, once.habitMarks, at);
    expect(twice).toEqual(once);
  });

  test("other habits stay as they are", () => {
    const h = habit({ dir: "build" });
    const m = mark("2026-12-08", 1, false);
    const out = convertHabits([h], [m], at);
    expect(out.habits[0]).toBe(h);
    expect(out.habitMarks).toEqual([m]);
  });
});
