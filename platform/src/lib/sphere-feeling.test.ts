import { describe, expect, test } from "bun:test";
import {
  FEELING_STOPS,
  latestRatingInPeriod,
  latestRatingOverall,
  periodNoteFor,
  ratingDayForPeriod,
  ratingsInPeriod,
  spherePeriodKey,
  spherePeriodNoteId,
  sphereRatingId,
  warmGlow,
} from "./sphere-feeling";

describe("sphere feeling ratings (#155) and period notes (#545)", () => {
  test("feeling stops span 0–10 inclusive", () => {
    expect(FEELING_STOPS).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  });

  test("deterministic IDs for ratings and period notes", () => {
    expect(sphereRatingId("sp1", "2026-12-22")).toBe("sp1_2026-12-22");
    expect(spherePeriodKey("2026-12-21", "2026-12-27")).toBe("2026-12-21_2026-12-27");
    expect(spherePeriodNoteId("sp1", "2026-12-21", "2026-12-27")).toBe("sp1_2026-12-21_2026-12-27");
  });

  test("ratingDayForPeriod uses today inside current period and period end for past periods", () => {
    expect(ratingDayForPeriod("2026-12-21", "2026-12-27", "2026-12-22")).toBe("2026-12-22");
    expect(ratingDayForPeriod("2026-12-14", "2026-12-20", "2026-12-22")).toBe("2026-12-20");
  });

  test("latestRatingInPeriod picks newest live rating in range and skips deleted", () => {
    const ratings = [
      { id: "sp1_2026-12-15", sphereId: "sp1", day: "2026-12-15", value: 4 },
      { id: "sp1_2026-12-18", sphereId: "sp1", day: "2026-12-18", value: 8 },
      { id: "sp1_2026-12-19", sphereId: "sp1", day: "2026-12-19", value: 2, deletedAt: new Date() },
      { id: "sp1_2026-12-22", sphereId: "sp1", day: "2026-12-22", value: 9 },
    ];
    expect(latestRatingInPeriod(ratings, "sp1", "2026-12-14", "2026-12-20")?.value).toBe(8);
    expect(latestRatingOverall(ratings, "sp1")?.value).toBe(9);
    expect(latestRatingInPeriod(ratings, "sp2", "2026-12-14", "2026-12-20")).toBeNull();
  });

  test("periodNoteFor matches live note by sphere and period", () => {
    const notes = [
      {
        id: "sp1_2026-12-21_2026-12-27",
        sphereId: "sp1",
        periodKey: "2026-12-21_2026-12-27",
        text: "Calm week",
      },
    ];
    expect(periodNoteFor(notes, "sp1", "2026-12-21", "2026-12-27")?.text).toBe("Calm week");
    expect(periodNoteFor(notes, "sp1", "2026-12-14", "2026-12-20")).toBeNull();
  });

  test("the warm glow grows with the rating; 0 has none, it is a ring", () => {
    for (const theme of ["frosted", "atlas"] as const) {
      expect(warmGlow(0, theme)).toBeNull();
      expect(warmGlow(9, theme)!.r).toBeGreaterThan(warmGlow(3, theme)!.r);
    }
    expect(warmGlow(10, "frosted")).toEqual({ r: 38, opacity: 0.98 });
    expect(warmGlow(10, "atlas")).toEqual({ r: 32, opacity: 0.95 });
  });
});

test("clearing a period covers all its live ratings, not only the latest (#620)", () => {
  const rate = (id: string, day: string, extra = {}) => ({
    id,
    sphereId: "s1",
    day,
    value: 5,
    ...extra,
  });
  const list = [
    rate("a", "2026-12-14"),
    rate("b", "2026-12-16"),
    rate("before", "2026-12-13"),
    rate("gone", "2026-12-15", { deletedAt: new Date() }),
    rate("other", "2026-12-15", { sphereId: "s2" }),
  ];
  expect(ratingsInPeriod(list, "s1", "2026-12-14", "2026-12-20").map((r) => r.id)).toEqual([
    "a",
    "b",
  ]);
});
