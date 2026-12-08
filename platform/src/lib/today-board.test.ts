import { describe, expect, test } from "bun:test";
import {
  dayTotal,
  partGroups,
  tasksForDay,
  type BoardProject,
  type BoardSphere,
  type BoardTask,
  type TimeEntry,
} from "./today-board";

const day = "2026-12-08";
const projects: BoardProject[] = [
  { id: "p1", title: "Сад", status: "active", deletedAt: null },
  { id: "p-frozen", title: "Стоп", status: "frozen", deletedAt: null },
];
const projectMap = new Map(projects.map((p) => [p.id, p]));
const spheres: BoardSphere[] = [
  { id: "s1", title: "Здоровье", color: "#4CC38A", deletedAt: null },
  { id: "s2", title: "Дом", color: "#F08A3C", deletedAt: null },
];

function task(extra: Partial<BoardTask> & { id: string }): BoardTask {
  return {
    title: "Дело " + extra.id,
    note: "",
    date: day,
    dayPart: "morning",
    status: "open",
    order: 1,
    projectId: null,
    deletedAt: null,
    createdAt: "2026-12-01T00:00:00.000Z",
    sphereIds: [],
    ...extra,
  };
}

describe("список дел дня", () => {
  test("без удалённых, отменённых и неактивного проекта", () => {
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

  test("части дня и порядок", () => {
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

describe("итог дня и #118", () => {
  test("сумма и сферы только у дел в списке дня", () => {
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

  test("время вне списка — бледные строки с причиной", () => {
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
      { taskId: "ghost", day, minutes: 4 }, // записи дела уже нет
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
