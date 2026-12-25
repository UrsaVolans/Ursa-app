// Writing to the real database. Requires Postgres and DATABASE_URL (from .env on macOS, service in CI).
// All records are fictitious with test-… IDs and are deleted after the test.
import { afterAll, describe, expect, test } from "bun:test";
import { eq, like } from "drizzle-orm";
import { appDb } from "~/db/client";
import { diary, projectSpheres, projects, spheres } from "~/db/schema";
import { listRecords, removeRecord, restoreSphere, saveRecord } from "./records";

const hasDb = !!process.env.DATABASE_URL;
const id = `test-p23-${Date.now().toString(36)}`;
const draft = { id, title: "Выдуманная сфера", color: "#7B5CFA", icon: "star" };

describe.skipIf(!hasDb)("records in Postgres", () => {
  afterAll(async () => {
    await appDb().delete(projectSpheres).where(like(projectSpheres.projectId, "test-p23-%"));
    await appDb().delete(projects).where(like(projects.id, "test-p23-%"));
    await appDb().delete(spheres).where(like(spheres.id, "test-p23-%"));
  });

  test("new record: server sets createdAt and updatedAt", async () => {
    const now = new Date("2026-12-06T10:00:00.000Z");
    const res = await saveRecord("spheres", draft, null, now);
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.record.createdAt.getTime()).toBe(now.getTime());
    expect(res.record.updatedAt.getTime()).toBe(now.getTime());
    expect(res.record.deletedAt).toBeNull();
    const all = await listRecords("spheres");
    expect(all.find((s) => s.id === id)?.title).toBe("Выдуманная сфера");
  });

  test("edit with the updatedAt seen by the screen succeeds", async () => {
    const [row] = (await listRecords("spheres")).filter((s) => s.id === id);
    const later = new Date("2026-12-06T11:00:00.000Z");
    const res = await saveRecord(
      "spheres",
      { ...draft, title: "Новое имя" },
      row!.updatedAt,
      later,
    );
    expect(res.ok).toBe(true);
    if (!res.ok || !("record" in res)) return;
    expect(res.record.title).toBe("Новое имя");
    expect(res.record.updatedAt.getTime()).toBe(later.getTime());
    // createdAt stays unchanged
    expect(res.record.createdAt.getTime()).toBe(new Date("2026-12-06T10:00:00.000Z").getTime());
  });

  test("edit from a stale copy returns conflict and fresh record without writing", async () => {
    const stale = new Date("2026-12-06T10:00:00.000Z");
    const res = await saveRecord("spheres", { ...draft, title: "Старая правка" }, stale);
    expect(res.ok).toBe(false);
    if (res.ok || res.code !== "conflict") throw new Error("ждали конфликт");
    expect(res.record.title).toBe("Новое имя");
    const [row] = (await listRecords("spheres")).filter((s) => s.id === id);
    expect(row!.title).toBe("Новое имя");
  });

  test("delete marks deletedAt while keeping the record", async () => {
    const [row] = (await listRecords("spheres")).filter((s) => s.id === id);
    const at = new Date("2026-12-06T12:00:00.000Z");
    const res = await removeRecord("spheres", id, row!.updatedAt, at);
    expect(res.ok).toBe(true);
    const [after] = (await listRecords("spheres")).filter((s) => s.id === id);
    expect(after!.deletedAt?.getTime()).toBe(at.getTime());
    expect(after!.updatedAt.getTime()).toBe(at.getTime());
  });

  test("restore brings the sphere back with its links; a stale copy does not", async () => {
    await appDb()
      .insert(projects)
      .values({
        id: `${id}-p`,
        title: "Test project",
        createdAt: new Date(),
        updatedAt: new Date(),
      });
    await appDb()
      .insert(projectSpheres)
      .values({ projectId: `${id}-p`, sphereId: id, position: 0 });
    const [row] = (await listRecords("spheres")).filter((s) => s.id === id);
    const stale = await restoreSphere(id, new Date("2026-12-06T10:00:00.000Z"));
    expect(stale.ok).toBe(false);
    const res = await restoreSphere(id, row!.updatedAt, new Date("2026-12-06T13:00:00.000Z"));
    if (!res.ok) throw new Error(res.code);
    expect(res.record.deletedAt).toBeNull();
    expect(res.record.title).toBe(row!.title);
    const project = (await listRecords("projects")).find((p) => p.id === `${id}-p`);
    expect(project?.sphereIds).toEqual([id]);
  });

  test("deleting a nonexistent record returns not_found", async () => {
    const res = await removeRecord("spheres", `${id}-nope`, null);
    expect(res).toEqual({ ok: false, code: "not_found" });
  });
});

// Diary (#158): record id is the day itself. Fictitious day far in the past, deleted after the test.
describe.skipIf(!hasDb)("diary: saving a day whose entry was deleted", () => {
  const day = "1900-01-02";
  afterAll(async () => {
    await appDb().delete(diary).where(eq(diary.id, day));
  });

  test("a deleted record is restored by a new edit rather than staying deleted", async () => {
    const first = await saveRecord("diary", { id: day, day, text: "Выдуманный день" }, null);
    expect(first.ok).toBe(true);
    if (!first.ok) return;
    const removed = await removeRecord("diary", day, first.record.updatedAt);
    expect(removed.ok).toBe(true);
    if (!removed.ok) return;
    expect(removed.record.deletedAt).not.toBeNull();

    const again = await saveRecord(
      "diary",
      { id: day, day, text: "Новая выдуманная запись", fav: false },
      removed.record.updatedAt,
    );
    expect(again.ok).toBe(true);
    if (!again.ok) return;
    expect(again.record.deletedAt).toBeNull();
    expect(again.record.text).toBe("Новая выдуманная запись");
    const rows = (await listRecords("diary")).filter((r) => r.id === day);
    expect(rows).toHaveLength(1);
  });
});
