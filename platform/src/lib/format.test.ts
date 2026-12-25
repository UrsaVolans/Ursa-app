import { describe, expect, test } from "bun:test";
import {
  dayDateLine,
  dayLabel,
  dayLabelLong,
  fmtMin,
  fmtNum,
  fmtRecentTime,
  fmtTime,
  dayTitle,
  plural,
} from "./format";

// Expected values captured from the prototype functions for identical inputs.
describe("labels match prototype", () => {
  test("fmtMin", () => {
    expect(fmtMin(0)).toBe("0m");
    expect(fmtMin(45)).toBe("45m");
    expect(fmtMin(60)).toBe("1h");
    expect(fmtMin(292)).toBe("4h 52m");
    expect(fmtMin(14.6)).toBe("15m");
    expect(fmtMin(-5)).toBe("0m");
    expect(fmtMin(null)).toBe("0m");
  });
  test("fmtNum formats numbers for en-US", () => {
    expect(fmtNum(10000)).toBe("10,000");
    expect(fmtNum(2.5)).toBe("2.5");
    expect(fmtNum(null)).toBe("0");
  });
  test("plural", () => {
    const f = ["day", "days", "days"] as const;
    expect([1, 2, 5, 11, 12, 21, 22, 25, 111, 101].map((n) => plural(n, f))).toEqual([
      "day",
      "days",
      "days",
      "days",
      "days",
      "days",
      "days",
      "days",
      "days",
      "days",
    ]);
  });
  test("dayLabel includes year only when different", () => {
    expect(dayLabel("2026-12-06", "2026-12-06")).toBe("December 6");
    expect(dayLabel("2027-03-01", "2026-12-06")).toBe("March 1, 2027");
  });
  test("Today header: title and date line", () => {
    expect(dayDateLine("2026-12-19")).toBe("Sat, 19 Dec");
    expect(dayTitle("2026-12-19", "2026-12-19")).toBe("Today");
    expect(dayTitle("2026-12-18", "2026-12-19")).toBe("Yesterday");
    expect(dayTitle("2027-01-01", "2026-12-31")).toBe("Tomorrow");
    expect(dayTitle("2026-12-22", "2026-12-19")).toBe("Tuesday");
  });

  test("dayLabelLong", () => {
    expect(dayLabelLong("2026-12-06")).toBe("Sunday, December 6");
  });
  test("fmtTime uses Finland timezone", () => {
    expect(fmtTime("2026-12-06T12:05:00.000Z")).toBe("December 6, 14:05");
    expect(fmtTime("2026-06-30T22:30:00Z")).toBe("July 1, 01:30");
    expect(fmtTime(null)).toBe("");
    expect(fmtTime("не время")).toBe("");
  });
  test("fmtRecentTime uses today, day-month, and year when different", () => {
    const now = new Date("2026-12-19T18:00:00.000Z"); // 20:00 in Finland
    expect(fmtRecentTime("2026-12-19T16:15:00.000Z", now)).toBe("today, 18:15");
    expect(fmtRecentTime("2026-12-14T18:10:00.000Z", now)).toBe("14 Dec, 20:10");
    expect(fmtRecentTime("2025-12-17T19:40:00.000Z", now)).toBe("17 Dec 2025, 21:40");
    expect(fmtRecentTime(null, now)).toBe("");
    expect(fmtRecentTime("bad", now)).toBe("");
  });
});
