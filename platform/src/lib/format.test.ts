import { describe, expect, test } from "bun:test";
import { dayLabel, dayLabelLong, daysLeft, fmtMin, fmtNum, fmtTime, plural } from "./format";

// Expected values captured from the prototype functions for identical inputs.
describe("labels match prototype", () => {
  test("fmtMin", () => {
    expect(fmtMin(0)).toBe("0м");
    expect(fmtMin(45)).toBe("45м");
    expect(fmtMin(60)).toBe("1ч");
    expect(fmtMin(292)).toBe("4ч 52м");
    expect(fmtMin(14.6)).toBe("15м");
    expect(fmtMin(-5)).toBe("0м");
    expect(fmtMin(null)).toBe("0м");
  });
  test("fmtNum formats Russian numbers with non-breaking space", () => {
    expect(fmtNum(10000)).toBe("10 000");
    expect(fmtNum(2.5)).toBe("2,5");
    expect(fmtNum(null)).toBe("0");
  });
  test("plural", () => {
    const f = ["день", "дня", "дней"] as const;
    expect([1, 2, 5, 11, 12, 21, 22, 25, 111, 101].map((n) => plural(n, f))).toEqual([
      "день",
      "дня",
      "дней",
      "дней",
      "дней",
      "день",
      "дня",
      "дней",
      "дней",
      "день",
    ]);
  });
  test("daysLeft", () => {
    expect(daysLeft("2026-12-06", "2026-12-06")).toBe("дедлайн сегодня");
    expect(daysLeft("2026-12-09", "2026-12-06")).toBe("ещё 3 дня");
    expect(daysLeft("2026-12-27", "2026-12-06")).toBe("ещё 21 день");
    expect(daysLeft("2026-12-05", "2026-12-06")).toBe("просрочен на 1 день");
    expect(daysLeft("2026-11-25", "2026-12-06")).toBe("просрочен на 11 дней");
  });
  test("dayLabel includes year only when different", () => {
    expect(dayLabel("2026-12-06", "2026-12-06")).toBe("6 декабря");
    expect(dayLabel("2027-03-01", "2026-12-06")).toBe("1 марта 2027 г.");
  });
  test("dayLabelLong", () => {
    expect(dayLabelLong("2026-12-06")).toBe("воскресенье, 6 декабря");
  });
  test("fmtTime uses Finland timezone", () => {
    expect(fmtTime("2026-12-06T12:05:00.000Z")).toBe("6 декабря, 14:05");
    expect(fmtTime("2026-06-30T22:30:00Z")).toBe("1 июля, 01:30");
    expect(fmtTime(null)).toBe("");
    expect(fmtTime("не время")).toBe("");
  });
});
