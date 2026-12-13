import { describe, expect, test } from "bun:test";
import { type DayLog, dayLogsOf, firstLine, hasMore } from "./day-logs";

const log = (id: string, day: string, time: string, extra: Partial<DayLog> = {}): DayLog => ({
  id,
  day,
  time,
  text: `выдуманная заметка ${id}`,
  createdAt: new Date("2026-12-10T10:00:00Z"),
  deletedAt: null,
  ...extra,
});

describe("заметки дня (#48)", () => {
  test("только этот день и без удалённых", () => {
    const logs = [
      log("a", "2026-12-10", "09:00"),
      log("b", "2026-12-11", "09:00"),
      log("c", "2026-12-10", "10:00", { deletedAt: new Date() }),
    ];
    expect(dayLogsOf(logs, "2026-12-10").map((l) => l.id)).toEqual(["a"]);
  });

  test("по времени, свежая снизу; в одну минуту — как записаны", () => {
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

  test("нет заметок — пустой список", () => {
    expect(dayLogsOf([], "2026-12-10")).toEqual([]);
  });
});

describe("строка заметки в фильтре «Заметки» (Variant 2)", () => {
  test("первая непустая строка", () => {
    expect(firstLine("  \n Купила хлеб \nи молоко")).toBe("Купила хлеб");
    expect(firstLine("")).toBe("");
  });
  test("есть ли продолжение", () => {
    expect(hasMore("одна строка")).toBe(false);
    expect(hasMore("первая\n\nвторая")).toBe(true);
    expect(hasMore("первая\n  \n")).toBe(false);
  });
});
