import { dayLabel } from "~/lib/format";
import type { Day } from "~/lib/dates";

export type ProjectNote = {
  id: string;
  projectId: string;
  date: Day;
  text: string;
  photoId: string | null;
  photoIds?: string[] | null;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
};

export type ProjectNoteDraft = Pick<
  ProjectNote,
  "id" | "projectId" | "date" | "text" | "photoId" | "photoIds"
>;
export const MAX_NOTE_PHOTO_DATA = 160_000;
export const MAX_NOTE_PHOTOS = 6;

/** Ordered list of photo ids on a note, falling back to legacy single `photoId` (studies 158 B, 159). */
export function notePhotoIds(note: {
  photoId?: string | null;
  photoIds?: readonly string[] | null;
}): string[] {
  if (note.photoIds != null) return [...note.photoIds];
  return note.photoId ? [note.photoId] : [];
}

/** Newest dates first; ties break by later creation timestamp. */
export function sortProjectNotes(notes: ProjectNote[], projectId: string): ProjectNote[] {
  return notes
    .filter((note) => !note.deletedAt && note.projectId === projectId)
    .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.getTime() - a.createdAt.getTime());
}

/** Date caption: year is included only for notes outside the current year. */
export function projectNoteDateText(date: Day, today: Day): string {
  return dayLabel(date, today);
}

/** Photo updates link to the new record; marks previous photo deleted only when replaced or cleared. */
export function projectNotePhotoChange(previousId: string | null, requestedId: string | null) {
  return {
    photoId: requestedId,
    retiredPhotoId: previousId && previousId !== requestedId ? previousId : null,
  };
}

/** Multi-photo diff: computes retired photo ids that are no longer referenced by the updated note. */
export function projectNotePhotosChange(
  previousIds: readonly string[],
  requestedIds: readonly string[],
): { photoId: string | null; photoIds: string[]; retiredPhotoIds: string[] } {
  const clean = [...new Set(requestedIds)];
  const keep = new Set(clean);
  return {
    photoId: clean[0] ?? null,
    photoIds: clean,
    retiredPhotoIds: previousIds.filter((id) => !keep.has(id)),
  };
}
