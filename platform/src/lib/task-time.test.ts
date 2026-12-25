import { describe, expect, test } from "bun:test";
import { keptTime, partOfTime, ursaMinutes } from "./task-time";

describe("time of a task (#665)", () => {
  test("the clock of the day starts at 04:00", () => {
    expect(ursaMinutes("04:00")).toBe(0);
    expect(ursaMinutes("12:00")).toBe(480);
    expect(ursaMinutes("18:00")).toBe(840);
    expect(ursaMinutes("03:59")).toBeGreaterThan(ursaMinutes("23:45"));
  });

  test("the time chooses the part of the day", () => {
    const parts = ["04:00", "11:59", "12:00", "17:59", "18:00", "01:00", "03:59"].map(partOfTime);
    expect(parts).toEqual(["morning", "morning", "day", "day", "evening", "evening", "evening"]);
  });

  test("a time stays only with a date and in its own part", () => {
    expect(keptTime("2026-12-18", "day", "14:30")).toBe("14:30");
    expect(keptTime(null, "day", "14:30")).toBeNull();
    expect(keptTime("2026-12-18", "evening", "14:30")).toBeNull();
    expect(keptTime("2026-12-18", "any", "14:30")).toBeNull();
    for (const bad of ["25:00", "9:00", "", null, undefined, 870])
      expect(keptTime("2026-12-18", "day", bad)).toBeNull();
  });
});
