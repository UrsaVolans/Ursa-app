import { describe, expect, test } from "bun:test";
import {
  addStep,
  habitArchiveFields,
  habitStartToSave,
  habitArchivedText,
  habitCell,
  habitCellDone,
  habitCellMap,
  habitCount,
  habitDaysText,
  habitGoalText,
  habitListGroups,
  habitPlanText,
  habitDayPercent,
  habitDone,
  habitMarkId,
  habitMonthPeriod,
  habitMonths,
  habitOnDay,
  habitOrbLight,
  habitPeriod,
  habitSlip,
  habitStep,
  habitStreak,
  habitValue,
  habitWeek,
  habitWeekDays,
  habitWeekdaysSummary,
  habitWeekPeriod,
  habitWeekSummary,
  heatPercent,
  heatYearWeeks,
  liveHabits,
  markPatch,
  monthDays,
  nextHabitColor,
  nextMonth,
  periodText,
  projectHabits,
  streakText,
  type HabitMarkRecord,
  type HabitRecord,
} from "./habits";
import { dayLabelShort, fmtNum } from "./format";
import { SPHERE_COLORS } from "./spheres";

const day = "2026-12-07"; // Mon
const stamp = "2026-11-01T09:00:00.000Z";

const H = (id: string, title: string, extra: Partial<HabitRecord> = {}): HabitRecord => ({
  id,
  title,
  kind: "yesno",
  dir: "build",
  goal: 1,
  unit: "",
  weekdays: [0, 1, 2, 3, 4, 5, 6],
  dayPart: "any",
  color: "#7B5CFA",
  sphereIds: [],
  projectId: null,
  archived: false,
  order: 1,
  createdAt: stamp,
  updatedAt: stamp,
  ...extra,
});

const marks = (list: HabitMarkRecord[]) => new Map(list.map((m) => [m.id, m]));

describe("habits: step and mark", () => {
  test("default step and addStep", () => {
    expect(habitStep({ kind: "time", step: null })).toBe(15);
    expect(habitStep({ kind: "count", step: null })).toBe(1);
    expect(habitStep({ kind: "amount", step: null })).toBe(0);
    expect(habitStep({ kind: "time", step: 10 })).toBe(10);
    expect(addStep(15, -15)).toBe(0);
    expect(addStep(0.1, 0.2)).toBe(0.3);
  });

  test("markPatch: slip only when exceeding goal for quit habits", () => {
    expect(markPatch({ dir: "build", goal: 3 }, 5)).toEqual({ value: 5, slip: false });
    expect(markPatch({ dir: "quit", goal: 3 }, 3)).toEqual({ value: 3, slip: false });
    expect(markPatch({ dir: "quit", goal: 3 }, 4)).toEqual({ value: 4, slip: true });
  });
});

describe("habits: active range and weekdays", () => {
  test("habitOnDay: start/end and weekdays", () => {
    const a = H("a", "A", { startDate: "2026-11-10", weekdays: [] });
    expect(habitOnDay(a, "2026-11-09")).toBe(false);
    expect(habitOnDay(a, "2026-11-10")).toBe(true);
    const b = H("b", "B", {
      startDate: "2026-11-10",
      archived: true,
      endDate: "2026-11-20",
      weekdays: [],
    });
    expect(habitOnDay(b, "2026-11-15")).toBe(true);
    expect(habitOnDay(b, "2026-11-20")).toBe(true);
    expect(habitOnDay(b, "2026-11-21")).toBe(false);
    const old = H("old", "Old", {
      createdAt: "2026-11-10T12:00:00",
      weekdays: [],
      startDate: null,
    });
    expect(habitOnDay(old, "2026-11-09")).toBe(false);
    expect(habitOnDay(old, "2026-11-10")).toBe(true);
    const mon = H("mon", "Mon", { weekdays: [0] });
    expect(habitOnDay(mon, "2026-12-07")).toBe(true); // Mon
    expect(habitOnDay(mon, "2026-12-08")).toBe(false); // Tue
  });

  test("habitWeek starts on Monday", () => {
    expect(habitWeek("2026-12-10")[0]).toBe("2026-12-07");
    expect(habitWeek("2026-12-10")).toHaveLength(7);
  });
});

describe("habits: counter and progress", () => {
  test("counter labels", () => {
    const m = marks([
      { id: habitMarkId("t", day), habitId: "t", day, value: 15 },
      { id: habitMarkId("q", day), habitId: "q", day, value: 1, slip: true },
    ]);
    expect(habitCount(H("y", "Y"), day, m)).toBe("not done");
    expect(habitCount(H("t", "T", { kind: "time", goal: 30 }), day, m)).toBe("15m of 30m");
    expect(
      habitCount(H("a", "A", { kind: "amount", goal: 10000, unit: "шагов" }), day, m).replace(
        /\u00a0/g,
        " ",
      ),
    ).toBe("0 of 10,000 шагов");
    expect(habitCount(H("q", "Q", { dir: "quit" }), day, m)).toBe("slip");
    expect(habitCount(H("q2", "Q2", { dir: "quit" }), day, m)).toBe("clear");
  });

  test("done / slip / percent", () => {
    const h = H("c", "C", { kind: "count", goal: 3 });
    const m = marks([{ id: habitMarkId("c", day), habitId: "c", day, value: 3 }]);
    expect(habitDone(h, day, m)).toBe(true);
    expect(habitValue(m, "c", day)).toBe(3);
    expect(habitDayPercent(h, day, m, day)).toBe(100);
    const quit = H("q", "Q", { dir: "quit", kind: "count", goal: 2 });
    const slipM = marks([{ id: habitMarkId("q", day), habitId: "q", day, value: 3, slip: true }]);
    expect(habitSlip(slipM, "q", day)).toBe(true);
    expect(habitDone(quit, day, slipM)).toBe(false);
    expect(habitDayPercent(quit, day, slipM, day)).toBe(100);
  });
});

describe("habits: list and color", () => {
  test("liveHabits sorts and hides deleted", () => {
    const list = liveHabits([
      H("b", "B", { order: 2 }),
      H("gone", "G", { deletedAt: stamp, order: 0 }),
      H("a", "A", { order: 1 }),
    ]);
    expect(list.map((h) => h.id)).toEqual(["a", "b"]);
  });

  test("nextHabitColor and projectHabits", () => {
    expect(nextHabitColor([])).toBe(SPHERE_COLORS[0]);
    const used = [H("1", "1", { color: SPHERE_COLORS[0] })];
    expect(nextHabitColor(used)).toBe(SPHERE_COLORS[1]);
    const habits = [
      H("p1", "P1", { projectId: "proj", order: 2 }),
      H("p2", "P2", { projectId: "proj", archived: true, order: 1 }),
      H("x", "X", { projectId: "other" }),
    ];
    expect(projectHabits(habits, "proj").map((h) => h.id)).toEqual(["p1"]);
    expect(projectHabits(habits, "proj", { includeArchived: true }).map((h) => h.id)).toEqual([
      "p2",
      "p1",
    ]);
  });
});

describe("habits: archive and All habits (11.3)", () => {
  test("habitArchiveFields: archive ends today or startDate if later", () => {
    const h = H("a", "A");
    expect(habitArchiveFields(h, true, "2026-11-20", day)).toEqual({
      archived: true,
      endDate: day,
    });
    // Future start: end matches startDate so habit does not end before it begins.
    expect(habitArchiveFields(h, true, "2026-12-20", day)).toEqual({
      archived: true,
      endDate: "2026-12-20",
    });
    // New unsaved habit cannot be archived from sheet, but helper handles null safely.
    expect(habitArchiveFields(null, true, null, day)).toEqual({ archived: true, endDate: day });
  });

  test("habitArchiveFields: already archived habit keeps its endDate", () => {
    const h = H("a", "A", { archived: true, endDate: "2026-12-01" });
    expect(habitArchiveFields(h, true, "2026-11-01", day)).toEqual({
      archived: true,
      endDate: "2026-12-01",
    });
    // Legacy record without endDate falls back to updatedAt day.
    const old = H("o", "O", { archived: true, endDate: null, updatedAt: "2026-12-03T10:00:00Z" });
    expect(habitArchiveFields(old, true, null, day).endDate).toBe("2026-12-03");
  });

  test("habitArchiveFields: Restore matches toggling Archive off in sheet", () => {
    const h = H("a", "A", { archived: true, endDate: "2026-12-01" });
    const back = habitArchiveFields(h, false, h.startDate, day);
    expect(back).toEqual({ archived: false, endDate: null });
    // After restoring, habit is visible again after its former endDate.
    const restored = { ...h, ...back };
    expect(habitOnDay(h, "2026-12-08")).toBe(false);
    expect(habitOnDay(restored, "2026-12-08")).toBe(true);
  });

  test("habitListGroups: active sorted by order, archived newest first, deleted excluded", () => {
    const groups = habitListGroups([
      H("b", "B", { order: 2 }),
      H("old", "Old", { archived: true, endDate: "2026-10-01", order: 1 }),
      H("a", "A", { order: 1 }),
      H("gone", "Gone", { deletedAt: stamp }),
      H("new", "New", { archived: true, endDate: "2026-12-05", order: 5 }),
    ]);
    expect(groups.active.map((h) => h.id)).toEqual(["a", "b"]);
    expect(groups.archived.map((h) => h.id)).toEqual(["new", "old"]);
  });

  test("habitDaysText", () => {
    expect(habitDaysText([0, 1, 2, 3, 4, 5, 6])).toBe("every day");
    expect(habitDaysText([])).toBe("every day");
    expect(habitDaysText(null)).toBe("every day");
    expect(habitDaysText([4, 3, 2, 1, 0])).toBe("weekdays");
    expect(habitDaysText([6, 5])).toBe("weekends");
    expect(habitDaysText([0, 2, 4])).toBe("Mon, Wed, Fri");
  });

  test("habitWeekdaysSummary", () => {
    expect(habitWeekdaysSummary([0, 1, 2, 3, 4, 5, 6])).toBe("Every day");
    expect(habitWeekdaysSummary(new Set([0, 1, 2, 3, 4]))).toBe("Weekdays");
    expect(habitWeekdaysSummary([5, 6])).toBe("Weekends");
    expect(habitWeekdaysSummary([0, 2, 4])).toBe("3 d/wk");
    expect(habitWeekdaysSummary([1])).toBe("1 d/wk");
    expect(habitWeekdaysSummary([])).toBe("None");
  });

  test("habitGoalText and habitPlanText", () => {
    expect(habitGoalText({ kind: "yesno", dir: "build", goal: 1 })).toBe("");
    expect(habitGoalText({ kind: "count", dir: "build", goal: 1 })).toBe("1 time");
    expect(habitGoalText({ kind: "count", dir: "build", goal: 3 })).toBe("3 times");
    expect(habitGoalText({ kind: "count", dir: "build", goal: 8 })).toBe("8 times");
    expect(habitGoalText({ kind: "count", dir: "quit", goal: 1 })).toBe("at most 1 time");
    expect(habitGoalText({ kind: "count", dir: "quit", goal: 3 })).toBe("at most 3 times");
    expect(habitGoalText({ kind: "time", dir: "build", goal: 90 })).toBe("1h 30m");
    expect(habitGoalText({ kind: "amount", dir: "build", goal: 10000, unit: "шагов" })).toBe(
      fmtNum(10000) + " шагов",
    );

    expect(habitPlanText(H("w", "W", { kind: "count", goal: 8 }))).toBe("8 times · every day");
    expect(habitPlanText(H("y", "Y"))).toBe("Every day");
    expect(habitPlanText(H("q", "Q", { dir: "quit", weekdays: [0, 1, 2, 3, 4] }))).toBe(
      "Quit · weekdays",
    );
    expect(habitPlanText(H("qc", "QC", { dir: "quit", kind: "count", goal: 2 }))).toBe(
      "At most 2 times · every day",
    );
  });

  test("habitArchivedText", () => {
    const h = H("a", "A", { archived: true, endDate: "2026-12-05" });
    expect(habitArchivedText(h)).toBe(`Ended ${dayLabelShort("2026-12-05")}`);
    expect(habitArchivedText(H("b", "B"))).toBe("Archived");
  });
});

// ── 11.4: habit page ──

const mk = (habitId: string, d: string, value = 1, slip = false): HabitMarkRecord => ({
  id: habitMarkId(habitId, d),
  habitId,
  day: d,
  value,
  slip,
});

describe("habits: heat-map cells", () => {
  const now = "2026-12-10"; // Thu

  test("goal share, future days, and unscheduled days", () => {
    const h = H("c", "C", { kind: "count", goal: 4, startDate: "2026-12-01", weekdays: [0, 2] });
    const m = marks([mk("c", "2026-12-07", 1), mk("c", "2026-12-09", 4)]);
    expect(habitCell(h, "2026-12-07", m, now)).toEqual({ state: "fill", share: 0.25 }); // Mon
    expect(habitCell(h, "2026-12-09", m, now)).toEqual({ state: "fill", share: 1 }); // Wed
    expect(habitCell(h, "2026-12-08", m, now).state).toBe("off"); // Tue — unscheduled
    expect(habitCell(h, "2026-11-30", m, now).state).toBe("off"); // before start
    expect(habitCell(h, "2026-12-14", m, now).state).toBe("future");
    expect(habitCellDone(habitCell(h, "2026-12-09", m, now))).toBe(true);
    expect(habitCellDone(habitCell(h, "2026-12-07", m, now))).toBe(false);
  });

  test("exceeding goal caps at 1; array and map inputs match", () => {
    const h = H("t", "T", { kind: "time", goal: 30, startDate: "2026-12-01" });
    const list = [mk("t", "2026-12-08", 45)];
    expect(habitCell(h, "2026-12-08", list, now)).toEqual({ state: "fill", share: 1 });
    expect(habitCell(h, "2026-12-08", marks(list), now)).toEqual({ state: "fill", share: 1 });
  });

  test("quit habit: slip, clean past day, and today", () => {
    const q = H("q", "Q", { dir: "quit", startDate: "2026-12-01" });
    const m = marks([mk("q", "2026-12-08", 1, true)]);
    expect(habitCell(q, "2026-12-08", m, now)).toEqual({ state: "slip", share: 0 });
    expect(habitCell(q, "2026-12-09", m, now)).toEqual({ state: "fill", share: 1 });
    expect(habitCell(q, now, m, now)).toEqual({ state: "fill", share: 0 });
    // Count-based quit habit: within limit is clean, exceeding is a slip
    const qc = H("qc", "QC", { dir: "quit", kind: "count", goal: 2, startDate: "2026-12-01" });
    const mc = marks([mk("qc", "2026-12-08", 2), mk("qc", "2026-12-09", 3, true)]);
    expect(habitCell(qc, "2026-12-08", mc, now).state).toBe("fill");
    expect(habitCell(qc, "2026-12-09", mc, now).state).toBe("slip");
  });

  test("cells across many days match per-day evaluation", () => {
    const h = H("c", "C", { kind: "count", goal: 2, startDate: "2026-12-07" });
    const list = [mk("c", "2026-12-07", 1), mk("c", "2026-12-08", 2)];
    const days = ["2026-12-06", "2026-12-07", "2026-12-08", "2026-12-11"];
    const map = habitCellMap(h, days, list, now);
    for (const d of days) expect(map.get(d)).toEqual(habitCell(h, d, list, now));
    expect(map.get("2026-12-07")).toEqual({ state: "fill", share: 0.5 });
  });

  test("archived habit stays off after endDate", () => {
    const h = H("a", "A", { startDate: "2026-12-01", archived: true, endDate: "2026-12-05" });
    expect(habitCell(h, "2026-12-05", [], now).state).toBe("fill");
    expect(habitCell(h, "2026-12-06", [], now).state).toBe("off");
  });

  test("fill percentage", () => {
    expect(heatPercent({ state: "off", share: 0 })).toBe(0);
    expect(heatPercent({ state: "slip", share: 0 })).toBe(0);
    expect(heatPercent({ state: "future", share: 0 })).toBe(0);
    expect(heatPercent({ state: "fill", share: 0 })).toBe(0);
    expect(heatPercent({ state: "fill", share: 0.5 })).toBe(50);
    expect(heatPercent({ state: "fill", share: 0.01 })).toBe(26);
    expect(heatPercent({ state: "fill", share: 1 })).toBe(100);
  });
});

describe("habits: streak", () => {
  const now = "2026-12-10"; // Thu

  test("current and best; empty today does not break streak", () => {
    const h = H("y", "Y", { startDate: "2026-11-30" });
    const days = ["2026-11-30", "2026-12-01", "2026-12-02", "2026-12-04", "2026-12-05"];
    days.push("2026-12-06", "2026-12-07", "2026-12-08", "2026-12-09");
    const m = marks(days.map((d) => mk("y", d)));
    // Nov 30–Dec 2 (3), missed Dec 3, then Dec 4–9 (6); today not marked yet
    expect(habitStreak(h, m, now)).toEqual({ current: 6, best: 6 });
    const withToday = marks([...m.values(), mk("y", now)]);
    expect(habitStreak(h, withToday, now)).toEqual({ current: 7, best: 7 });
  });

  test("missed yesterday resets current streak while preserving best", () => {
    const h = H("y", "Y", { startDate: "2026-12-01" });
    const m = marks(
      ["2026-12-01", "2026-12-02", "2026-12-03", "2026-12-08"].map((d) => mk("y", d)),
    );
    expect(habitStreak(h, m, now)).toEqual({ current: 0, best: 3 });
  });

  test("unscheduled days do not break streak", () => {
    // Mon, Wed, Fri: Nov 30, Dec 2, Dec 4, Dec 7, Dec 9 — all marked
    const h = H("w", "W", { startDate: "2026-11-30", weekdays: [0, 2, 4] });
    const m = marks(
      ["2026-11-30", "2026-12-02", "2026-12-04", "2026-12-07", "2026-12-09"].map((d) => mk("w", d)),
    );
    expect(habitStreak(h, m, now)).toEqual({ current: 5, best: 5 });
  });

  test("partial daily goal does not count", () => {
    const h = H("c", "C", { kind: "count", goal: 3, startDate: "2026-12-08" });
    const m = marks([mk("c", "2026-12-08", 3), mk("c", "2026-12-09", 2)]);
    expect(habitStreak(h, m, now)).toEqual({ current: 0, best: 1 });
  });

  test("quit habit: clean days, slip resets, today not finished yet", () => {
    const q = H("q", "Q", { dir: "quit", startDate: "2026-12-01" });
    expect(habitStreak(q, [], now)).toEqual({ current: 9, best: 9 });
    const slip = marks([mk("q", "2026-12-05", 1, true)]);
    expect(habitStreak(q, slip, now)).toEqual({ current: 4, best: 4 });
    const slipToday = marks([mk("q", now, 1, true)]);
    expect(habitStreak(q, slipToday, now)).toEqual({ current: 0, best: 9 });
  });

  test("habit range: excludes before start and after endDate", () => {
    const later = H("l", "L", { startDate: "2026-12-12" });
    expect(habitStreak(later, [], now)).toEqual({ current: 0, best: 0 });
    const arch = H("a", "A", {
      dir: "quit",
      startDate: "2026-12-01",
      archived: true,
      endDate: "2026-12-03",
    });
    expect(habitStreak(arch, [], now)).toEqual({ current: 3, best: 3 });
  });

  test("streak and period labels", () => {
    expect(streakText({ current: 12, best: 31 }, "build")).toBe("12 days in a row · best 31");
    expect(streakText({ current: 1, best: 1 }, "build")).toBe("1 day in a row · best 1");
    expect(streakText({ current: 3, best: 8 }, "quit")).toBe("3 days without a slip · best 8");
    expect(periodText({ done: 5, total: 7 })).toBe("5 of 7 days");
    expect(periodText({ done: 20, total: 31 })).toBe("20 of 31 days");
    expect(periodText({ done: 1, total: 3 })).toBe("1 of 3 days");
  });
});

describe("habits: N of M days", () => {
  const now = "2026-12-10"; // Thu

  test("week: all scheduled weekdays including future days count in M", () => {
    const h = H("y", "Y", { startDate: "2026-11-01" });
    const m = marks(["2026-12-07", "2026-12-08", "2026-12-10"].map((d) => mk("y", d)));
    expect(habitWeekPeriod(h, m, now)).toEqual({ done: 3, total: 7 });
  });

  test("week: only scheduled weekdays within habit range", () => {
    const h = H("w", "W", { startDate: "2026-12-09", weekdays: [0, 2, 4, 6] });
    // Mon Dec 7 is before start; Wed Dec 9, Fri Dec 11, Sun Dec 13 are in M
    const m = marks([mk("w", "2026-12-09")]);
    expect(habitWeekPeriod(h, m, now)).toEqual({ done: 1, total: 3 });
  });

  test("month and custom range; quit habit", () => {
    const h = H("y", "Y", { startDate: "2026-11-01" });
    const m = marks(["2026-12-01", "2026-12-02", "2026-11-30"].map((d) => mk("y", d)));
    expect(habitMonthPeriod(h, m, now)).toEqual({ done: 2, total: 31 });
    expect(habitPeriod(h, "2026-11-30", "2026-12-02", m, now)).toEqual({ done: 3, total: 3 });
    const q = H("q", "Q", { dir: "quit", startDate: "2026-12-01" });
    const qm = marks([mk("q", "2026-12-03", 1, true)]);
    // Dec 1–9 elapsed with slip on the 3rd → 8 clean; today & future stay in M only
    expect(habitMonthPeriod(q, qm, now)).toEqual({ done: 8, total: 31 });
  });
});

describe("habits: heat-map calendar", () => {
  test("months and days of month", () => {
    expect(nextMonth("2026-12")).toBe("2027-01");
    expect(nextMonth("2027-01")).toBe("2027-02");
    expect(monthDays("2027-02")).toHaveLength(28);
    expect(monthDays("2028-02").at(-1)).toBe("2028-02-29");
    expect(monthDays("2026-12")[0]).toBe("2026-12-01");
  });

  test("paging: from start month to current month", () => {
    const h = H("y", "Y", { startDate: "2026-10-15" });
    expect(habitMonths(h, [], "2026-12-10")).toEqual(["2026-10", "2026-11", "2026-12"]);
    expect(habitMonths(H("n", "N", { startDate: "2026-12-03" }), [], "2026-12-10")).toEqual([
      "2026-12",
    ]);
    // Future start extends through the start month
    expect(habitMonths(H("f", "F", { startDate: "2027-01-05" }), [], "2026-12-10")).toEqual([
      "2026-12",
      "2027-01",
    ]);
  });

  test("year: 53 Monday-start weeks ending on current week", () => {
    const weeks = heatYearWeeks("2026-12-10");
    expect(weeks).toHaveLength(53);
    expect(weeks.at(-1)).toBe("2026-12-07");
    expect(weeks[0]).toBe("2025-12-08");
  });
});

describe("startDate on save (#305)", () => {
  const old = { id: "h1", startDate: null, createdAt: new Date("2026-12-05T10:00:00Z") };
  const marks = [
    { id: "m1", habitId: "h1", day: "2026-12-03", value: 1, slip: false, deletedAt: null },
    { id: "m2", habitId: "h2", day: "2026-11-01", value: 1, slip: false, deletedAt: null },
  ];
  test("missing startDate preserves earliest mark or createdAt day, not today", () => {
    expect(habitStartToSave(old, marks, "2026-12-13")).toBe("2026-12-03");
    expect(habitStartToSave(old, [], "2026-12-13")).toBe("2026-12-05");
  });
  test("existing startDate is kept", () => {
    expect(habitStartToSave({ ...old, startDate: "2026-12-01" }, marks, "2026-12-13")).toBe(
      "2026-12-01",
    );
  });
  test("new habit defaults to sheet creation day", () => {
    expect(habitStartToSave(null, marks, "2026-12-13")).toBe("2026-12-13");
  });
});

describe("circular heat-map helpers (#463)", () => {
  test("habitWeekDays returns Monday through Sunday", () => {
    const days = habitWeekDays("2026-12-10");
    expect(days).toHaveLength(7);
    expect(days[0]).toBe("2026-12-07");
    expect(days[6]).toBe("2026-12-13");
  });

  test("habitOrbLight picks dark ink for bright palette hues and white for deep ones", () => {
    expect(habitOrbLight("#f2b730")).toBe(true); // yellow
    expect(habitOrbLight("#9bcb3c")).toBe(true); // lime
    expect(habitOrbLight("#3cc4e8")).toBe(true); // cyan
    expect(habitOrbLight("#4cc38a")).toBe(true); // mint green
    expect(habitOrbLight("#8b6cf0")).toBe(false); // purple
    expect(habitOrbLight("#4c8df0")).toBe(false); // blue
    expect(habitOrbLight("#f0605a")).toBe(false); // red
    expect(habitOrbLight("invalid")).toBe(false);
  });

  test("habitWeekSummary formats yes/no, quit, count, and time habits", () => {
    const now = "2026-12-10";
    const yn = H("y", "Y", { startDate: "2026-12-01" });
    expect(habitWeekSummary(yn, marks([mk("y", "2026-12-07"), mk("y", now)]), now)).toBe(
      "2 of 7 days this week",
    );
    const quit = H("q", "Q", { dir: "quit", startDate: "2026-12-01" });
    expect(habitWeekSummary(quit, [], now)).toBe("3 of 7 days clean");
    const count = H("c", "C", { kind: "count", goal: 8, startDate: "2026-12-01" });
    expect(habitWeekSummary(count, marks([mk("c", "2026-12-08", 8), mk("c", now, 4)]), now)).toBe(
      "1 of 7 days · avg 6",
    );
    const timed = H("t", "T", { kind: "time", goal: 30, startDate: "2026-12-01" });
    expect(habitWeekSummary(timed, marks([mk("t", "2026-12-08", 30), mk("t", now, 15)]), now)).toBe(
      "1 of 7 days · avg 23m",
    );
  });
});

describe("All habits grouping (studies 133, 135 A)", () => {
  test("groupHabitsByPart groups active habits into Morning / Day / Evening / Anytime", async () => {
    const { groupHabitsByPart } = await import("./habits");
    const list = [
      H("h1", "Stretch", { dayPart: "morning" }),
      H("h2", "Walk", { dayPart: "evening" }),
      H("h3", "Water", { dayPart: "any" }),
    ];
    const sections = groupHabitsByPart(list);
    expect(sections.map((s) => s.key)).toEqual(["morning", "evening", "any"]);
    expect(sections[0]!.items.map((x) => x.habit.id)).toEqual(["h1"]);
  });

  test("groupHabitsBySphere lists shared habits under every linked sphere with alsoIn", async () => {
    const { groupHabitsBySphere } = await import("./habits");
    const spheres = [
      { id: "s1", title: "Health", color: "#55aa77", order: 1 },
      { id: "s2", title: "Family", color: "#ddaa55", order: 2 },
    ];
    const list = [
      H("h1", "Family breakfast", { sphereIds: ["s1", "s2"] }),
      H("h2", "Water", { sphereIds: [] }),
    ];
    const sections = groupHabitsBySphere(list, spheres);
    expect(sections.map((s) => s.title)).toEqual(["Health", "Family", "No sphere"]);
    expect(sections[0]!.items[0]!.alsoIn).toEqual(["Family"]);
    expect(sections[1]!.items[0]!.alsoIn).toEqual(["Health"]);
    expect(sections[2]!.items[0]!.habit.id).toBe("h2");
  });
});
