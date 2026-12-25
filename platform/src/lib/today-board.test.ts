import { describe, expect, test } from "bun:test";
import {
  dayTotal,
  dropPatch,
  cardDone,
  isNow,
  listCard,
  prepareGroups,
  rowCaption,
  tasksForDay,
  type BoardProject,
  type BoardSphere,
  type BoardTask,
  type TimeEntry,
} from "./today-board";

const day = "2026-12-08";
const projects: BoardProject[] = [
  {
    id: "p1",
    title: "Сад",
    status: "active",
    deletedAt: null,
    icon: "sprout",
    order: 1,
    color: "#F08A3C",
  },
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
    const on = (d: string) => tasksForDay([daily], projectMap, d);
    // Past occurrence is done or still open; today is open.
    expect(on("2026-12-07")[0]).toMatchObject({ date: "2026-12-07", status: "done" });
    expect(on("2026-12-06")[0]).toMatchObject({ date: "2026-12-06", status: "open" });
    expect(on(day)[0]).toMatchObject({ date: day, status: "open", repeatDay: day });
    // Skipped occurrence hides on its day; nothing before series start.
    expect(on("2026-12-09")).toEqual([]);
    expect(on("2026-11-30")).toEqual([]);
    // Series overall status is ignored: occurrences follow repeatDone marks.
    expect(tasksForDay([{ ...daily, status: "done" }], projectMap, day)).toHaveLength(1);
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

  test("day parts and order; an unknown part counts as Any time", () => {
    const groups = prepareGroups(
      "parts",
      [
        task({ id: "e1", dayPart: "evening", order: 2 }),
        task({ id: "m1", dayPart: "morning", order: 1 }),
        task({ id: "a1", dayPart: "", order: 1 }),
        task({ id: "e0", dayPart: "evening", order: 1 }),
      ],
      day,
      spheres,
      projectMap,
    );
    expect(groups.map((g) => [g.key, g.title, g.items.map((t) => t.id)])).toEqual([
      ["morning", "Morning", ["m1"]],
      ["day", "Day", []],
      ["evening", "Evening", ["e0", "e1"]],
      ["any", "Any time", ["a1"]],
    ]);
  });
});

describe("groupings P5.6", () => {
  test("by spheres: order and color of the spheres, No sphere always last", () => {
    const groups = prepareGroups(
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
    expect(groups.map((g) => [g.key, g.title, g.dot, g.items.map((t) => t.id)])).toEqual([
      ["s1", "Здоровье", "#4CC38A", ["b"]],
      ["s2", "Дом", "#F08A3C", ["a"]],
      ["none", "No sphere", undefined, ["c"]],
    ]);
  });

  test("by projects: No project always last", () => {
    const groups = prepareGroups(
      "projects",
      [task({ id: "a", projectId: "p1" }), task({ id: "b" }), task({ id: "c", projectId: "gone" })],
      day,
      spheres,
      projectMap,
    );
    expect(groups.map((g) => [g.key, g.title, g.dot, g.items.map((t) => t.id)])).toEqual([
      ["p1", "Сад", "#F08A3C", ["a"]],
      ["none", "No project", undefined, ["b", "c"]],
    ]);
  });

  test("Now / Later: a completed task stays where it was", () => {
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
    );
    expect(groups.map((g) => [g.key, g.items.map((t) => t.id)])).toEqual([
      ["now", ["now-done", "now1"]],
      ["later", ["later1", "later2"]],
    ]);
  });

  test("caption: project, else sphere; the other one in its own grouping; then the part of day", () => {
    const both = task({ id: "t", sphereIds: ["s1", "s2"], projectId: "p1", dayPart: "any" });
    const cap = (mode: Parameters<typeof rowCaption>[1], t = both) =>
      rowCaption(t, mode, spheres, projectMap);
    expect(cap("parts")).toEqual({ color: "#4CC38A", name: "Сад", part: "" });
    expect(cap("now")).toEqual({ color: "#4CC38A", name: "Сад", part: "Any time" });
    expect(cap("projects")).toEqual({ color: "#4CC38A", name: "Здоровье", part: "Any time" });
    expect(cap("spheres")).toEqual({ color: "#F08A3C", name: "Сад", part: "Any time" });
    const home = task({ id: "h", sphereIds: ["s2"] });
    expect(cap("parts", home)).toEqual({ color: "#F08A3C", name: "Дом", part: "" });
    expect(cap("spheres", home)).toEqual({ color: null, name: "", part: "Morning" });
    expect(cap("parts", task({ id: "n" }))).toEqual({ color: null, name: "", part: "" });
  });

  test("caption: a time stands in the place of the part, in every grouping (#665)", () => {
    const visit = task({ id: "v", sphereIds: ["s2"], dayPart: "day", time: "14:30" });
    for (const mode of ["parts", "projects", "spheres", "now"] as const)
      expect(rowCaption(visit, mode, spheres, projectMap).part).toBe("14:30");
  });

  test("dropPatch: another part of the day clears the time, the same one keeps it (#665)", () => {
    const visit = task({ id: "v", dayPart: "day", time: "14:30" });
    expect(dropPatch("parts", "morning", "day", visit, day)).toEqual({
      dayPart: "morning",
      time: null,
    });
    expect(dropPatch("parts", "day", "day", visit, day)).toEqual({ dayPart: "day" });
    expect(dropPatch("now", "now", "later", { ...visit, date: day }, day)).toEqual({ nowDay: day });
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
      ["deleted", "deleted"],
      ["moved", "moved"],
      ["cancel", "cancelled"],
      ["nodate", "no date"],
      ["ghost", "deleted"],
      ["frozen", "project inactive"],
    ]);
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
