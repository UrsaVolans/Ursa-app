import { describe, expect, test } from "bun:test";
import { collections, recordId } from "./collections";
import { errorCode } from "./use-data";
import { isNewer } from "~/server/records";

const sphere = collections.spheres.record;
const settings = collections.settings.record;
const good = { id: "test-sphere-1", title: "Выдуманная сфера", color: "#7B5CFA", icon: "star" };

describe("проверка записи сферы", () => {
  test("правильная запись проходит", () => {
    expect(sphere.parse(good)).toMatchObject(good);
    expect(sphere.parse({ ...good, title: "  С пробелами  " }).title).toBe("С пробелами");
  });

  test("неверные поля — отказ", () => {
    expect(sphere.safeParse({ ...good, title: "   " }).success).toBe(false);
    expect(sphere.safeParse({ ...good, title: 5 }).success).toBe(false);
    expect(sphere.safeParse({ ...good, color: undefined }).success).toBe(false);
    expect(sphere.safeParse({ ...good, archived: "да" }).success).toBe(false);
    expect(sphere.safeParse({ ...good, order: Number.NaN }).success).toBe(false);
  });

  test("лишние поля и серверные поля — отказ", () => {
    expect(sphere.safeParse({ ...good, hack: 1 }).success).toBe(false);
    expect(sphere.safeParse({ ...good, updatedAt: new Date() }).success).toBe(false);
    expect(sphere.safeParse({ ...good, deletedAt: null }).success).toBe(false);
  });

  test("номер записи — как в прототипе", () => {
    expect(recordId.safeParse("2f1c-AB_x.y~z:1@2+3").success).toBe(true);
    for (const bad of ["", "..", ".", "a/b", "a b", "x".repeat(121)]) {
      expect(recordId.safeParse(bad).success).toBe(false);
    }
  });
});

describe("проверка записи настроек", () => {
  test("можно сохранить только spheresSetup", () => {
    expect(settings.parse({ id: "main", spheresSetup: true })).toMatchObject({
      id: "main",
      spheresSetup: true,
    });
  });

  test("неверная тема — отказ", () => {
    expect(settings.safeParse({ id: "main", theme: "D" }).success).toBe(false);
  });
});

describe("проверка записи дела и проекта", () => {
  const task = collections.tasks.record;
  const project = collections.projects.record;

  test("дело: статус и часть дня", () => {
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

  test("проект: статус", () => {
    expect(project.parse({ id: "p1", title: "Сад", status: "active" })).toMatchObject({
      id: "p1",
      status: "active",
    });
    expect(project.safeParse({ id: "p1", title: "Сад", status: "paused" }).success).toBe(false);
  });
});

describe("сверка «изменено»", () => {
  const t = new Date("2026-12-06T10:00:00.000Z");
  test("на сервере новее — конфликт", () => {
    expect(isNewer(new Date(t.getTime() + 1), t)).toBe(true);
    expect(isNewer(t, t)).toBe(false);
    expect(isNewer(t, new Date(t.getTime() + 1))).toBe(false);
  });
  test("экран не видел запись — конфликт", () => {
    expect(isNewer(t, null)).toBe(true);
    expect(isNewer(t, new Date(0))).toBe(true);
  });
});

describe("код ошибки для тоста", () => {
  test("сеть, тайм-аут, код сервера", () => {
    expect(errorCode(new TypeError("Load failed"))).toBe("network");
    expect(errorCode(new DOMException("t", "TimeoutError"))).toBe("timeout");
    expect(errorCode({ code: "quota_exceeded" })).toBe("quota_exceeded");
    expect(errorCode(new Error("boom"))).toBe("boom");
  });
});
