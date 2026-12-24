import { describe, expect, test } from "bun:test";
import { type DayLog, dayLogsOf, newNoteTime, noteDays, noteHeading } from "./day-logs";

const log = (id: string, day: string, time: string, extra: Partial<DayLog> = {}): DayLog => ({
  id,
  day,
  time,
  text: `выдуманная заметка ${id}`,
  createdAt: new Date("2026-12-10T10:00:00Z"),
  deletedAt: null,
  ...extra,
});

describe("day notes (#48)", () => {
  test("selected day only, excluding deleted entries", () => {
    const logs = [
      log("a", "2026-12-10", "09:00"),
      log("b", "2026-12-11", "09:00"),
      log("c", "2026-12-10", "10:00", { deletedAt: new Date() }),
    ];
    expect(dayLogsOf(logs, "2026-12-10").map((l) => l.id)).toEqual(["a"]);
  });

  test("ordered by time with newest last; ties keep insertion order", () => {
    const logs = [
      log("late", "2026-12-10", "21:15"),
      log("second", "2026-12-10", "14:32", { createdAt: "2026-12-10T12:32:40Z" }),
      log("first", "2026-12-10", "14:32", { createdAt: "2026-12-10T12:32:05Z" }),
      log("early", "2026-12-10", "07:05"),
    ];
    expect(dayLogsOf(logs, "2026-12-10").map((l) => l.id)).toEqual([
      "early",
      "first",
      "second",
      "late",
    ]);
  });

  test("no notes returns empty list", () => {
    expect(dayLogsOf([], "2026-12-10")).toEqual([]);
  });
});

describe("Notes", () => {
  const note = (id: string, day: string, time: string, deletedAt: Date | null = null) => ({
    id,
    day,
    time,
    text: id,
    createdAt: new Date(0),
    deletedAt,
  });

  test("days and the notes of a day run newest first, deleted ones stay out", () => {
    const days = noteDays([
      note("a", "2026-12-18", "09:00"),
      note("b", "2026-12-19", "08:00"),
      note("c", "2026-12-19", "16:00"),
      note("d", "2026-12-17", "10:00", new Date()),
    ]);
    expect(days.map((d) => [d.day, d.notes.map((n) => n.id)])).toEqual([
      ["2026-12-19", ["c", "b"]],
      ["2026-12-18", ["a"]],
    ]);
  });

  test("headings name today, yesterday and the weekday of other days", () => {
    const today = "2026-12-19";
    expect(noteHeading(today, today)).toEqual({ name: "Today", date: "Sat, 19 Dec 2026" });
    expect(noteHeading("2026-12-18", today)).toEqual({
      name: "Yesterday",
      date: "Fri, 18 Dec 2026",
    });
    expect(noteHeading("2026-12-16", today)).toEqual({ name: "Wednesday", date: "16 Dec 2026" });
    expect(noteHeading("2026-12-20", today)).toEqual({ name: "Sunday", date: "20 Dec 2026" });
  });

  test("the time of a new note names its day", () => {
    expect(newNoteTime("2026-12-19", "2026-12-19", "16:40")).toBe("Today · 16:40");
    expect(newNoteTime("2026-12-18", "2026-12-19", "16:40")).toBe("Fri 18 Dec · 16:40");
  });
});
