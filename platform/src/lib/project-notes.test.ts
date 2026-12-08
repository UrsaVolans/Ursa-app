import { describe, expect, test } from "bun:test";
import type { ProjectNote } from "./project-notes";
import { projectNoteDateText, projectNotePhotoChange, sortProjectNotes } from "./project-notes";

function note(
  id: string,
  date: string,
  createdAt: string,
  options: Partial<ProjectNote> = {},
): ProjectNote {
  return {
    id,
    projectId: "fictional-project",
    date,
    text: `Выдуманная заметка ${id}`,
    photoId: null,
    createdAt: new Date(createdAt),
    updatedAt: new Date(createdAt),
    deletedAt: null,
    ...options,
  };
}

describe("лента заметок проекта", () => {
  test("сначала новые даты, затем более позднее создание; удалённые и чужие скрыты", () => {
    const rows = [
      note("old", "2026-12-06", "2026-12-06T12:00:00Z"),
      note("same-first", "2026-12-08", "2026-12-08T09:00:00Z"),
      note("same-last", "2026-12-08", "2026-12-08T18:00:00Z"),
      note("deleted", "2026-12-09", "2026-12-09T12:00:00Z", {
        deletedAt: new Date("2026-12-10T12:00:00Z"),
      }),
      note("other-project", "2026-12-10", "2026-12-10T12:00:00Z", {
        projectId: "another-fictional-project",
      }),
    ];

    expect(sortProjectNotes(rows, "fictional-project").map((row) => row.id)).toEqual([
      "same-last",
      "same-first",
      "old",
    ]);
  });

  test("дата без года в текущем году, с годом в прошлых", () => {
    expect(projectNoteDateText("2026-12-08", "2026-01-03")).toBe("8 декабря");
    expect(projectNoteDateText("2025-12-08", "2026-01-03")).toBe("8 декабря 2025 г.");
  });
});

describe("фото заметки", () => {
  test("не удаляет прежнее при сохранении; удаляет при замене или снятии", () => {
    expect(projectNotePhotoChange("photo-old", "photo-old")).toEqual({
      photoId: "photo-old",
      retiredPhotoId: null,
    });
    expect(projectNotePhotoChange("photo-old", "photo-new")).toEqual({
      photoId: "photo-new",
      retiredPhotoId: "photo-old",
    });
    expect(projectNotePhotoChange("photo-old", null)).toEqual({
      photoId: null,
      retiredPhotoId: "photo-old",
    });
    expect(projectNotePhotoChange(null, "photo-new")).toEqual({
      photoId: "photo-new",
      retiredPhotoId: null,
    });
  });
});
