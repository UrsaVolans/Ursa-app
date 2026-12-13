// Скачать → стереть → загрузить на выдуманных данных. Всё идёт в транзакции и откатывается,
// рабочая база не меняется. Тест не зависит от того, что лежит в базе (в CI она пустая):
// сначала он сам стирает данные внутри транзакции и вставляет свои выдуманные.
// Нужен Postgres и DATABASE_URL.
import { describe, expect, test } from "bun:test";
import { appDb } from "~/db/client";
import { applyPlan, loadSnapshot, summarize, wipeData } from "./snapshot";
import { type SnapshotFile, planImport } from "~/lib/snapshot";

const hasDb = !!process.env.DATABASE_URL;

const T = "2026-12-08T10:00:00.000Z";
const stamps = { createdAt: T, updatedAt: T, deletedAt: null };

/** Выдуманные данные в формате файла «Скачать всё»: две сферы, проект, два дела, время за месяц. */
const FIXTURE: SnapshotFile = {
  app: "Ursa App",
  schemaVersion: 1,
  exportedAt: T,
  settings: null,
  data: {
    spheres: [
      {
        id: "fx-sphere-1",
        title: "Выдуманный дом",
        color: "#F08A3C",
        icon: "home",
        rating: 7,
        ratedAt: "2026-12-13T10:00:00.000Z",
        ...stamps,
      },
      {
        id: "fx-sphere-2",
        title: "Выдуманный отдых",
        color: "#4CC38A",
        icon: "smile",
        // Оценка вне 1–10 не попадает в базу — пусто
        rating: 12,
        ...stamps,
      },
    ],
    projects: [
      {
        id: "fx-project-1",
        title: "Выдуманный огород",
        status: "active",
        sphereIds: ["fx-sphere-2", "fx-sphere-1"],
        ...stamps,
      },
    ],
    tasks: [
      {
        id: "fx-task-1",
        title: "Выдуманная прополка",
        note: "заметка",
        projectId: "fx-project-1",
        date: "2026-12-08",
        dayPart: "morning",
        status: "open",
        sphereIds: ["fx-sphere-1"],
        ...stamps,
      },
      { id: "fx-task-2", title: "Дело без сферы", date: null, status: "open", ...stamps },
      {
        id: "fx-task-3",
        title: "Выдуманные витамины",
        date: "2026-12-01",
        status: "open",
        repeat: { unit: "week", every: 1, weekdays: [0, 3], count: 6 },
        repeatDone: ["2026-12-07", "2026-12-03"],
        repeatSkip: ["2026-12-10"],
        ...stamps,
      },
    ],
    timeLogs: [{ id: "2026-12", days: { "2026-12-08": { "fx-task-1": 30 } }, ...stamps }],
    habits: [
      // «Учитывать в балансе» (#151): выключено явно и пусто (старая привычка)
      {
        id: "fx-habit-1",
        title: "Выдуманные таблетки",
        kind: "yesno",
        color: "#4CC38A",
        inBalance: false,
        ...stamps,
      },
      { id: "fx-habit-2", title: "Выдуманная зарядка", kind: "yesno", color: "#F08A3C", ...stamps },
    ],
    // Заметки дня (#48): вторая — с неверным временем, её загрузка пропускает.
    dayLogs: [
      {
        id: "fx-log-1",
        day: "2026-12-08",
        time: "14:32",
        text: "Выдуманная заметка дня",
        ...stamps,
      },
      { id: "fx-log-2", day: "2026-12-08", time: "25:00", text: "Битое время", ...stamps },
    ],
    // Дневник (#158): номер записи — сам день; запись с чужим номером не загружается.
    diary: [
      { id: "2026-12-07", day: "2026-12-07", text: "Выдуманный вечер", fav: true, ...stamps },
      { id: "fx-diary-bad", day: "2026-12-06", text: "Чужой номер", ...stamps },
    ],
  },
};

function ids(snap: Awaited<ReturnType<typeof loadSnapshot>>, coll: string): string[] {
  const rows = snap.data[coll as keyof typeof snap.data] ?? [];
  return rows.map((r) => r.id).sort();
}

describe.skipIf(!hasDb)("скачать, стереть, загрузить", () => {
  test("выдуманные данные возвращаются целиком, база после теста та же", async () => {
    const db = appDb();
    await expect(
      db.transaction(async (tx) => {
        // Чистый лист внутри транзакции, потом — выдуманные данные.
        await wipeData(tx);
        const seeded = planImport(FIXTURE, {});
        await applyPlan(tx, seeded.items, new Date("2026-12-08T12:00:00.000Z"));

        const before = await loadSnapshot(tx, new Date("2026-12-08T12:00:00.000Z"));
        const summaryBefore = await summarize(tx);
        expect(summaryBefore.records).toBeGreaterThan(0);
        expect(ids(before, "spheres")).toEqual(["fx-sphere-1", "fx-sphere-2"]);
        expect(ids(before, "tasks")).toEqual(["fx-task-1", "fx-task-2", "fx-task-3"]);
        expect(ids(before, "dayLogs")).toEqual(["fx-log-1"]);

        await wipeData(tx);
        const empty = await summarize(tx);
        expect(empty.records).toBe(0);
        // Настройки стирание не трогает
        expect(empty.lastExportAt).toBe(summaryBefore.lastExportAt);

        const plan = planImport(before, {});
        const done = await applyPlan(tx, plan.items, new Date("2026-12-08T12:00:00.000Z"));
        expect(done).toBe(plan.items.length);

        const after = await loadSnapshot(tx, new Date("2026-12-08T12:00:00.000Z"));
        for (const coll of [
          "spheres",
          "projects",
          "milestones",
          "tasks",
          "habits",
          "habitMarks",
          "projectNotes",
          "dayLogs",
          "timeLogs",
          "diary",
        ] as const) {
          expect(ids(after, coll)).toEqual(ids(before, coll));
        }
        const garden = after.data.projects?.find((p) => p.id === "fx-project-1");
        expect(garden?.title).toBe("Выдуманный огород");
        expect(garden?.sphereIds).toEqual(["fx-sphere-2", "fx-sphere-1"]);
        const task = after.data.tasks?.find((t) => t.id === "fx-task-1");
        expect(task?.sphereIds).toEqual(["fx-sphere-1"]);
        expect(task?.projectId).toBe("fx-project-1");
        // Повтор (#84) возвращается целиком; разы — по порядку.
        expect(after.data.tasks?.find((t) => t.id === "fx-task-3")).toMatchObject({
          repeat: { unit: "week", every: 1, weekdays: [0, 3], count: 6 },
          repeatDone: ["2026-12-03", "2026-12-07"],
          repeatSkip: ["2026-12-10"],
        });
        expect(after.data.tasks?.find((t) => t.id === "fx-task-1")).toMatchObject({
          repeat: null,
          repeatDone: [],
        });
        // Дневник (#158): запись дня возвращается целиком, с чужим номером — не загрузилась.
        expect(ids(after, "diary")).toEqual(["2026-12-07"]);
        expect(after.data.diary?.[0]).toMatchObject({
          day: "2026-12-07",
          text: "Выдуманный вечер",
          fav: true,
          mood: null,
          photoId: null,
        });
        // «Учитывать в балансе» (#151): выключенное остаётся выключенным, пустое — пустым.
        expect(after.data.habits?.find((h) => h.id === "fx-habit-1")?.inBalance).toBe(false);
        expect(after.data.habits?.find((h) => h.id === "fx-habit-2")?.inBalance).toBeNull();
        expect(after.data.dayLogs?.find((l) => l.id === "fx-log-1")).toMatchObject({
          day: "2026-12-08",
          time: "14:32",
          text: "Выдуманная заметка дня",
        });
        expect(
          after.data.timeLogs?.find((m) => m.id === before.data.timeLogs?.[0]?.id)?.days,
        ).toEqual(before.data.timeLogs?.[0]?.days);
        expect((await summarize(tx)).records).toBe(summaryBefore.records);

        throw new Error("rollback");
      }),
    ).rejects.toThrow("rollback");
  });

  test("битые записи пропускаются, остальное загружается (#326)", async () => {
    const db = appDb();
    const broken: SnapshotFile = {
      ...FIXTURE,
      data: {
        ...FIXTURE.data,
        tasks: [
          ...(FIXTURE.data.tasks ?? []),
          // Оценка и перенос вне границ колонки — не роняют загрузку, а обнуляются.
          {
            id: "fx-task-big",
            title: "Выдуманное большое",
            status: "done",
            rating: 40000,
            carriedCount: 1e12,
            ...stamps,
          },
        ],
        projects: [
          ...(FIXTURE.data.projects ?? []),
          { id: "fx-project-year", title: "Выдуманный год", year: 1e12, ...stamps },
        ],
        // Несуществующий день — пропускается, настоящий остаётся.
        timeLogs: [
          {
            id: "2026-02",
            days: { "2026-02-30": { "fx-task-1": 15 }, "2026-02-27": { "fx-task-1": 20 } },
            ...stamps,
          },
        ],
        // Вторая отметка на тот же день той же привычки — нарушает уникальный индекс.
        habitMarks: [
          { id: "fx-mark-1", habitId: "fx-habit-1", day: "2026-12-08", value: 1, ...stamps },
          { id: "fx-mark-2", habitId: "fx-habit-1", day: "2026-12-08", value: 1, ...stamps },
          { id: "fx-mark-3", habitId: "fx-habit-2", day: "2026-12-08", value: 1, ...stamps },
        ],
      },
    };
    await expect(
      db.transaction(async (tx) => {
        await wipeData(tx);
        const plan = planImport(broken, {});
        const done = await applyPlan(tx, plan.items, new Date("2026-12-08T12:00:00.000Z"));
        // Пропущены конфликтующая отметка и две битые записи из FIXTURE (заметка дня, дневник).
        expect(done).toBe(plan.items.length - 3);

        const after = await loadSnapshot(tx, new Date("2026-12-08T12:00:00.000Z"));
        expect(ids(after, "tasks")).toContain("fx-task-big");
        expect(after.data.tasks?.find((t) => t.id === "fx-task-big")).toMatchObject({
          rating: null,
          carriedCount: 0,
        });
        expect(after.data.projects?.find((p) => p.id === "fx-project-year")?.year).toBeNull();
        expect(ids(after, "habitMarks")).toEqual(["fx-mark-1", "fx-mark-3"]);
        expect(after.data.timeLogs?.find((m) => m.id === "2026-02")?.days).toEqual({
          "2026-02-27": { "fx-task-1": 20 },
        });
        expect(ids(after, "spheres")).toEqual(["fx-sphere-1", "fx-sphere-2"]);
        const sp = (id: string) => after.data.spheres?.find((r) => r.id === id);
        expect(sp("fx-sphere-1")?.rating).toBe(7);
        expect(sp("fx-sphere-1")?.ratedAt).toBe("2026-12-13T10:00:00.000Z");
        expect(sp("fx-sphere-2")?.rating).toBeNull();

        throw new Error("rollback");
      }),
    ).rejects.toThrow("rollback");
  });
});
