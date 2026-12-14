import { describe, expect, test } from "bun:test";
import {
  clockText,
  elapsedMs,
  leftMs,
  minutesToRecord,
  parseTimer,
  pauseTimer,
  resumeTimer,
  startTimer,
  timerProgress,
} from "./timer";

const task = { kind: "task" as const, id: "t1", title: "Дело", color: "#000", day: "2026-12-13" };

describe("timer", () => {
  test("advances by wall clock; pause stops; resume continues accumulating", () => {
    let s = startTimer(task, 1_000);
    expect(elapsedMs(s, 61_000)).toBe(60_000);
    s = pauseTimer(s, 61_000);
    expect(elapsedMs(s, 999_999)).toBe(60_000);
    expect(pauseTimer(s, 70_000)).toBe(s);
    s = resumeTimer(s, 100_000);
    expect(elapsedMs(s, 130_000)).toBe(90_000);
    expect(resumeTimer(s, 200_000)).toBe(s);
  });

  test("minutes to record", () => {
    expect(minutesToRecord(4_999)).toBe(0);
    expect(minutesToRecord(5_000)).toBe(1);
    expect(minutesToRecord(89_000)).toBe(1);
    expect(minutesToRecord(91_000)).toBe(2);
    expect(minutesToRecord(25 * 60_000)).toBe(25);
  });

  test("habit: remaining time toward goal and ring progress", () => {
    const s = startTimer({ ...task, kind: "habit", leftMin: 20 }, 0);
    expect(leftMs(s, 5 * 60_000)).toBe(15 * 60_000);
    expect(leftMs(s, 30 * 60_000)).toBe(0);
    expect(timerProgress(s, 10 * 60_000)).toBe(0.5);
    expect(leftMs(startTimer(task, 0), 1)).toBeNull();
  });

  test("hours", () => {
    expect(clockText(0)).toBe("0:00");
    expect(clockText(65_000)).toBe("1:05");
    expect(clockText(3_723_000)).toBe("1:02:03");
  });

  test("storage: valid state restores; malformed drops timer", () => {
    const s = startTimer(task, 5);
    expect(parseTimer(JSON.stringify(s))).toEqual({ ...s, leftMin: undefined });
    expect(parseTimer("{")).toBeNull();
    expect(parseTimer(JSON.stringify({ kind: "x" }))).toBeNull();
    expect(parseTimer(null)).toBeNull();
  });
});
