import { describe, expect, test } from "bun:test";
import { collections, recordId } from "./collections";
import { errorCode } from "./use-data";
import { isNewer } from "~/server/records";

const sphere = collections.spheres.record;
const settings = collections.settings.record;
const project = collections.projects.record;
const good = { id: "test-sphere-1", title: "Выдуманная сфера", color: "#7B5CFA", icon: "star" };
const goodProject = {
  id: "test-project-1",
  title: "Выдуманный проект",
  year: 2026,
  status: "active" as const,
  sphereIds: ["test-sphere-1"],
  links: [{ url: "https://example.com", title: "Example" }],
};

describe("sphere record validation", () => {
  test("valid record passes", () => {
    expect(sphere.parse(good)).toMatchObject(good);
    expect(sphere.parse({ ...good, title: "  С пробелами  " }).title).toBe("С пробелами");
  });

  test("invalid fields are rejected", () => {
    expect(sphere.safeParse({ ...good, title: "   " }).success).toBe(false);
    expect(sphere.safeParse({ ...good, title: 5 }).success).toBe(false);
    expect(sphere.safeParse({ ...good, color: undefined }).success).toBe(false);
    expect(sphere.safeParse({ ...good, archived: "да" }).success).toBe(false);
    expect(sphere.safeParse({ ...good, order: Number.NaN }).success).toBe(false);
  });

  test("extra fields and server fields are rejected", () => {
    expect(sphere.safeParse({ ...good, hack: 1 }).success).toBe(false);
    expect(sphere.safeParse({ ...good, updatedAt: new Date() }).success).toBe(false);
    expect(sphere.safeParse({ ...good, deletedAt: null }).success).toBe(false);
  });

  test("record id follows prototype format", () => {
    expect(recordId.safeParse("2f1c-AB_x.y~z:1@2+3").success).toBe(true);
    for (const bad of ["", "..", ".", "a/b", "a b", "x".repeat(121)]) {
      expect(recordId.safeParse(bad).success).toBe(false);
    }
  });
});

describe("settings record validation", () => {
  test("can save spheresSetup alone", () => {
    expect(settings.parse({ id: "main", spheresSetup: true })).toMatchObject({
      id: "main",
      spheresSetup: true,
    });
  });

  test("Wave 1 themes and legacy A–D allowed; invalid theme rejected", () => {
    expect(settings.safeParse({ id: "main", theme: "frosted" }).success).toBe(true);
    expect(settings.safeParse({ id: "main", theme: "atlas" }).success).toBe(true);
    expect(settings.safeParse({ id: "main", theme: "D" }).success).toBe(true);
    expect(settings.safeParse({ id: "main", theme: "E" }).success).toBe(false);
  });
});

describe("project record validation", () => {
  test("valid record passes with spheres in sphereIds", () => {
    expect(project.parse(goodProject)).toMatchObject({
      id: "test-project-1",
      title: "Выдуманный проект",
      sphereIds: ["test-sphere-1"],
    });
    expect(project.parse({ ...goodProject, title: "  Имя  " }).title).toBe("Имя");
  });

  test("empty title and extra fields are rejected", () => {
    expect(project.safeParse({ ...goodProject, title: "   " }).success).toBe(false);
    expect(project.safeParse({ ...goodProject, hack: 1 }).success).toBe(false);
    expect(project.safeParse({ ...goodProject, updatedAt: new Date() }).success).toBe(false);
  });

  test("status and links", () => {
    expect(project.safeParse({ ...goodProject, status: "frozen" }).success).toBe(true);
    expect(project.safeParse({ ...goodProject, status: "paused" }).success).toBe(false);
    expect(
      project.safeParse({ ...goodProject, links: [{ url: "x", title: "t", extra: 1 }] }).success,
    ).toBe(false);
  });
});

describe("task record validation", () => {
  const task = collections.tasks.record;

  test("task: a time stays only with a date and inside its part of the day (#665)", () => {
    const visit = { id: "x", title: "Fictitious visit", date: "2026-12-18", dayPart: "day" };
    expect(task.parse({ ...visit, time: "14:30" }).time).toBe("14:30");
    expect(task.parse({ ...visit, dayPart: "evening", time: "14:30" }).time).toBeNull();
    expect(task.parse({ ...visit, date: null, time: "14:30" }).time).toBeNull();
    expect(task.safeParse({ ...visit, time: "25:00" }).success).toBe(false);
  });

  test("task: status and day part", () => {
    expect(
      task.parse({
        id: "seed-task-x",
        title: "Выдуманное дело",
        dayPart: "morning",
        status: "done",
      }),
    ).toMatchObject({ id: "seed-task-x", status: "done", dayPart: "morning" });
    expect(task.safeParse({ id: "x", title: "а", dayPart: "night" }).success).toBe(false);
    expect(task.safeParse({ id: "x", title: "а", status: "waiting" }).success).toBe(false);
  });

  test("repeating task (#84): rule, repeatDone, and repeatSkip", () => {
    const ok = {
      id: "x",
      title: "Выдуманные лекарства",
      date: "2026-12-07",
      repeat: { unit: "day", every: 1, count: 21 },
      repeatDone: ["2026-12-07"],
      repeatSkip: [],
    };
    expect(task.parse(ok)).toMatchObject({ repeat: { unit: "day", count: 21 } });
    expect(task.parse({ ...ok, repeat: null }).repeat).toBeNull();
    const bad = (repeat: unknown) => task.safeParse({ ...ok, repeat }).success;
    expect(bad({ unit: "hour", every: 1 })).toBe(false);
    expect(bad({ unit: "day", every: 0 })).toBe(false);
    expect(bad({ unit: "week", every: 1, weekdays: [7] })).toBe(false);
    expect(bad({ unit: "day", every: 1, extra: true })).toBe(false);
    expect(task.safeParse({ ...ok, repeatDone: ["завтра"] }).success).toBe(false);
  });
});

describe("habit record validation", () => {
  const habit = collections.habits.record;
  const mark = collections.habitMarks.record;
  const good = {
    id: "test-habit-1",
    title: "Выдуманная вода",
    kind: "count" as const,
    dir: "build" as const,
    goal: 8,
    color: "#4CC38A",
    weekdays: [0, 1, 2, 3, 4],
    sphereIds: ["test-sphere-1"],
  };

  test("habit passes with sphereIds", () => {
    expect(habit.parse(good)).toMatchObject({
      id: "test-habit-1",
      kind: "count",
      sphereIds: ["test-sphere-1"],
    });
    expect(habit.safeParse({ ...good, kind: "timer" }).success).toBe(false);
    expect(habit.safeParse({ ...good, weekdays: [] }).success).toBe(false);
  });

  test("inBalance (#151): true, false, or null", () => {
    expect(habit.parse({ ...good, inBalance: false }).inBalance).toBe(false);
    expect(habit.parse({ ...good, inBalance: true }).inBalance).toBe(true);
    expect(habit.parse({ ...good, inBalance: null }).inBalance).toBeNull();
    expect(habit.parse(good).inBalance).toBeUndefined();
    expect(habit.safeParse({ ...good, inBalance: "нет" }).success).toBe(false);
  });

  test("habit mark", () => {
    expect(
      mark.parse({
        id: "test-habit-1_2026-12-08",
        habitId: "test-habit-1",
        day: "2026-12-08",
        value: 3,
        slip: false,
      }),
    ).toMatchObject({ value: 3, slip: false });
    expect(
      mark.safeParse({
        id: "x",
        habitId: "test-habit-1",
        day: "08-12-2026",
      }).success,
    ).toBe(false);
  });
});

describe("idea validation (#625)", () => {
  const idea = collections.ideas.record;
  const ok = { id: "fx-idea", day: "2026-12-10", text: "Fictitious idea" };
  test("day and text are enough; what it became is one of the known kinds", () => {
    expect(idea.safeParse(ok).success).toBe(true);
    expect(idea.safeParse({ ...ok, grownKind: "project", grownId: "p1" }).success).toBe(true);
    expect(idea.safeParse({ ...ok, grownKind: "trip", grownId: "p1" }).success).toBe(false);
  });
  test("empty text and extra fields are rejected", () => {
    expect(idea.safeParse({ ...ok, text: "  " }).success).toBe(false);
    expect(idea.safeParse({ ...ok, tags: ["gift"] }).success).toBe(false);
  });
});

describe("day note validation (#48)", () => {
  const log = collections.dayLogs.record;
  const ok = { id: "fx-log", day: "2026-12-10", time: "14:32", text: "Выдуманная заметка" };
  test("day, HH:MM time, and text are accepted", () => {
    expect(log.safeParse(ok).success).toBe(true);
    expect(log.safeParse({ ...ok, time: "00:05" }).success).toBe(true);
  });
  test("invalid time, empty text, and extra fields are rejected", () => {
    expect(log.safeParse({ ...ok, time: "24:00" }).success).toBe(false);
    expect(log.safeParse({ ...ok, time: "9:05" }).success).toBe(false);
    expect(log.safeParse({ ...ok, text: "   " }).success).toBe(false);
    expect(log.safeParse({ ...ok, projectId: "p" }).success).toBe(false);
  });
});

describe("diary entry validation (#158)", () => {
  const diary = collections.diary.record;
  const good = { id: "2026-12-08", day: "2026-12-08", text: "Выдуманный день", fav: true };

  test("valid entry passes; text can be empty, mood and photoId can be null", () => {
    expect(diary.parse(good)).toMatchObject(good);
    expect(diary.parse({ ...good, text: "" }).text).toBe("");
    expect(diary.parse({ ...good, mood: null, photoId: null })).toMatchObject({ mood: null });
    expect(diary.parse({ ...good, mood: 5 }).mood).toBe(5);
  });

  test("record id equals its day; invalid fields rejected", () => {
    expect(diary.safeParse({ ...good, id: "2026-12-09" }).success).toBe(false);
    expect(diary.safeParse({ ...good, id: "test-1", day: "test-1" }).success).toBe(false);
    expect(diary.safeParse({ ...good, mood: 0 }).success).toBe(false);
    expect(diary.safeParse({ ...good, mood: 6 }).success).toBe(false);
    expect(diary.safeParse({ ...good, fav: "да" }).success).toBe(false);
    expect(diary.safeParse({ ...good, deletedAt: null }).success).toBe(false);
  });
});

describe("updatedAt conflict check", () => {
  const t = new Date("2026-12-06T10:00:00.000Z");
  test("newer timestamp on server triggers conflict", () => {
    expect(isNewer(new Date(t.getTime() + 1), t)).toBe(true);
    expect(isNewer(t, t)).toBe(false);
    expect(isNewer(t, new Date(t.getTime() + 1))).toBe(false);
  });
  test("record unseen by client triggers conflict", () => {
    expect(isNewer(t, null)).toBe(true);
    expect(isNewer(t, new Date(0))).toBe(true);
  });
});

describe("toast error code formatting", () => {
  test("network, timeout, and server status code", () => {
    expect(errorCode(new TypeError("Load failed"))).toBe("network");
    expect(errorCode(new DOMException("t", "TimeoutError"))).toBe("timeout");
    expect(errorCode({ code: "quota_exceeded" })).toBe("quota_exceeded");
    expect(errorCode(new Error("boom"))).toBe("boom");
  });
});
