import { describe, expect, test } from "bun:test";
import {
  addStep,
  habitCount,
  habitDayPercent,
  habitDone,
  habitMarkId,
  habitOnDay,
  habitSlip,
  habitStep,
  habitValue,
  habitWeek,
  liveHabits,
  markPatch,
  nextHabitColor,
  projectHabits,
  type HabitMarkRecord,
  type HabitRecord,
} from "./habits";
import { SPHERE_COLORS } from "./spheres";

const day = "2026-12-07"; // пн
const stamp = "2026-11-01T09:00:00.000Z";

const H = (id: string, title: string, extra: Partial<HabitRecord> = {}): HabitRecord => ({
  id,
  title,
  kind: "yesno",
  dir: "build",
  goal: 1,
  unit: "",
  weekdays: [0, 1, 2, 3, 4, 5, 6],
  dayPart: "any",
  color: "#7B5CFA",
  sphereIds: [],
  projectId: null,
  archived: false,
  order: 1,
  createdAt: stamp,
  updatedAt: stamp,
  ...extra,
});

const marks = (list: HabitMarkRecord[]) => new Map(list.map((m) => [m.id, m]));

describe("привычки: шаг и отметка", () => {
  test("шаг по умолчанию и addStep", () => {
    expect(habitStep({ kind: "time", step: null })).toBe(15);
    expect(habitStep({ kind: "count", step: null })).toBe(1);
    expect(habitStep({ kind: "amount", step: null })).toBe(0);
    expect(habitStep({ kind: "time", step: 10 })).toBe(10);
    expect(addStep(15, -15)).toBe(0);
    expect(addStep(0.1, 0.2)).toBe(0.3);
  });

  test("markPatch: срыв только сверх цели у «бросить»", () => {
    expect(markPatch({ dir: "build", goal: 3 }, 5)).toEqual({ value: 5, slip: false });
    expect(markPatch({ dir: "quit", goal: 3 }, 3)).toEqual({ value: 3, slip: false });
    expect(markPatch({ dir: "quit", goal: 3 }, 4)).toEqual({ value: 4, slip: true });
  });
});

describe("привычки: срок и дни недели", () => {
  test("habitOnDay: start/end и weekdays", () => {
    const a = H("a", "A", { startDate: "2026-11-10", weekdays: [] });
    expect(habitOnDay(a, "2026-11-09")).toBe(false);
    expect(habitOnDay(a, "2026-11-10")).toBe(true);
    const b = H("b", "B", {
      startDate: "2026-11-10",
      archived: true,
      endDate: "2026-11-20",
      weekdays: [],
    });
    expect(habitOnDay(b, "2026-11-15")).toBe(true);
    expect(habitOnDay(b, "2026-11-20")).toBe(true);
    expect(habitOnDay(b, "2026-11-21")).toBe(false);
    const old = H("old", "Old", {
      createdAt: "2026-11-10T12:00:00",
      weekdays: [],
      startDate: null,
    });
    expect(habitOnDay(old, "2026-11-09")).toBe(false);
    expect(habitOnDay(old, "2026-11-10")).toBe(true);
    const mon = H("mon", "Mon", { weekdays: [0] });
    expect(habitOnDay(mon, "2026-12-07")).toBe(true); // пн
    expect(habitOnDay(mon, "2026-12-08")).toBe(false); // вт
  });

  test("habitWeek начинается с понедельника", () => {
    expect(habitWeek("2026-12-10")[0]).toBe("2026-12-07");
    expect(habitWeek("2026-12-10")).toHaveLength(7);
  });
});

describe("привычки: счётчик и прогресс", () => {
  test("подписи счётчика", () => {
    const m = marks([
      { id: habitMarkId("t", day), habitId: "t", day, value: 15 },
      { id: habitMarkId("q", day), habitId: "q", day, value: 1, slip: true },
    ]);
    expect(habitCount(H("y", "Y"), day, m)).toBe("не сделано");
    expect(habitCount(H("t", "T", { kind: "time", goal: 30 }), day, m)).toBe("15м из 30м");
    expect(
      habitCount(H("a", "A", { kind: "amount", goal: 10000, unit: "шагов" }), day, m).replace(
        /\u00a0/g,
        " ",
      ),
    ).toBe("0 из 10 000 шагов");
    expect(habitCount(H("q", "Q", { dir: "quit" }), day, m)).toBe("срыв");
    expect(habitCount(H("q2", "Q2", { dir: "quit" }), day, m)).toBe("чисто");
  });

  test("done / slip / percent", () => {
    const h = H("c", "C", { kind: "count", goal: 3 });
    const m = marks([{ id: habitMarkId("c", day), habitId: "c", day, value: 3 }]);
    expect(habitDone(h, day, m)).toBe(true);
    expect(habitValue(m, "c", day)).toBe(3);
    expect(habitDayPercent(h, day, m, day)).toBe(100);
    const quit = H("q", "Q", { dir: "quit", kind: "count", goal: 2 });
    const slipM = marks([{ id: habitMarkId("q", day), habitId: "q", day, value: 3, slip: true }]);
    expect(habitSlip(slipM, "q", day)).toBe(true);
    expect(habitDone(quit, day, slipM)).toBe(false);
    expect(habitDayPercent(quit, day, slipM, day)).toBe(100);
  });
});

describe("привычки: список и цвет", () => {
  test("liveHabits сортирует и прячет удалённые", () => {
    const list = liveHabits([
      H("b", "B", { order: 2 }),
      H("gone", "G", { deletedAt: stamp, order: 0 }),
      H("a", "A", { order: 1 }),
    ]);
    expect(list.map((h) => h.id)).toEqual(["a", "b"]);
  });

  test("nextHabitColor и projectHabits", () => {
    expect(nextHabitColor([])).toBe(SPHERE_COLORS[0]);
    const used = [H("1", "1", { color: SPHERE_COLORS[0] })];
    expect(nextHabitColor(used)).toBe(SPHERE_COLORS[1]);
    const habits = [
      H("p1", "P1", { projectId: "proj", order: 2 }),
      H("p2", "P2", { projectId: "proj", archived: true, order: 1 }),
      H("x", "X", { projectId: "other" }),
    ];
    expect(projectHabits(habits, "proj").map((h) => h.id)).toEqual(["p1"]);
    expect(projectHabits(habits, "proj", { includeArchived: true }).map((h) => h.id)).toEqual([
      "p2",
      "p1",
    ]);
  });
});
