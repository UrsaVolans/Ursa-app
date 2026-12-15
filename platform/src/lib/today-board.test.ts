import { describe, expect, test } from "bun:test";
import type { HabitMarkRecord } from "./habits";
import {
  dayTotal,
  dropPatch,
  groupsFor,
  cardDone,
  isNow,
  itemDoneForCount,
  itemDoneOn,
  listCard,
  partGroups,
  prepareGroups,
  tasksForDay,
  type BoardHabit,
  type BoardProject,
  type BoardSphere,
  type BoardTask,
  type TimeEntry,
} from "./today-board";

const day = "2026-12-08";
const projects: BoardProject[] = [
  { id: "p1", title: "Сад", status: "active", deletedAt: null, icon: "sprout", order: 1 },
  { id: "p-frozen", title: "Стоп", status: "frozen", deletedAt: null, order: 2 },
];
const projectMap = new Map(projects.map((p) => [p.id, p]));
const spheres: BoardSphere[] = [
  { id: "s1", title: "Здоровье", color: "#4CC38A", icon: "leaf", order: 1, deletedAt: null },
  { id: "s2", title: "Дом", color: "#F08A3C", icon: "home", order: 2, deletedAt: null },
];

function task(extra: Partial<BoardTask> & { id: string }): BoardTask {
  return {
    title: "Дело " + extra.id,
    note: "",
    date: day,
    dayPart: "morning",
    status: "open",
    order: 1,
    orderS: null,
    orderP: null,
    orderN: null,
    nowDay: null,
    projectId: null,
    deletedAt: null,
    createdAt: "2026-12-01T00:00:00.000Z",
    sphereIds: [],
    ...extra,
  };
}

describe("day task list", () => {
  test("excludes deleted, cancelled, and inactive-project tasks", () => {
    const list = tasksForDay(
      [
        task({ id: "ok" }),
        task({ id: "gone", deletedAt: "2026-12-02T00:00:00.000Z" }),
        task({ id: "cancel", status: "cancelled" }),
        task({ id: "frozen", projectId: "p-frozen" }),
        task({ id: "other", date: "2026-12-09" }),
      ],
      projectMap,
      day,
    );
    expect(list.map((t) => t.id)).toEqual(["ok"]);
  });

  test("repeating task (#84): scheduled occurrence per day with occurrence status", () => {
    const daily = task({
      id: "pills",
      date: "2026-12-01",
      repeat: { unit: "day", every: 1 },
      repeatDone: ["2026-12-07"],
      repeatSkip: ["2026-12-09"],
    });
    const on = (d: string) => tasksForDay([daily], projectMap, d, day);
    // Past done occurrence is done; past undone dims; today is open.
    expect(on("2026-12-07")[0]).toMatchObject({ date: "2026-12-07", status: "done" });
    expect(on("2026-12-07")[0]!.missed).toBeUndefined();
    expect(on("2026-12-06")[0]).toMatchObject({ status: "open", missed: true });
    expect(on(day)[0]).toMatchObject({ date: day, status: "open", repeatDay: day });
    expect(on(day)[0]!.missed).toBeUndefined();
    // Skipped occurrence hides on its day; nothing before series start.
    expect(on("2026-12-09")).toEqual([]);
    expect(on("2026-11-30")).toEqual([]);
    // Series overall status is ignored: occurrences follow repeatDone marks.
    expect(tasksForDay([{ ...daily, status: "done" }], projectMap, day, day)).toHaveLength(1);
  });

  test("repeating occurrence minutes go to the day's sphere total (time_entries by task and day)", () => {
    const weekly = task({
      id: "yoga",
      date: "2026-12-01",
      repeat: { unit: "week", every: 1 },
      sphereIds: ["s1"],
    });
    const entries: TimeEntry[] = [{ taskId: "yoga", day, minutes: 40 }];
    const out = dayTotal(day, entries, [weekly], spheres, projectMap);
    expect(out.bySphere).toEqual([{ id: "s1", title: "Здоровье", color: "#4CC38A", minutes: 40 }]);
    expect(out.orphans).toEqual([]);
  });

  test("day parts and order", () => {
    const groups = partGroups([
      task({ id: "e1", dayPart: "evening", order: 2 }),
      task({ id: "m1", dayPart: "morning", order: 1 }),
      task({ id: "a1", dayPart: "any", order: 1 }),
      task({ id: "e0", dayPart: "evening", order: 1 }),
    ]);
    expect(groups.map((g) => g.key)).toEqual(["morning", "day", "evening", "any"]);
    expect(groups[0]!.items.map((t) => t.id)).toEqual(["m1"]);
    expect(groups[2]!.items.map((t) => t.id)).toEqual(["e0", "e1"]);
    expect(groups[1]!.items).toEqual([]);
  });
});

describe("groupings P5.6", () => {
  test("by spheres: No sphere always present; sphere order preserved", () => {
    const groups = groupsFor(
      "spheres",
      [
        task({ id: "a", sphereIds: ["s2"] }),
        task({ id: "b", sphereIds: ["s1", "s2"] }),
        task({ id: "c" }),
      ],
      day,
      spheres,
      projectMap,
    );
    expect(groups.map((g) => g.key)).toEqual(["s1", "s2", "none"]);
    expect(groups.find((g) => g.key === "s1")!.items.map((t) => t.id)).toEqual(["b"]);
    expect(groups.find((g) => g.key === "none")!.title).toBe("Без сферы");
    expect(groups.find((g) => g.key === "s2")!.add).toEqual({ sphereIds: ["s2"] });
  });

  test("by projects: No project always present", () => {
    const groups = groupsFor(
      "projects",
      [task({ id: "a", projectId: "p1" }), task({ id: "b" })],
      day,
      spheres,
      projectMap,
    );
    expect(groups.map((g) => [g.key, g.title])).toEqual([
      ["p1", "Сад"],
      ["none", "Без проекта"],
    ]);
    expect(groups[0]!.add).toEqual({ projectId: "p1" });
  });

  test("Now / Later: completed tasks move to end of Later (#126)", () => {
    expect(isNow(task({ id: "x", nowDay: day }))).toBe(true);
    expect(isNow(task({ id: "y", nowDay: "2026-12-07" }))).toBe(false);

    const groups = prepareGroups(
      "now",
      [
        task({ id: "now1", nowDay: day, orderN: 2 }),
        task({ id: "now-done", nowDay: day, status: "done", orderN: 1 }),
        task({ id: "later1", orderN: 1 }),
        task({ id: "later2", orderN: 2 }),
      ],
      day,
      spheres,
      projectMap,
      false,
    );
    expect(groups.map((g) => g.key)).toEqual(["now", "later"]);
    expect(groups[0]!.items.map((t) => t.id)).toEqual(["now1"]);
    expect(groups[1]!.dim).toBe(true);
    // completed tasks sit at the end of Later (#126)
    expect(groups[1]!.items.map((t) => t.id)).toEqual(["later1", "later2", "now-done"]);
  });

  test("dropPatch — day parts, now, project, spheres", () => {
    const t = task({ id: "t", sphereIds: ["s1", "s2"], projectId: "p1", date: day });
    expect(dropPatch("parts", "evening", "morning", t, day)).toEqual({ dayPart: "evening" });
    expect(dropPatch("now", "now", "later", t, day)).toEqual({ nowDay: day });
    expect(dropPatch("now", "later", "now", t, day)).toEqual({ nowDay: null });
    expect(dropPatch("projects", "none", "p1", t, day)).toEqual({ projectId: null });
    expect(dropPatch("projects", "p1", "none", t, day)).toEqual({ projectId: "p1" });
    expect(dropPatch("spheres", "none", "s1", t, day)).toEqual({ sphereIds: [] });
    expect(dropPatch("spheres", "s2", "s1", t, day)).toEqual({ sphereIds: ["s2"] });
    expect(dropPatch("spheres", "s2", "none", task({ id: "z" }), day)).toEqual({
      sphereIds: ["s2"],
    });
  });
});

describe("day total and #118", () => {
  test("total and sphere breakdown count listed day tasks only", () => {
    const tasks = [
      task({ id: "a", sphereIds: ["s1"], dayPart: "day" }),
      task({ id: "b", sphereIds: ["s2"], status: "done" }),
    ];
    const entries: TimeEntry[] = [
      { taskId: "a", day, minutes: 30 },
      { taskId: "b", day, minutes: 15 },
    ];
    const out = dayTotal(day, entries, tasks, spheres, projectMap);
    expect(out.total).toBe(45);
    expect(out.bySphere.map((s) => [s.id, s.minutes])).toEqual([
      ["s1", 30],
      ["s2", 15],
    ]);
    expect(out.orphans).toEqual([]);
  });

  test("off-list time appears as muted orphan rows with reasons", () => {
    const tasks = [
      task({ id: "moved", date: "2026-12-09", sphereIds: ["s1"] }),
      task({ id: "nodate", date: null }),
      task({ id: "deleted", deletedAt: "2026-12-07T00:00:00.000Z" }),
      task({ id: "cancel", status: "cancelled" }),
      task({ id: "frozen", projectId: "p-frozen" }),
      task({ id: "live", sphereIds: ["s1"] }),
    ];
    const entries: TimeEntry[] = [
      { taskId: "moved", day, minutes: 10 },
      { taskId: "nodate", day, minutes: 5 },
      { taskId: "deleted", day, minutes: 20 },
      { taskId: "cancel", day, minutes: 7 },
      { taskId: "frozen", day, minutes: 3 },
      { taskId: "ghost", day, minutes: 4 }, // task record no longer exists
      { taskId: "live", day, minutes: 30 },
    ];
    const out = dayTotal(day, entries, tasks, spheres, projectMap);
    expect(out.total).toBe(10 + 5 + 20 + 7 + 3 + 4 + 30);
    expect(out.bySphere).toEqual([{ id: "s1", title: "Здоровье", color: "#4CC38A", minutes: 30 }]);
    expect(out.orphans.map((o) => [o.taskId, o.reason])).toEqual([
      ["deleted", "удалено"],
      ["moved", "перенесено"],
      ["cancel", "отменено"],
      ["nodate", "без даты"],
      ["ghost", "удалено"],
      ["frozen", "проект неактивен"],
    ]);
  });
});

describe("group counter vs itemDoneOn (P5.12 / #200)", () => {
  function habit(extra: Partial<BoardHabit> & { id: string }): BoardHabit {
    return {
      itemKind: "habit",
      title: "Привычка " + extra.id,
      habitKind: "yesno",
      dir: "build",
      goal: 1,
      unit: "",
      step: null,
      weekdays: [0, 1, 2, 3, 4, 5, 6],
      dayPart: "any",
      color: "#7B5CFA",
      order: 1,
      nowDay: null,
      projectId: null,
      archived: false,
      deletedAt: null,
      createdAt: "2026-12-01T00:00:00.000Z",
      sphereIds: [],
      ...extra,
    };
  }

  const sugar = habit({ id: "sugar", title: "Без сладкого", dir: "quit" });
  const water = habit({
    id: "water",
    title: "Вода",
    habitKind: "count",
    goal: 8,
    step: 1,
  });
  const waterMark: HabitMarkRecord = {
    id: "water_" + day,
    habitId: "water",
    day,
    value: 3,
    slip: false,
  };
  const slipMark: HabitMarkRecord = {
    id: "sugar_" + day,
    habitId: "sugar",
    day,
    value: 1,
    slip: true,
  };

  test("quit habit without slip counts as done in group counter, not itemDoneOn", () => {
    const marks = [waterMark];
    expect(itemDoneForCount(sugar, day, marks)).toBe(true);
    expect(itemDoneOn(sugar, day, marks)).toBe(false);
    expect(itemDoneForCount(water, day, marks)).toBe(false);
    // Prototype habit count label "Любое время 1/2" (any-time part, one of two).
    const items = [sugar, water];
    expect(items.filter((t) => itemDoneForCount(t, day, marks)).length).toBe(1);
  });

  test("quit habit with slip counts as 0/2 in group counter", () => {
    const marks = [waterMark, slipMark];
    expect(itemDoneForCount(sugar, day, marks)).toBe(false);
    const items = [sugar, water];
    expect(items.filter((t) => itemDoneForCount(t, day, marks)).length).toBe(0);
  });
});

describe("series card in Project and Inbox (#334)", () => {
  const series = task({
    id: "r",
    date: "2026-12-01",
    repeat: { unit: "day", every: 1 },
    repeatDone: ["2026-12-01"],
  });

  test("card date is today's occurrence while status keeps series status", () => {
    const card = listCard(series, day);
    expect([card.date, card.repeatDay, card.repeatStart, card.status]).toEqual([
      day,
      day,
      "2026-12-01",
      "open",
    ]);
    expect(cardDone(card)).toBe(false);
  });

  test("when today's occurrence is marked done, card shows strikethrough while series stays open", () => {
    const card = listCard({ ...series, repeatDone: [day] }, day);
    expect(cardDone(card)).toBe(true);
    expect(card.status).toBe("open");
  });

  test("single task and finished series stay unchanged", () => {
    const one = task({ id: "o" });
    expect(listCard(one, day)).toBe(one);
    const over = { ...series, status: "done" };
    expect(listCard(over, day)).toBe(over);
    expect(cardDone(over)).toBe(true);
  });
});
