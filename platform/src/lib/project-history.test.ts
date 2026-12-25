import { describe, expect, test } from "bun:test";
import {
  historyNotesOnly,
  historyWorkLine,
  pinnedNote,
  projectHistory,
  taskFinishedDays,
} from "./project-history";
import type { ProjectNote } from "./project-notes";

// Everything here is fictitious.
const at = new Date("2026-12-01T10:00:00Z");
const note = (id: string, date: string, extra: Partial<ProjectNote> = {}): ProjectNote => ({
  id,
  projectId: "cardigan",
  date,
  text: id,
  photoId: null,
  createdAt: at,
  updatedAt: at,
  deletedAt: null,
  ...extra,
});
const task = (id: string, extra: Record<string, unknown> = {}) => ({
  id,
  title: id,
  projectId: "cardigan" as string | null,
  status: "open",
  date: null as string | null,
  doneAt: null as Date | null,
  deletedAt: null as Date | null,
  ...extra,
});
const stage = (id: string, achieved: string | null, extra: Record<string, unknown> = {}) => ({
  id,
  projectId: "cardigan",
  title: id,
  order: 1,
  achieved,
  deletedAt: null,
  ...extra,
});

describe("project history", () => {
  const days = projectHistory({
    projectId: "cardigan",
    notes: [
      note("cuffs", "2026-12-19"),
      note("seams", "2026-12-12"),
      note("gone", "2026-12-20", { deletedAt: at }),
      note("other", "2026-12-20", { projectId: "scarf" }),
    ],
    stages: [
      stage("Body", "2026-12-12"),
      stage("Sleeves", null),
      stage("Removed", "2026-12-11", { deletedAt: at }),
    ],
    tasks: [
      task("compare", {
        status: "done",
        date: "2026-12-19",
        doneAt: new Date("2026-12-19T12:00Z"),
      }),
      task("measure", { status: "done", doneAt: new Date("2026-12-19T13:00Z") }),
      task("knit"),
      task("foreign", { projectId: "scarf", status: "done", date: "2026-12-19" }),
      task("dropped", { status: "done", date: "2026-12-10", deletedAt: at }),
    ],
    times: [
      { taskId: "knit", day: "2026-12-18", minutes: 35 },
      { taskId: "compare", day: "2026-12-19", minutes: 10 },
      { taskId: "measure", day: "2026-12-19", minutes: 5 },
      { taskId: "foreign", day: "2026-12-17", minutes: 50 },
    ],
  });

  test("days run newest first and hold only this project's live records", () => {
    expect(days.map((d) => d.day)).toEqual(["2026-12-19", "2026-12-18", "2026-12-12"]);
    expect(days[0]!.notes.map((n) => n.id)).toEqual(["cuffs"]);
    expect(days[2]!.stages).toEqual([{ id: "Body", title: "Body" }]);
  });

  test("line of work", () => {
    expect(historyWorkLine(days[0]!.tasks)).toBe("2 done · 15 min logged");
    expect(historyWorkLine(days[1]!.tasks)).toBe("35 min logged");
    expect(historyWorkLine(days[2]!.tasks)).toBe("");
    expect(historyWorkLine([{ id: "a", title: "a", minutes: 0, done: true }])).toBe("1 done");
  });

  test("Notes only leaves the days with a note, without stages and work", () => {
    const only = historyNotesOnly(days);
    expect(only.map((d) => d.day)).toEqual(["2026-12-19", "2026-12-12"]);
    expect(only.every((d) => !d.stages.length && !d.tasks.length)).toBe(true);
  });

  test("a task finished ahead of its date stands on the day it was finished", () => {
    const early = task("early", {
      status: "done",
      date: "2026-12-24",
      doneAt: new Date("2026-12-19T12:00Z"),
    });
    expect(taskFinishedDays(early)).toEqual(["2026-12-19"]);
    const late = { ...early, date: "2026-12-18" };
    expect(taskFinishedDays(late)).toEqual(["2026-12-18"]);
  });

  test("every finished occurrence of a series has its own day", () => {
    const series = task("series", {
      date: "2026-12-01",
      repeat: { unit: "day", every: 1 },
      repeatDone: ["2026-12-02", "2026-12-03"],
    });
    expect(taskFinishedDays(series)).toEqual(["2026-12-02", "2026-12-03"]);
  });

  test("pinned note: a deleted or foreign note does not count", () => {
    const notes = [
      note("a", "2026-12-02"),
      note("b", "2026-12-03", { deletedAt: at }),
      note("c", "2026-12-04", { projectId: "scarf" }),
    ];
    const pin = (pinnedNoteId: string | null) =>
      pinnedNote({ id: "cardigan", pinnedNoteId }, notes)?.id ?? null;
    expect([pin("a"), pin("b"), pin("c"), pin(null)]).toEqual(["a", null, null, null]);
  });
});
