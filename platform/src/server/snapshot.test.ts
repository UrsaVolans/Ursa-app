// Download → erase → upload on fictitious data. Everything runs inside a transaction and rolls back,
// leaving the working database unchanged. The test does not depend on what is in the database (empty in CI):
// it erases data inside the transaction first and inserts its own fictitious data.
// Requires Postgres and DATABASE_URL.
import { describe, expect, test } from "bun:test";
import { appDb } from "~/db/client";
import { applyPlan, loadSnapshot, summarize, wipeData } from "./snapshot";
import { type SnapshotFile, planImport } from "~/lib/snapshot";

const hasDb = !!process.env.DATABASE_URL;

const T = "2026-12-08T10:00:00.000Z";
const stamps = { createdAt: T, updatedAt: T, deletedAt: null };

const OLD_DIARY_TEXT = "Fictitious long evening.\n\n".repeat(1_000);

/** Fictitious data in the "Download everything" format: two spheres, a project, two tasks, monthly time. */
const FIXTURE: SnapshotFile = {
  app: "Ursa App",
  schemaVersion: 1,
  exportedAt: T,
  settings: null,
  data: {
    spheres: [
      { id: "fx-sphere-1", title: "Выдуманный дом", color: "#F08A3C", icon: "home", ...stamps },
      { id: "fx-sphere-2", title: "Выдуманный отдых", color: "#4CC38A", icon: "smile", ...stamps },
    ],
    projects: [
      {
        id: "fx-project-1",
        title: "Выдуманный огород",
        status: "active",
        sphereIds: ["fx-sphere-2", "fx-sphere-1"],
        currentStageId: "fx-stage-2",
        pinnedNoteId: "fx-note-1",
        ...stamps,
      },
      // The stage and the note belong to another project: the import leaves both fields empty.
      {
        id: "fx-project-2",
        title: "Выдуманный шарф",
        currentStageId: "fx-stage-2",
        pinnedNoteId: "fx-note-1",
        ...stamps,
      },
    ],
    milestones: [
      {
        id: "fx-stage-1",
        projectId: "fx-project-1",
        title: "Грядки",
        achieved: "2026-12-05",
        ...stamps,
      },
      { id: "fx-stage-2", projectId: "fx-project-1", title: "Посев", achieved: null, ...stamps },
    ],
    projectNotes: [
      { id: "fx-note-1", projectId: "fx-project-1", date: "2026-12-05", text: "Взошло", ...stamps },
    ],
    tasks: [
      {
        id: "fx-task-1",
        title: "Выдуманная прополка",
        note: "заметка",
        projectId: "fx-project-1",
        date: "2026-12-08",
        dayPart: "morning",
        time: "09:15",
        status: "open",
        sphereIds: ["fx-sphere-1"],
        ...stamps,
      },
      { id: "fx-task-2", title: "Дело без сферы", date: null, status: "open", ...stamps },
      {
        id: "fx-task-3",
        title: "Выдуманные витамины",
        date: "2026-12-01",
        dayPart: "day",
        time: "25:00", // Broken: the task is restored without it (#665)
        status: "open",
        repeat: { unit: "week", every: 1, weekdays: [0, 3], count: 6 },
        repeatDone: ["2026-12-07", "2026-12-03"],
        repeatSkip: ["2026-12-10"],
        ...stamps,
      },
    ],
    timeLogs: [{ id: "2026-12", days: { "2026-12-08": { "fx-task-1": 30 } }, ...stamps }],
    habits: [
      // "Include in balance" (#151): explicitly disabled and empty (legacy habit)
      {
        id: "fx-habit-1",
        pastPlans: [
          {
            until: "2026-12-01",
            kind: "count",
            dir: "build",
            goal: 2,
            unit: "cups",
            weekdays: [0, 1],
          },
        ],
        title: "Выдуманные таблетки",
        kind: "yesno",
        color: "#4CC38A",
        inBalance: false,
        ...stamps,
      },
      { id: "fx-habit-2", title: "Выдуманная зарядка", kind: "yesno", color: "#F08A3C", ...stamps },
    ],
    // Day notes (#48): the second has an invalid time, so the import skips it.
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
    // Ideas (#625): the second has no text and is skipped, the third names no record it became.
    ideas: [
      {
        id: "fx-idea-1",
        day: "2026-10-08",
        text: "Fictitious map\nof every lake",
        grownKind: "task",
        grownId: "fx-task-1",
        keptDay: "2026-11-20",
        ...stamps,
      },
      { id: "fx-idea-2", day: "2026-10-08", text: "", ...stamps },
      { id: "fx-idea-3", day: "2026-10-09", text: "Fictitious café", grownKind: "trip", ...stamps },
    ],
    photos: [{ id: "fx-photo-1", data: "data:image/jpeg;base64,AA==", ...stamps }],
    // Diary (#158): record id is the day itself; an entry with a mismatched id is not imported.
    diary: [
      { id: "2026-12-07", day: "2026-12-07", text: "Выдуманный вечер", fav: true, ...stamps },
      // Text of the retired Diary screen (#684): longer than the application accepts now, with line breaks.
      {
        id: "2026-12-05",
        day: "2026-12-05",
        text: OLD_DIARY_TEXT,
        mood: 4,
        moodLabel: "Calm",
        energy: 7,
        photoId: "fx-photo-1",
        ...stamps,
      },
      { id: "fx-diary-bad", day: "2026-12-06", text: "Чужой номер", ...stamps },
    ],
  },
};

function ids(snap: Awaited<ReturnType<typeof loadSnapshot>>, coll: string): string[] {
  const rows = snap.data[coll as keyof typeof snap.data] ?? [];
  return rows.map((r) => r.id).sort();
}

describe.skipIf(!hasDb)("download, erase, and upload", () => {
  test("fictitious data round-trips completely and leaves database unchanged", async () => {
    const db = appDb();
    await expect(
      db.transaction(async (tx) => {
        // Clean slate inside the transaction, then fictitious data.
        await wipeData(tx);
        const seeded = planImport(FIXTURE, {});
        await applyPlan(tx, seeded.items, new Date("2026-12-08T12:00:00.000Z"));

        const before = await loadSnapshot(tx, new Date("2026-12-08T12:00:00.000Z"));
        const summaryBefore = await summarize(tx);
        expect(summaryBefore.records).toBeGreaterThan(0);
        expect(ids(before, "spheres")).toEqual(["fx-sphere-1", "fx-sphere-2"]);
        expect(ids(before, "tasks")).toEqual(["fx-task-1", "fx-task-2", "fx-task-3"]);
        expect(ids(before, "dayLogs")).toEqual(["fx-log-1"]);
        expect(ids(before, "ideas")).toEqual(["fx-idea-1", "fx-idea-3"]);

        await wipeData(tx);
        const empty = await summarize(tx);
        expect(empty.records).toBe(0);
        // Erasing leaves settings untouched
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
          "ideas",
          "timeLogs",
          "diary",
        ] as const) {
          expect(ids(after, coll)).toEqual(ids(before, coll));
        }
        const garden = after.data.projects?.find((p) => p.id === "fx-project-1");
        expect(garden?.title).toBe("Выдуманный огород");
        expect(garden?.sphereIds).toEqual(["fx-sphere-2", "fx-sphere-1"]);
        // The current stage and the pinned note (#658) return with their project only.
        expect(garden).toMatchObject({ currentStageId: "fx-stage-2", pinnedNoteId: "fx-note-1" });
        expect(after.data.projects?.find((p) => p.id === "fx-project-2")).toMatchObject({
          currentStageId: null,
          pinnedNoteId: null,
        });
        const task = after.data.tasks?.find((t) => t.id === "fx-task-1");
        expect(task?.sphereIds).toEqual(["fx-sphere-1"]);
        expect(task?.projectId).toBe("fx-project-1");
        // Time (#665): returns with its task; a broken one and a file without times give none.
        const timeOf = (id: string) => after.data.tasks?.find((t) => t.id === id);
        expect(timeOf("fx-task-1")).toMatchObject({ dayPart: "morning", time: "09:15" });
        expect(timeOf("fx-task-2")).toMatchObject({ time: null });
        expect(timeOf("fx-task-3")).toMatchObject({ dayPart: "day", time: null });
        // Recurrence (#84) round-trips completely; occurrences are in order.
        expect(after.data.tasks?.find((t) => t.id === "fx-task-3")).toMatchObject({
          repeat: { unit: "week", every: 1, weekdays: [0, 3], count: 6 },
          repeatDone: ["2026-12-03", "2026-12-07"],
          repeatSkip: ["2026-12-10"],
        });
        expect(after.data.tasks?.find((t) => t.id === "fx-task-1")).toMatchObject({
          repeat: null,
          repeatDone: [],
        });
        // Diary (#158): the day entry round-trips completely; the mismatched-id entry was not imported.
        expect(ids(after, "diary")).toEqual(["2026-12-05", "2026-12-07"]);
        expect(after.data.diary?.find((d) => d.id === "2026-12-05")).toMatchObject({
          day: "2026-12-05",
          text: OLD_DIARY_TEXT,
          mood: 4,
          moodLabel: "Calm",
          energy: 7,
          photoId: "fx-photo-1",
        });
        expect(after.data.diary?.find((d) => d.id === "2026-12-07")).toMatchObject({
          day: "2026-12-07",
          text: "Выдуманный вечер",
          fav: true,
          mood: null,
          photoId: null,
        });
        // "Include in balance" (#151): disabled stays disabled, empty stays empty.
        expect(after.data.habits?.find((h) => h.id === "fx-habit-1")?.inBalance).toBe(false);
        expect(after.data.habits?.find((h) => h.id === "fx-habit-1")?.pastPlans).toMatchObject([
          { until: "2026-12-01", goal: 2, unit: "cups", weekdays: [0, 1] },
        ]);
        expect(after.data.habits?.find((h) => h.id === "fx-habit-2")?.inBalance).toBeNull();
        expect(after.data.ideas?.find((i) => i.id === "fx-idea-1")).toMatchObject({
          day: "2026-10-08",
          text: "Fictitious map\nof every lake",
          grownKind: "task",
          grownId: "fx-task-1",
          keptDay: "2026-11-20",
        });
        expect(after.data.ideas?.find((i) => i.id === "fx-idea-3")).toMatchObject({
          grownKind: null,
          grownId: null,
        });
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

  test("invalid records are skipped while the rest are imported (#326)", async () => {
    const db = appDb();
    const broken: SnapshotFile = {
      ...FIXTURE,
      data: {
        ...FIXTURE.data,
        tasks: [
          ...(FIXTURE.data.tasks ?? []),
          // Rating and carryover outside column bounds do not crash the import; they become null.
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
        // Nonexistent day is skipped; valid day remains.
        timeLogs: [
          {
            id: "2026-02",
            days: { "2026-02-30": { "fx-task-1": 15 }, "2026-02-27": { "fx-task-1": 20 } },
            ...stamps,
          },
        ],
        // A second mark on the same day for the same habit violates the unique index.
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
        // Skipped: conflicting mark and three invalid records from FIXTURE (day note, idea, diary).
        expect(done).toBe(plan.items.length - 4);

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

        throw new Error("rollback");
      }),
    ).rejects.toThrow("rollback");
  });
});
