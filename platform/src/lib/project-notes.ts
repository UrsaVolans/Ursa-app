import { dayLabel } from "~/lib/format";
import type { Day } from "~/lib/dates";

export type ProjectNote = {
  id: string;
  projectId: string;
  date: Day;
  text: string;
  photoId: string | null;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
};

export type ProjectNoteDraft = Pick<ProjectNote, "id" | "projectId" | "date" | "text" | "photoId">;
export const MAX_NOTE_PHOTO_DATA = 160_000;

/** Новые даты идут первыми; при равной дате — позже созданные заметки. */
export function sortProjectNotes(notes: ProjectNote[], projectId: string): ProjectNote[] {
  return notes
    .filter((note) => !note.deletedAt && note.projectId === projectId)
    .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.getTime() - a.createdAt.getTime());
}

/** Подпись даты: год показываем только для заметок не из текущего года. */
export function projectNoteDateText(date: Day, today: Day): string {
  return dayLabel(date, today);
}

/** Фото меняем ссылкой на новую запись; прежнюю помечаем удалённой, только если ссылка сменилась. */
export function projectNotePhotoChange(previousId: string | null, requestedId: string | null) {
  return {
    photoId: requestedId,
    retiredPhotoId: previousId && previousId !== requestedId ? previousId : null,
  };
}
