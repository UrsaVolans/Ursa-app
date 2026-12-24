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

// Everything here is fictitious. Unused record fields are omitted via casts.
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
    starred: false,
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
  diary: [
    {
      ...base,
      id: "2026-12-10",
      day: "2026-12-10",
      text: "",
      mood: null,
      fav: false,
      photoId: "dp1",
    },
    {
      ...base,
      id: "2026-12-11",
      day: "2026-12-11",
      text: "",
      mood: null,
      fav: false,
      photoId: "dp2",
      deletedAt: at,
    },
  ],
  taskSpheres: [{ taskId: "утром", sphereId: "здоровье", position: 0 }],
  timeEntries: [{ taskId: "в проекте", day: "2026-12-09", minutes: 45, deletedAt: null }],
} as unknown as AgentData;

describe("what the agent sees", () => {
  test("day: same tasks as on Today by day part, plus habits with marks", () => {
    const view = dayView(data, "2026-12-10", "2026-12-10");
    expect(view.isToday).toBe(true);
    expect(view.hasPhoto).toBe(true);
    expect(dayView(data, "2026-12-11", "2026-12-10").hasPhoto).toBeUndefined();
    expect(view.tasks.map((t) => t.title)).toEqual(["утром", "вечером", "зарядка"]);
    expect(view.tasks[0]).toMatchObject({ part: "Morning", spheres: ["Здоровье"] });
    expect(view.habits).toEqual([
      expect.objectContaining({ title: "вода", done: true, value: 3, goal: 3 }),
    ]);
  });

  test("repeating task (#84): appears on each day as an occurrence with repeat label", () => {
    const on = (d: string) =>
      dayView(data, d, "2026-12-10").tasks.find((t) => t.title === "зарядка");
    expect(on("2026-12-10")).toMatchObject({
      date: "2026-12-10",
      status: "done",
      repeat: "Every day · 30 times",
    });
    expect(on("2026-12-12")).toMatchObject({ date: "2026-12-12", status: "open" });
    expect(on("2026-11-30")).toBeUndefined();
  });

  test("inbox and someday", () => {
    const view = inboxView(data);
    expect(view.someday.map((t) => t.title)).toEqual(["без даты"]);
    expect(view.inbox.map((t) => t.title)).toContain("вечером");
    // has a sphere — no longer in inbox
    expect(view.inbox.map((t) => t.title)).not.toContain("утром");
  });

  test("search by note and date range; cancelled only when requested", () => {
    expect(searchTasks(data, { query: "СЕМЕНА" }).tasks.map((t) => t.title)).toEqual(["в проекте"]);
    expect(searchTasks(data, { from: "2026-12-11", to: "2026-12-11" }).total).toBe(1);
    expect(searchTasks(data, {}).tasks.map((t) => t.title)).not.toContain("отменено");
    expect(searchTasks(data, { status: "cancelled" }).total).toBe(1);
  });

  test("archive (#272): excluded from normal reads, returned exclusively with archived", () => {
    const shown = [
      ...dayView(data, "2026-12-10", "2026-12-10").tasks,
      ...inboxView(data).inbox,
      ...inboxView(data).someday,
      ...searchTasks(data, {}).tasks,
    ].map((t) => t.title);
    expect(shown).not.toContain("удалено");
    expect(shown).not.toContain("убрано позже");

    const archive = searchTasks(data, { archived: true });
    // Most recently archived first.
    expect(archive.tasks.map((t) => t.title)).toEqual(["убрано позже", "удалено"]);
    expect(archive.tasks[0]!.archivedAt).toBe("2026-12-05T10:00:00.000Z");
    expect(searchTasks(data, { archived: true, query: "позже" }).total).toBe(1);
    expect(searchTasks(data, {}).tasks.every((t) => t.archivedAt === undefined)).toBe(true);
  });

  test("single task: active as-is, archived only when requested", () => {
    expect(taskView(data, "утром")).toMatchObject({ title: "утром", spheres: ["Здоровье"] });
    expect(taskView(data, "удалено")).toBeNull();
    expect(taskView(data, "удалено", { archived: true })?.archivedAt).toBe(at.toISOString());
    expect(taskView(data, "утром", { archived: true })).toBeNull();
  });

  test("full project without images", () => {
    const view = projectView(data, "сад")!;
    expect(view).toMatchObject({ title: "сад", openTasks: 1, minutesSpent: 45 });
    expect(view.milestones.map((m) => m.title)).toEqual(["посадить"]);
    expect(view.notes).toMatchObject([{ date: "2026-12-09", text: "взошло", hasPhoto: true }]);
    expect(JSON.stringify(view)).not.toContain("SECRETPICTURE");
    // The pinned note and the current stage are marked (#658).
    const picked = projectView(
      {
        ...data,
        projects: data.projects.map((p) => ({
          ...p,
          pinnedNoteId: data.notes.find((n) => n.text === "взошло")!.id,
          currentStageId: data.milestones.find((m) => m.title === "посадить")!.id,
        })),
      },
      "сад",
    )!;
    expect(picked.notes[0]!.pinned).toBe(true);
    expect(picked.milestones[0]!.current).toBe(true);
    expect(projectView(data, "нет такого")).toBeNull();
  });

  test("spheres excluding archived", () => {
    expect(spheresView(data).spheres.map((s) => s.title)).toEqual(["Здоровье"]);
  });
});
