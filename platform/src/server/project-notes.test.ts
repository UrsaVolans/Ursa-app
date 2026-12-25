// Writing to the real database: runs only with DATABASE_URL. Records are fictitious and removed after.
import { afterAll, describe, expect, test } from "bun:test";
import { eq } from "drizzle-orm";
import { appDb } from "~/db/client";
import { photos, projectNotes, projects } from "~/db/schema";
import {
  deleteProjectNote,
  listProjectNotes,
  restoreProjectNote,
  saveProjectNote,
} from "./project-notes";

const hasDb = !!process.env.DATABASE_URL;
const id = `test-p658-${Date.now().toString(36)}`;

describe.skipIf(!hasDb)("project notes in Postgres", () => {
  afterAll(async () => {
    await appDb().delete(projects).where(eq(projects.id, id));
    await appDb().delete(projectNotes).where(eq(projectNotes.id, id));
    await appDb().delete(photos).where(eq(photos.id, id));
  });

  test("deleting a note keeps the pin, and its undo returns the note with its photo", async () => {
    const db = appDb();
    await db.insert(projects).values({ id, title: "Выдуманный шарф" });
    const note = {
      id,
      projectId: id,
      date: "2026-12-05",
      text: "Связано",
      photoId: id,
      photoIds: [id],
    };
    const saved = await saveProjectNote(note, null, null, [
      { id, data: "data:image/jpeg;base64,AA==" },
    ]);
    if (!saved.ok) throw new Error("not saved");
    await db.update(projects).set({ pinnedNoteId: id }).where(eq(projects.id, id));

    const gone = await deleteProjectNote(id, saved.record.updatedAt);
    if (!gone.ok) throw new Error("not deleted");
    expect(await listProjectNotes(id)).toEqual([]);

    // An undo from a stale copy is refused.
    expect(await restoreProjectNote(id, new Date(0))).toMatchObject({
      ok: false,
      code: "conflict",
    });
    const back = await restoreProjectNote(id, gone.record.updatedAt);
    expect(back.ok).toBe(true);
    expect((await listProjectNotes(id)).map((n) => n.id)).toEqual([id]);
    const [photo] = await db.select().from(photos).where(eq(photos.id, id));
    expect(photo!.deletedAt).toBeNull();
    const [project] = await db.select().from(projects).where(eq(projects.id, id));
    expect(project!.pinnedNoteId).toBe(id);
    await db.update(projects).set({ pinnedNoteId: null }).where(eq(projects.id, id));
    await db.delete(projectNotes).where(eq(projectNotes.id, id));
  });
});
