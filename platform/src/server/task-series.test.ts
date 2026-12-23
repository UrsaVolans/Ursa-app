// Splitting a series in a single transaction (#336). Requires Postgres and DATABASE_URL.
// Fictitious records only, with test-336-… IDs; deleted after the test.
import { afterAll, describe, expect, test } from "bun:test";
import { eq, like } from "drizzle-orm";
import type { Draft } from "~/data/collections";
import { appDb } from "~/db/client";
import { spheres, taskSpheres, tasks, timeEntries } from "~/db/schema";
import { listRecords, saveRecord } from "./records";
import { splitTaskSeries } from "./task-series";

const hasDb = !!process.env.DATABASE_URL;
const P = `test-336-${Date.now().toString(36)}`;
/** Every logged minute from the split day on moves to the new task. */
const ALL = { from: "2026-12-13", to: null };
const rule = { unit: "day" as const, every: 1 };

function series(id: string): Draft<"tasks"> {
  return {
    id,
    title: "Выдуманная зарядка",
    note: "",
    projectId: null,
    date: "2026-12-01",
    dayPart: "morning",
    status: "open",
    repeat: rule,
    repeatDone: ["2026-12-01"],
    repeatSkip: [],
  } as Draft<"tasks">;
}

async function makeSeries(id: string) {
  const res = await saveRecord("tasks", series(id), null, new Date("2026-12-10T10:00:00.000Z"));
  if (!res.ok) throw new Error("не записалось");
  return res.record;
}

const closed = (id: string): Draft<"tasks"> => ({
  ...series(id),
  repeat: { ...rule, until: "2026-12-12" },
  status: "done",
});
const future = (id: string): Draft<"tasks"> => ({
  ...series(id),
  title: "Выдуманная зарядка, новая",
  date: "2026-12-13",
  repeatDone: [],
});

describe.skipIf(!hasDb)("splitting a series (#336)", () => {
  afterAll(async () => {
    await appDb()
      .delete(taskSpheres)
      .where(like(taskSpheres.taskId, `${P}%`));
    await appDb()
      .delete(timeEntries)
      .where(like(timeEntries.taskId, `${P}%`));
    await appDb()
      .delete(tasks)
      .where(like(tasks.id, `${P}%`));
    await appDb()
      .delete(spheres)
      .where(like(spheres.id, `${P}%`));
  });

  test("old task is closed and future task is created with spheres", async () => {
    const sphere = await saveRecord(
      "spheres",
      {
        id: `${P}-s`,
        title: "Выдуманная сфера",
        color: "#7B5CFA",
        icon: "star",
      } as never,
      null,
    );
    expect(sphere.ok).toBe(true);
    const old = await makeSeries(`${P}-a`);
    const res = await splitTaskSeries(
      closed(old.id),
      old.updatedAt,
      future(`${P}-a2`),
      [`${P}-s`],
      ALL,
    );
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.old.status).toBe("done");
    expect(res.next.date).toBe("2026-12-13");
    const links = (await appDb().select().from(taskSpheres)).filter((l) => l.taskId === `${P}-a2`);
    expect(links.map((l) => l.sphereId)).toEqual([`${P}-s`]);
  });

  test("if future task fails to write, old task remains as before", async () => {
    const old = await makeSeries(`${P}-b`);
    // Sphere does not exist — database rejects the link and the entire edit rolls back.
    await expect(
      splitTaskSeries(closed(old.id), old.updatedAt, future(`${P}-b2`), [`${P}-нет`], ALL),
    ).rejects.toThrow();
    const all = await listRecords("tasks");
    expect(all.find((t) => t.id === old.id)).toMatchObject({ status: "open", repeat: rule });
    expect(all.find((t) => t.id === `${P}-b2`)).toBeUndefined();
  });

  test("logged minutes follow the moved days (#619)", async () => {
    const days = ["2026-12-12", "2026-12-13", "2026-12-14"];
    const splitWith = async (key: string, moveTime: { from: string; to: string | null }) => {
      const old = await makeSeries(`${P}-${key}`);
      await appDb()
        .insert(timeEntries)
        .values(days.map((day) => ({ taskId: old.id, day, minutes: 15 })));
      const next = `${P}-${key}2`;
      await splitTaskSeries(closed(old.id), old.updatedAt, future(next), [], moveTime);
      const rows = await appDb().select().from(timeEntries).where(eq(timeEntries.taskId, next));
      return rows.map((r) => r.day).sort();
    };
    expect(await splitWith("t", ALL)).toEqual(days.slice(1));
    expect(await splitWith("u", { from: days[1]!, to: days[1]! })).toEqual([days[1]!]);
  });

  test("series modified on another device returns conflict without writing", async () => {
    const old = await makeSeries(`${P}-c`);
    const res = await splitTaskSeries(
      closed(old.id),
      new Date("2026-12-01T00:00:00.000Z"),
      future(`${P}-c2`),
      [],
      ALL,
    );
    expect(res.ok).toBe(false);
    if (res.ok) return;
    expect(res.code).toBe("conflict");
    const all = await listRecords("tasks");
    expect(all.find((t) => t.id === `${P}-c2`)).toBeUndefined();
  });
});
