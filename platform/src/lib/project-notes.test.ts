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

describe("project notes feed", () => {
  test("newest dates first, then later createdAt; deleted and other-project notes hidden", () => {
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

  test("date omits year in current year and includes it in past years", () => {
    expect(projectNoteDateText("2026-12-08", "2026-01-03")).toBe("December 8");
    expect(projectNoteDateText("2025-12-08", "2026-01-03")).toBe("December 8, 2025");
  });
});

describe("note photo", () => {
  test("keeps previous photo on text save; retires it when replaced or cleared", () => {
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

describe("multi-photo project notes (studies 158 B, 159)", () => {
  test("notePhotoIds falls back to legacy photoId and projectNotePhotosChange computes retired ids", async () => {
    const { notePhotoIds, projectNotePhotosChange } = await import("./project-notes");
    expect(notePhotoIds({ photoId: "p1", photoIds: null })).toEqual(["p1"]);
    expect(notePhotoIds({ photoId: null, photoIds: null })).toEqual([]);
    expect(notePhotoIds({ photoId: "p1", photoIds: ["p1", "p2"] })).toEqual(["p1", "p2"]);

    expect(projectNotePhotosChange(["p1", "p2"], ["p2", "p3"])).toEqual({
      photoId: "p2",
      photoIds: ["p2", "p3"],
      retiredPhotoIds: ["p1"],
    });
  });
});
