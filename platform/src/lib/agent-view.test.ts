import { describe, expect, test } from "bun:test";
import {
  type AgentData,
  dayView,
  inboxView,
  projectView,
  searchTasks,
  spheresView,
  taskView,
} from "./agent-view";

// Всё выдуманное. Лишние поля записей тестам не нужны, поэтому приводим типы.
const at = new Date("2026-12-01T10:00:00Z");
const base = { createdAt: at, updatedAt: at, deletedAt: null };

function task(id: string, extra: Record<string, unknown> = {}) {
  return {
    ...base,
    id,
    title: id,
    note: "",
    projectId: null,
    date: "2026-12-10",
    dayPart: "any",
    order: null,
    status: "open",
    carriedCount: 0,
    nowDay: null,
    ...extra,
  };
}

function project(id: string, extra: Record<string, unknown> = {}) {
  return {
    ...base,
    id,
    title: id,
    vision: "",
    cover: "data:image/png;base64,SECRETPICTURE",
    year: 2026,
    deadline: null,
    status: "active",
    nextTaskId: null,
    links: [],
    order: null,
    sphereIds: [],
    ...extra,
  };
}

const data = {
  tasks: [
    task("вечером", { dayPart: "evening" }),
    task("утром", { dayPart: "morning" }),
    task("удалено", { deletedAt: at }),
    task("убрано позже", { deletedAt: new Date("2026-12-05T10:00:00Z"), date: null }),
    task("отменено", { status: "cancelled" }),
    task("из замороженного", { projectId: "замороженный" }),
    task("без даты", { date: null }),
    task("в проекте", { projectId: "сад", date: "2026-12-11", note: "купить семена" }),
    task("зарядка", {
      date: "2026-12-01",
      dayPart: "any",
      repeat: { unit: "day", every: 1, count: 30 },
      repeatDone: ["2026-12-10"],
    }),
  ],
  projects: [project("сад"), project("замороженный", { status: "frozen" })],
  habits: [
    {
      ...base,
      id: "вода",
      title: "вода",
      kind: "count",
      dir: "build",
      goal: 3,
      unit: "стакана",
      weekdays: [0, 1, 2, 3, 4, 5, 6],
      dayPart: "any",
      projectId: null,
      archived: false,
      startDate: "2026-12-01",
      endDate: null,
      sphereIds: ["здоровье"],
    },
  ],
  habitMarks: [{ ...base, id: "вода_2026-12-10", habitId: "вода", day: "2026-12-10", value: 3 }],
  spheres: [
    { ...base, id: "здоровье", title: "Здоровье", includes: "сон", vision: "", order: 1 },
    { ...base, id: "старая", title: "Старая", includes: "", vision: "", order: 2, archived: true },
  ],
  milestones: [
    { ...base, id: "м1", projectId: "сад", title: "посадить", order: 1, achieved: null },
  ],
  notes: [
    { ...base, id: "з1", projectId: "сад", date: "2026-12-09", text: "взошло", photoId: "ф1" },
  ],
  taskSpheres: [{ taskId: "утром", sphereId: "здоровье", position: 0 }],
  timeEntries: [{ taskId: "в проекте", day: "2026-12-09", minutes: 45, deletedAt: null }],
} as unknown as AgentData;

describe("что видит агент", () => {
  test("день: те же дела, что на «Сегодня», по частям дня, и привычки с отметками", () => {
    const view = dayView(data, "2026-12-10", "2026-12-10");
    expect(view.isToday).toBe(true);
    expect(view.tasks.map((t) => t.title)).toEqual(["утром", "вечером", "зарядка"]);
    expect(view.tasks[0]).toMatchObject({ part: "Утро", spheres: ["Здоровье"] });
    expect(view.habits).toEqual([
      expect.objectContaining({ title: "вода", done: true, value: 3, goal: 3 }),
    ]);
  });

  test("дело с повтором (#84): в каждый день своим разом, с подписью повтора", () => {
    const on = (d: string) =>
      dayView(data, d, "2026-12-10").tasks.find((t) => t.title === "зарядка");
    expect(on("2026-12-10")).toMatchObject({
      date: "2026-12-10",
      status: "done",
      repeat: "Каждый день · 30 раз",
    });
    expect(on("2026-12-12")).toMatchObject({ date: "2026-12-12", status: "open" });
    expect(on("2026-11-30")).toBeUndefined();
  });

  test("входящие и «когда-нибудь»", () => {
    const view = inboxView(data);
    expect(view.someday.map((t) => t.title)).toEqual(["без даты"]);
    expect(view.inbox.map((t) => t.title)).toContain("вечером");
    // со сферой — уже не во входящих
    expect(view.inbox.map((t) => t.title)).not.toContain("утром");
  });

  test("поиск по заметке и по периоду; отменённые — только если спросить", () => {
    expect(searchTasks(data, { query: "СЕМЕНА" }).tasks.map((t) => t.title)).toEqual(["в проекте"]);
    expect(searchTasks(data, { from: "2026-12-11", to: "2026-12-11" }).total).toBe(1);
    expect(searchTasks(data, {}).tasks.map((t) => t.title)).not.toContain("отменено");
    expect(searchTasks(data, { status: "cancelled" }).total).toBe(1);
  });

  test("архив (#272): обычное чтение его не видит, поиск с archived — только его", () => {
    const shown = [
      ...dayView(data, "2026-12-10", "2026-12-10").tasks,
      ...inboxView(data).inbox,
      ...inboxView(data).someday,
      ...searchTasks(data, {}).tasks,
    ].map((t) => t.title);
    expect(shown).not.toContain("удалено");
    expect(shown).not.toContain("убрано позже");

    const archive = searchTasks(data, { archived: true });
    // Сначала то, что убрали последним.
    expect(archive.tasks.map((t) => t.title)).toEqual(["убрано позже", "удалено"]);
    expect(archive.tasks[0]!.archivedAt).toBe("2026-12-05T10:00:00.000Z");
    expect(searchTasks(data, { archived: true, query: "позже" }).total).toBe(1);
    expect(searchTasks(data, {}).tasks.every((t) => t.archivedAt === undefined)).toBe(true);
  });

  test("одно дело: живое — как есть, из архива — только если попросить", () => {
    expect(taskView(data, "утром")).toMatchObject({ title: "утром", spheres: ["Здоровье"] });
    expect(taskView(data, "удалено")).toBeNull();
    expect(taskView(data, "удалено", { archived: true })?.archivedAt).toBe(at.toISOString());
    expect(taskView(data, "утром", { archived: true })).toBeNull();
  });

  test("проект целиком — без картинок", () => {
    const view = projectView(data, "сад")!;
    expect(view).toMatchObject({ title: "сад", openTasks: 1, minutesSpent: 45 });
    expect(view.milestones.map((m) => m.title)).toEqual(["посадить"]);
    expect(view.notes).toEqual([{ date: "2026-12-09", text: "взошло", hasPhoto: true }]);
    expect(JSON.stringify(view)).not.toContain("SECRETPICTURE");
    expect(projectView(data, "нет такого")).toBeNull();
  });

  test("сферы — без архивных", () => {
    expect(spheresView(data).spheres.map((s) => s.title)).toEqual(["Здоровье"]);
  });
});
