// Server operations for project notes. Photos are read separately by id (#129 / #199 / #601).
import { and, desc, eq, inArray, isNull } from "drizzle-orm";
import { appDb } from "~/db/client";
import { photos, projectNotes } from "~/db/schema";
import {
  notePhotoIds,
  projectNotePhotosChange,
  type ProjectNote,
  type ProjectNoteDraft,
} from "~/lib/project-notes";
import { isNewer } from "./records";

export type ProjectNoteSaveResult =
  | { ok: true; record: ProjectNote }
  | { ok: false; code: "conflict"; record: ProjectNote };

export type ProjectNoteDeleteResult =
  | { ok: true; record: ProjectNote }
  | { ok: false; code: "conflict" | "not_found"; record?: ProjectNote };

export async function listProjectNotes(projectId: string): Promise<ProjectNote[]> {
  return appDb()
    .select({
      id: projectNotes.id,
      projectId: projectNotes.projectId,
      date: projectNotes.date,
      text: projectNotes.text,
      photoId: projectNotes.photoId,
      photoIds: projectNotes.photoIds,
      createdAt: projectNotes.createdAt,
      updatedAt: projectNotes.updatedAt,
      deletedAt: projectNotes.deletedAt,
    })
    .from(projectNotes)
    .where(and(eq(projectNotes.projectId, projectId), isNull(projectNotes.deletedAt)))
    .orderBy(desc(projectNotes.date), desc(projectNotes.createdAt));
}

/** Image is served only by id and only while not marked deleted. */
export async function getProjectPhoto(id: string): Promise<string | null> {
  const [photo] = await appDb()
    .select({ data: photos.data })
    .from(photos)
    .where(and(eq(photos.id, id), isNull(photos.deletedAt)))
    .limit(1);
  return photo?.data ?? null;
}

export async function saveProjectNote(
  note: ProjectNoteDraft,
  knownUpdatedAt: Date | null,
  newPhoto: { id: string; data: string } | null,
  newPhotos: { id: string; data: string }[] = [],
  now = new Date(),
): Promise<ProjectNoteSaveResult> {
  return appDb().transaction(async (tx) => {
    const [current] = await tx
      .select()
      .from(projectNotes)
      .where(eq(projectNotes.id, note.id))
      .for("update");

    if (current && isNewer(current.updatedAt, knownUpdatedAt)) {
      return { ok: false, code: "conflict", record: current };
    }

    const previousIds = current ? notePhotoIds(current) : [];
    const requestedIds = notePhotoIds(note);
    const uploads = newPhotos.length ? newPhotos : newPhoto ? [newPhoto] : [];
    const uploadIds = new Set(uploads.map((p) => p.id));
    const prevSet = new Set(previousIds);

    for (const id of requestedIds) {
      if (!uploadIds.has(id) && !prevSet.has(id)) {
        // Do not allow attaching an arbitrary record without its image.
        throw new Error("invalid_photo");
      }
    }
    for (const upload of uploads) {
      if (!requestedIds.includes(upload.id)) throw new Error("invalid_photo");
      await tx.insert(photos).values({
        id: upload.id,
        data: upload.data,
        createdAt: now,
        updatedAt: now,
      });
    }

    const { photoId, photoIds, retiredPhotoIds } = projectNotePhotosChange(
      previousIds,
      requestedIds,
    );

    const [saved] = await tx
      .insert(projectNotes)
      .values({
        id: note.id,
        projectId: note.projectId,
        date: note.date,
        text: note.text,
        photoId,
        photoIds: photoIds.length ? photoIds : null,
        createdAt: current?.createdAt ?? now,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: projectNotes.id,
        set: {
          projectId: note.projectId,
          date: note.date,
          text: note.text,
          photoId,
          photoIds: photoIds.length ? photoIds : null,
          updatedAt: now,
        },
      })
      .returning();

    if (retiredPhotoIds.length) {
      await tx
        .update(photos)
        .set({ deletedAt: now, updatedAt: now })
        .where(and(inArray(photos.id, retiredPhotoIds), isNull(photos.deletedAt)));
    }
    return { ok: true, record: saved! };
  });
}

export async function deleteProjectNote(
  id: string,
  knownUpdatedAt: Date | null,
  now = new Date(),
): Promise<ProjectNoteDeleteResult> {
  return appDb().transaction(async (tx) => {
    const [current] = await tx
      .select()
      .from(projectNotes)
      .where(eq(projectNotes.id, id))
      .for("update");
    if (!current) return { ok: false, code: "not_found" };
    if (isNewer(current.updatedAt, knownUpdatedAt)) {
      return { ok: false, code: "conflict", record: current };
    }

    const [saved] = await tx
      .update(projectNotes)
      .set({ deletedAt: now, updatedAt: now })
      .where(eq(projectNotes.id, id))
      .returning();
    const allPhotoIds = notePhotoIds(current);
    if (allPhotoIds.length) {
      await tx
        .update(photos)
        .set({ deletedAt: now, updatedAt: now })
        .where(and(inArray(photos.id, allPhotoIds), isNull(photos.deletedAt)));
    }
    return { ok: true, record: saved! };
  });
}

/** Undo of a deletion: the note returns with the photos that were deleted together with it. */
export async function restoreProjectNote(
  id: string,
  knownUpdatedAt: Date | null,
  now = new Date(),
): Promise<ProjectNoteDeleteResult> {
  return appDb().transaction(async (tx) => {
    const [current] = await tx
      .select()
      .from(projectNotes)
      .where(eq(projectNotes.id, id))
      .for("update");
    if (!current) return { ok: false, code: "not_found" };
    if (isNewer(current.updatedAt, knownUpdatedAt)) {
      return { ok: false, code: "conflict", record: current };
    }
    const [saved] = await tx
      .update(projectNotes)
      .set({ deletedAt: null, updatedAt: now })
      .where(eq(projectNotes.id, id))
      .returning();
    const allPhotoIds = notePhotoIds(current);
    if (allPhotoIds.length) {
      await tx
        .update(photos)
        .set({ deletedAt: null, updatedAt: now })
        .where(inArray(photos.id, allPhotoIds));
    }
    return { ok: true, record: saved! };
  });
}
