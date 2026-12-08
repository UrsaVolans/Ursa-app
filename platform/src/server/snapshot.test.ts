// Скачать → стереть → загрузить на выдуманных данных. Правка идёт в транзакции и откатывается,
// рабочая база не меняется. Нужен Postgres и DATABASE_URL.
import { describe, expect, test } from "bun:test";
import { appDb } from "~/db/client";
import { applyPlan, loadSnapshot, summarize, wipeData } from "./snapshot";
import { planImport } from "~/lib/snapshot";

const hasDb = !!process.env.DATABASE_URL;

function ids(snap: Awaited<ReturnType<typeof loadSnapshot>>, coll: string): string[] {
  const rows = snap.data[coll as keyof typeof snap.data] ?? [];
  return rows.map((r) => r.id).sort();
}

describe.skipIf(!hasDb)("скачать, стереть, загрузить", () => {
  test("выдуманные данные возвращаются целиком, база после теста та же", async () => {
    const db = appDb();
    await expect(
      db.transaction(async (tx) => {
        const before = await loadSnapshot(tx, new Date("2026-12-08T12:00:00.000Z"));
        const summaryBefore = await summarize(tx);
        expect(summaryBefore.records).toBeGreaterThan(0);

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
          "timeLogs",
        ] as const) {
          expect(ids(after, coll)).toEqual(ids(before, coll));
        }
        const garden = after.data.projects?.find((p) => p.id === "seed-project-garden");
        expect(garden?.title).toBe("Огород на балконе");
        expect(garden?.sphereIds).toEqual(["seed-sphere-6", "seed-sphere-5"]);
        const task = after.data.tasks?.find((t) => t.id === "seed-task-1");
        expect(task?.sphereIds).toEqual(["seed-sphere-6"]);
        expect(
          after.data.timeLogs?.find((m) => m.id === before.data.timeLogs?.[0]?.id)?.days,
        ).toEqual(before.data.timeLogs?.[0]?.days);
        expect((await summarize(tx)).records).toBe(summaryBefore.records);

        throw new Error("rollback");
      }),
    ).rejects.toThrow("rollback");
  });
});
