// Server functions for project notes: fetch list without photos, and fetch each image lazily by id.
import { createMiddleware, createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { recordId } from "~/data/collections";
import { isDay } from "~/lib/dates";
import { MAX_NOTE_PHOTO_DATA, MAX_NOTE_PHOTOS, notePhotoIds } from "~/lib/project-notes";
import {
  deleteProjectNote,
  getProjectPhoto,
  listProjectNotes,
  restoreProjectNote,
  saveProjectNote,
} from "~/server/project-notes";

const shortErrors = createMiddleware({ type: "function" }).server(async ({ next }) => {
  try {
    return await next();
  } catch (e) {
    if (e instanceof z.ZodError) throw new Error("invalid");
    console.error("Заметки проекта:", e);
    throw new Error("server_error");
  }
});

const day = z.string().refine(isDay, "Не день");
const note = z
  .object({
    id: recordId,
    projectId: recordId,
    date: day,
    text: z.string().trim().min(1).max(10_000),
    photoId: recordId.nullable(),
    photoIds: z.array(recordId).max(MAX_NOTE_PHOTOS).nullable().optional(),
  })
  .strict();
const photoData = z
  .string()
  .regex(/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/)
  .max(MAX_NOTE_PHOTO_DATA);
const photoUpload = z.object({ id: recordId, data: photoData }).strict();
const saveInput = z
  .object({
    note,
    knownUpdatedAt: z.date().nullable(),
    newPhoto: photoUpload.nullable().optional(),
    newPhotos: z.array(photoUpload).max(MAX_NOTE_PHOTOS).optional(),
  })
  .strict()
  .superRefine(({ note: row, newPhoto, newPhotos }, ctx) => {
    const ids = notePhotoIds(row);
    const uploads = newPhotos?.length ? newPhotos : newPhoto ? [newPhoto] : [];
    for (const u of uploads) {
      if (!ids.includes(u.id)) {
        ctx.addIssue({
          code: "custom",
          path: ["note", "photoIds"],
          message: "Номер фото не совпадает",
        });
      }
    }
  });

export const listProjectNotesFn = createServerFn({ method: "GET" })
  .middleware([shortErrors])
  .validator(z.object({ projectId: recordId }).strict())
  .handler(({ data }) => listProjectNotes(data.projectId));

export const getProjectPhotoFn = createServerFn({ method: "GET" })
  .middleware([shortErrors])
  .validator(z.object({ id: recordId }).strict())
  .handler(({ data }) => getProjectPhoto(data.id));

export const saveProjectNoteFn = createServerFn({ method: "POST" })
  .middleware([shortErrors])
  .validator(saveInput)
  .handler(({ data }) =>
    saveProjectNote(data.note, data.knownUpdatedAt, data.newPhoto ?? null, data.newPhotos ?? []),
  );

export const deleteProjectNoteFn = createServerFn({ method: "POST" })
  .middleware([shortErrors])
  .validator(z.object({ id: recordId, knownUpdatedAt: z.date().nullable() }).strict())
  .handler(({ data }) => deleteProjectNote(data.id, data.knownUpdatedAt));

export const restoreProjectNoteFn = createServerFn({ method: "POST" })
  .middleware([shortErrors])
  .validator(z.object({ id: recordId, knownUpdatedAt: z.date().nullable() }).strict())
  .handler(({ data }) => restoreProjectNote(data.id, data.knownUpdatedAt));
