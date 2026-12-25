import { describe, expect, test } from "bun:test";
import {
  asksEditScope,
  cleanRule,
  currentOccurrence,
  editFromDay,
  editedSeriesState,
  lastOccurrence,
  movedRule,
  nextOccurrence,
  occurrenceAfter,
  occurrencesBetween,
  occursOn,
  planRepeatEdit,
  presetLabel,
  presetOf,
  presetRule,
  reopenedSeries,
  retargetRule,
  repeatLabel,
  seriesOver,
  repeatShownOn,
  repeatDoneOn,
  type RepeatRule,
  type RepeatSeries,
  toggleDay,
} from "./repeat";

// 2026-12-07 is Monday. Everything here is fictitious.
const MON = "2026-12-07";
const daily: RepeatRule = { unit: "day", every: 1 };

describe("schedule", () => {
  test("every day from start onward, never before start", () => {
    expect(occursOn(daily, MON, MON)).toBe(true);
    expect(occursOn(daily, MON, "2026-12-08")).toBe(true);
    expect(occursOn(daily, MON, "2026-12-06")).toBe(false);
  });

  test("every 3 days", () => {
    const rule = { unit: "day", every: 3 } as const;
    expect(occurrencesBetween(rule, MON, MON, "2026-12-16")).toEqual([
      "2026-12-07",
      "2026-12-10",
      "2026-12-13",
      "2026-12-16",
    ]);
  });

  test("by weekdays: Mon, Wed, Fri", () => {
    const rule: RepeatRule = { unit: "week", every: 1, weekdays: [0, 2, 4] };
    expect(occurrencesBetween(rule, MON, MON, "2026-12-13")).toEqual([
      "2026-12-07",
      "2026-12-09",
      "2026-12-11",
    ]);
  });

  test("weekly without weekdays uses start weekday; every 2 weeks", () => {
    expect(occurrencesBetween({ unit: "week", every: 1 }, "2026-12-09", MON, "2026-12-23")).toEqual(
      ["2026-12-09", "2026-12-16", "2026-12-23"],
    );
    const biweekly: RepeatRule = { unit: "week", every: 2, weekdays: [0] };
    expect(occurrencesBetween(biweekly, MON, MON, "2027-01-04")).toEqual([
      "2026-12-07",
      "2026-12-21",
      "2027-01-04",
    ]);
  });

  test("month day: 31st clamps to last day in shorter months", () => {
    const rule: RepeatRule = { unit: "month", every: 1, monthDay: 31 };
    expect(occurrencesBetween(rule, "2027-01-01", "2027-01-01", "2027-04-30")).toEqual([
      "2027-01-31",
      "2027-02-28",
      "2027-03-31",
      "2027-04-30",
    ]);
  });

  test("monthly without monthDay uses start day of month", () => {
    expect(occurrencesBetween({ unit: "month", every: 1 }, MON, MON, "2027-02-28")).toEqual([
      "2026-12-07",
      "2027-01-07",
      "2027-02-07",
    ]);
  });

  test("yearly; Feb 29 becomes 28th in non-leap years", () => {
    const rule: RepeatRule = { unit: "year", every: 1 };
    expect(occursOn(rule, "2028-02-29", "2029-02-28")).toBe(true);
    expect(occursOn(rule, "2028-02-29", "2032-02-29")).toBe(true);
    expect(occursOn(rule, MON, "2027-12-07")).toBe(true);
    expect(occursOn(rule, MON, "2027-12-08")).toBe(false);
  });
});

describe("repeat end", () => {
  test("every day until date — last occurrence on that date", () => {
    const rule: RepeatRule = { unit: "day", every: 1, until: "2026-12-10" };
    expect(lastOccurrence(rule, MON)).toBe("2026-12-10");
    expect(occursOn(rule, MON, "2026-12-10")).toBe(true);
    expect(occursOn(rule, MON, "2026-12-11")).toBe(false);
    expect(nextOccurrence(rule, MON, "2026-12-11")).toBeNull();
  });

  test("N times: daily medication for three weeks", () => {
    const rule: RepeatRule = { unit: "day", every: 1, count: 21 };
    expect(lastOccurrence(rule, MON)).toBe("2026-12-27");
    expect(occurrencesBetween(rule, MON, MON, "2027-12-31")).toHaveLength(21);
    expect(occursOn(rule, MON, "2026-12-28")).toBe(false);
  });

  test("N times by weekdays counts actual matching occurrences only", () => {
    const rule: RepeatRule = { unit: "week", every: 1, weekdays: [0, 2, 4], count: 4 };
    // Starts Tuesday: Wed, Fri, Mon, Wed.
    expect(lastOccurrence(rule, "2026-12-08")).toBe("2026-12-16");
  });

  test("seriesOver: true once last occurrence passed or is marked; false if endless", () => {
    const pills = { date: MON, repeat: { unit: "day", every: 1, count: 3 } as RepeatRule };
    expect(seriesOver(pills, "2026-12-09")).toBe(false);
    expect(seriesOver({ ...pills, repeatDone: ["2026-12-09"] }, "2026-12-09")).toBe(true);
    expect(seriesOver(pills, "2026-12-10")).toBe(true);
    expect(seriesOver({ date: MON, repeat: daily }, "2030-01-01")).toBe(false);
  });

  test("in-place edit: finished series stays done, extended series reopens", () => {
    const doneAt = new Date("2026-12-09T18:00:00Z");
    const now = new Date("2026-12-12T09:00:00Z");
    const pills = {
      date: MON,
      repeat: { unit: "day", every: 1, count: 3 } as RepeatRule,
      repeatDone: [MON, "2026-12-08", "2026-12-09"],
      doneAt,
    };
    // Title-only edit — same rule: series stays finished with original doneAt.
    expect(editedSeriesState(pills, pills.repeat, "2026-12-12", now)).toEqual({
      status: "done",
      doneAt,
    });
    // Extended to 5 times — last occurrence is in the future: reopens with null doneAt.
    const longer: RepeatRule = { unit: "day", every: 1, count: 5 };
    expect(editedSeriesState(pills, longer, "2026-12-10", now)).toEqual({
      status: "open",
      doneAt: null,
    });
    // Repeat cleared on finished series — stays done.
    expect(editedSeriesState(pills, null, "2026-12-12", now).status).toBe("done");
    // Still running — stays open after edit.
    const running = { date: MON, repeat: daily, doneAt: null };
    expect(editedSeriesState(running, daily, "2026-12-12", now)).toEqual({
      status: "open",
      doneAt: null,
    });
  });

  test("endless rule has null lastOccurrence and always has a next occurrence", () => {
    expect(lastOccurrence(daily, MON)).toBeNull();
    expect(nextOccurrence(daily, MON, "2030-01-01")).toBe("2030-01-01");
  });
});

describe("on-screen occurrences", () => {
  const task = {
    date: MON,
    repeat: daily,
    repeatDone: ["2026-12-08"],
    repeatSkip: ["2026-12-09"],
  };

  test("skipped occurrence is hidden on its day", () => {
    expect(repeatShownOn(task, "2026-12-08")).toBe(true);
    expect(repeatShownOn(task, "2026-12-09")).toBe(false);
    expect(repeatShownOn({ date: MON, repeat: null }, MON)).toBe(false);
  });

  test("only the marked occurrence is done", () => {
    expect(repeatDoneOn(task, "2026-12-08")).toBe(true);
    expect(repeatDoneOn(task, MON)).toBe(false);
  });

  test("retroactive completion and undo keep sorted order", () => {
    expect(toggleDay(["2026-12-09"], MON)).toEqual([MON, "2026-12-09"]);
    expect(toggleDay([MON, "2026-12-09"], MON)).toEqual(["2026-12-09"]);
    expect(toggleDay(null, MON)).toEqual([MON]);
  });
});

describe("labels and simple repeat presets", () => {
  test("labels", () => {
    expect(repeatLabel(daily, MON)).toBe("Every day");
    expect(repeatLabel({ unit: "day", every: 3 }, MON)).toBe("Every 3 days");
    expect(repeatLabel({ unit: "week", every: 1, weekdays: [0, 2, 4] }, MON)).toBe(
      "Every week · Mon, Wed, Fri",
    );
    expect(repeatLabel({ unit: "week", every: 1, weekdays: [5] }, MON)).toBe("Every Saturday");
    expect(repeatLabel({ unit: "week", every: 2, weekdays: [5] }, MON)).toBe("Every 2 weeks · Sat");
    expect(repeatLabel({ unit: "month", every: 1 }, MON)).toBe("Every month · day 7");
    expect(repeatLabel({ unit: "year", every: 1 }, MON)).toBe("Every year · 7 Dec");
    expect(repeatLabel({ unit: "day", every: 1, count: 21 }, MON)).toBe("Every day · 21 times");
    expect(repeatLabel({ unit: "day", every: 1, until: "2027-01-01" }, MON)).toBe(
      "Every day · until 1 Jan",
    );
  });

  test("a preset is named for the day of the task", () => {
    expect(presetLabel("none", MON)).toBe("No repeat");
    expect(presetLabel("day", MON)).toBe("Every day");
    expect(presetLabel("week", "2026-12-19")).toBe("Every Saturday");
    expect(presetLabel("month", "2026-12-19")).toBe("Every month · day 19");
    expect(presetLabel("year", "2026-12-19")).toBe("Every year · 19 Dec");
  });

  test("preset repeat follows selected day", () => {
    expect(presetRule("week", "2026-12-09")).toEqual({ unit: "week", every: 1, weekdays: [2] });
    expect(presetRule("month", "2026-12-15")).toEqual({ unit: "month", every: 1, monthDay: 15 });
    expect(presetRule("none", MON)).toBeNull();
    expect(presetOf(presetRule("week", MON), MON)).toBe("week");
    expect(presetOf({ unit: "week", every: 1, weekdays: [0, 2] }, MON)).toBeNull();
    expect(presetOf({ unit: "day", every: 1, count: 3 }, MON)).toBeNull();
    expect(presetOf(null, MON)).toBe("none");
  });

  test("rule validation: bounds, weekdays, single end condition", () => {
    expect(
      cleanRule({ unit: "week", every: 0, weekdays: [4, 0, 4, 9], until: "2027-01-01", count: 3 }),
    ).toEqual({ unit: "week", every: 1, weekdays: [0, 4], until: "2027-01-01" });
    expect(cleanRule({ unit: "day", every: 500, monthDay: 3 })).toEqual({ unit: "day", every: 99 });
  });
});

describe("series edit: past preserved, future updated", () => {
  const series: RepeatSeries = {
    date: MON,
    repeat: daily,
    repeatDone: ["2026-12-07", "2026-12-08"],
    repeatSkip: ["2026-12-12"],
  };
  const TODAY = "2026-12-10";

  test("effective day: today unless today's occurrence was already touched → tomorrow", () => {
    expect(editFromDay(series, TODAY, false)).toBe(TODAY);
    expect(editFromDay(series, TODAY, true)).toBe("2026-12-11");
    expect(editFromDay({ ...series, repeatDone: [TODAY] }, TODAY, false)).toBe("2026-12-11");
  });

  test("same rule: old ends yesterday, new starts at next occurrence, marks split", () => {
    const plan = planRepeatEdit(series, daily, TODAY);
    expect(plan).toEqual({
      kind: "split",
      from: TODAY,
      old: {
        repeat: { unit: "day", every: 1, until: "2026-12-09" },
        repeatDone: ["2026-12-07", "2026-12-08"],
        repeatSkip: [],
      },
      next: { date: TODAY, repeat: daily, repeatDone: [], repeatSkip: ["2026-12-12"] },
    });
  });

  test("same rule every 3 days keeps cadence; N times adjusts remaining count", () => {
    const every3: RepeatSeries = { date: MON, repeat: { unit: "day", every: 3, count: 5 } };
    const plan = planRepeatEdit(every3, every3.repeat, TODAY);
    // Occurrences: 7, 10, 13, 16, 19. One before 10th → 4 remaining starting on 10th.
    expect(plan.kind === "split" && plan.next).toMatchObject({
      date: "2026-12-10",
      repeat: { unit: "day", every: 3, count: 4 },
    });
    const later = planRepeatEdit(every3, every3.repeat, "2026-12-11");
    expect(later.kind === "split" && later.next.date).toBe("2026-12-13");
  });

  test("new rule starts on edit day", () => {
    const weekly: RepeatRule = { unit: "week", every: 1, weekdays: [4] };
    const plan = planRepeatEdit(series, weekly, TODAY);
    expect(plan.kind === "split" && plan.next).toMatchObject({ date: TODAY, repeat: weekly });
  });

  test("No repeat leaves one single task on nearest occurrence without marks", () => {
    const plan = planRepeatEdit(series, null, TODAY);
    expect(plan.kind === "split" && plan.next).toEqual({
      date: TODAY,
      repeat: null,
      repeatDone: [],
      repeatSkip: [],
    });
  });

  test("no past occurrences — edits task in place", () => {
    expect(planRepeatEdit({ ...series, date: TODAY }, daily, TODAY)).toEqual({ kind: "inPlace" });
    expect(planRepeatEdit({ ...series, date: "2026-12-20" }, null, TODAY)).toEqual({
      kind: "inPlace",
    });
  });

  test("already finished series — edits task in place", () => {
    const over: RepeatSeries = {
      date: MON,
      repeat: { unit: "day", every: 1, until: "2026-12-08" },
    };
    expect(planRepeatEdit(over, over.repeat, TODAY)).toEqual({ kind: "inPlace" });
  });
});

describe("series occurrence in lists without selected day (#334)", () => {
  const weekly: RepeatRule = { unit: "week", every: 1, weekdays: [0] };

  test("picks today's occurrence or nearest upcoming", () => {
    expect(currentOccurrence({ date: MON, repeat: daily }, "2026-12-12")).toBe("2026-12-12");
    expect(currentOccurrence({ date: MON, repeat: weekly }, "2026-12-12")).toBe("2026-12-14");
  });

  test("series not started yet picks first occurrence", () => {
    expect(currentOccurrence({ date: "2026-12-20", repeat: daily }, "2026-12-12")).toBe(
      "2026-12-20",
    );
  });

  test("skipped occurrence is skipped over", () => {
    const task = { date: MON, repeat: daily, repeatSkip: ["2026-12-12"] };
    expect(currentOccurrence(task, "2026-12-12")).toBe("2026-12-13");
  });

  test("none ahead falls back to last unskipped; non-repeating returns null", () => {
    const repeat: RepeatRule = { unit: "day", every: 1, until: "2026-12-10" };
    expect(currentOccurrence({ date: MON, repeat }, "2026-12-12")).toBe("2026-12-10");
    expect(currentOccurrence({ date: MON, repeat, repeatSkip: ["2026-12-10"] }, "2026-12-12")).toBe(
      "2026-12-09",
    );
    expect(currentOccurrence({ date: MON, repeat: null }, "2026-12-12")).toBeNull();
  });
});

describe("unmarking done on a series from Done section (#334)", () => {
  test("endless series reopens while preserving marks", () => {
    const task = { date: MON, repeat: daily, repeatDone: [MON, "2026-12-08"] };
    expect(reopenedSeries(task, "2026-12-12")).toEqual({ repeatDone: [MON, "2026-12-08"] });
  });

  test("last occurrence today clears its completion mark", () => {
    const repeat: RepeatRule = { unit: "day", every: 1, until: "2026-12-12" };
    const task = { date: MON, repeat, repeatDone: [MON, "2026-12-12"] };
    expect(reopenedSeries(task, "2026-12-12")).toEqual({ repeatDone: [MON] });
  });

  test("series wholly in the past is history — returns null", () => {
    const repeat: RepeatRule = { unit: "day", every: 1, until: "2026-12-10" };
    expect(reopenedSeries({ date: MON, repeat, repeatDone: [MON] }, "2026-12-12")).toBeNull();
  });
});

describe("series edit edge cases (#327)", () => {
  test("yearly from Feb 29 edited in 2027 stays on Feb 29 in leap years", () => {
    const leap: RepeatSeries = { date: "2024-02-29", repeat: { unit: "year", every: 1 } };
    const plan = planRepeatEdit(leap, leap.repeat, "2027-01-10");
    if (plan.kind !== "split") throw new Error("expected a split");
    expect(plan.next.date).toBe("2027-02-28");
    const { repeat, date } = plan.next;
    expect(occursOn(repeat!, date, "2027-02-28")).toBe(true);
    expect(occursOn(repeat!, date, "2028-02-29")).toBe(true);
    expect(occursOn(repeat!, date, "2028-02-28")).toBe(false);
    expect(repeatLabel(repeat!, date)).toContain("29 Feb");
  });

  test("monthly from 31st without explicit monthDay keeps 31st after edit", () => {
    const m31: RepeatSeries = { date: "2026-10-31", repeat: { unit: "month", every: 1 } };
    const plan = planRepeatEdit(m31, m31.repeat, "2026-11-10");
    if (plan.kind !== "split") throw new Error("expected a split");
    expect(plan.next.date).toBe("2026-11-30");
    expect(occursOn(plan.next.repeat!, plan.next.date, "2026-12-31")).toBe(true);
  });

  test("new rule on finished series splits without shifting past occurrences", () => {
    const over: RepeatSeries = {
      date: "2026-12-01",
      repeat: { unit: "day", every: 1, until: "2026-12-05" },
      repeatDone: ["2026-12-02", "2026-12-04"],
    };
    const mondays = { unit: "week" as const, every: 1, weekdays: [0] };
    const plan = planRepeatEdit(over, mondays, "2026-12-14");
    expect(plan).toEqual({
      kind: "split",
      from: "2026-12-14",
      old: {
        repeat: { unit: "day", every: 1, until: "2026-12-05" },
        repeatDone: ["2026-12-02", "2026-12-04"],
        repeatSkip: [],
      },
      next: { date: "2026-12-14", repeat: mondays, repeatDone: [], repeatSkip: [] },
    });
  });
});

describe("date change after selecting repeat (#336)", () => {
  // 2026-12-14 is Monday, 2026-12-15 is Tuesday.
  test("weekly preset shifts to new weekday", () => {
    const rule = presetRule("week", "2026-12-14");
    expect(retargetRule(rule, "2026-12-14", "2026-12-15")).toEqual(
      presetRule("week", "2026-12-15"),
    );
  });
  test("monthly preset shifts to new month day", () => {
    const rule = presetRule("month", "2026-12-14");
    expect(retargetRule(rule, "2026-12-14", "2026-12-15")?.monthDay).toBe(15);
  });
  test("custom rules and daily repeat are left unchanged", () => {
    const custom = { unit: "week" as const, every: 1, weekdays: [2, 4] };
    expect(retargetRule(custom, "2026-12-14", "2026-12-15")).toBe(custom);
    const fixed = { unit: "month" as const, every: 1, monthDay: 1 };
    expect(retargetRule(fixed, "2026-12-14", "2026-12-15")).toBe(fixed);
    const daily = presetRule("day", "2026-12-14");
    expect(retargetRule(daily, "2026-12-14", "2026-12-15")).toBe(daily);
  });
  test("missing date or no repeat stays unchanged", () => {
    expect(retargetRule(null, "2026-12-14", "2026-12-15")).toBeNull();
    const rule = presetRule("week", "2026-12-14");
    expect(retargetRule(rule, "2026-12-14", null)).toBe(rule);
  });
});

test("edit scope is asked only on a live occurrence of a series with other occurrences (#619)", () => {
  const series = { repeat: { unit: "day" as const, every: 2 }, date: "2026-12-01" };
  expect(asksEditScope(series, "2026-12-01")).toBe(true);
  expect(asksEditScope(series, "2026-12-02")).toBe(false);
  expect(asksEditScope({ ...series, repeatSkip: ["2026-12-03"] }, "2026-12-03")).toBe(false);
  const single = { ...series, repeat: { ...series.repeat, until: "2026-12-01" } };
  expect(asksEditScope(single, "2026-12-01")).toBe(false);
});

describe("moving an occurrence for the whole series (#655)", () => {
  test("the weekday or the day of the month follows the new day", () => {
    const weekly: RepeatRule = { unit: "week", every: 1, weekdays: [0, 3] };
    expect(movedRule(weekly, MON, MON, "2026-12-08").weekdays).toEqual([1, 3]);
    expect(movedRule({ unit: "week", every: 1 }, MON, MON, "2026-12-08").weekdays).toEqual([1]);
    const monthly: RepeatRule = { unit: "month", every: 1 };
    expect(movedRule(monthly, MON, MON, "2026-12-09").monthDay).toBe(9);
    expect(movedRule(daily, MON, MON, "2026-12-09")).toEqual(daily);
  });

  test("an end date never falls before the new day", () => {
    const rule: RepeatRule = { ...daily, until: "2026-12-10" };
    expect(movedRule(rule, MON, "2026-12-10", "2026-12-12").until).toBe("2026-12-12");
    expect(movedRule(rule, MON, MON, "2026-12-08").until).toBe("2026-12-10");
  });

  test("the past keeps its days, the rest goes on from the new day with its marks", () => {
    const weekly: RepeatRule = { unit: "week", every: 1, weekdays: [0] };
    const task: RepeatSeries = {
      date: MON,
      repeat: weekly,
      repeatDone: [MON, "2026-12-14"],
      repeatSkip: ["2026-12-21"],
    };
    const plan = planRepeatEdit(task, weekly, "2026-12-14", "2026-12-16");
    if (plan.kind !== "split") throw new Error("expected a split");
    expect(plan.old).toEqual({
      repeat: { ...weekly, until: "2026-12-13" },
      repeatDone: [MON],
      repeatSkip: [],
    });
    expect(plan.next).toEqual({
      date: "2026-12-16",
      repeat: { unit: "week", every: 1, weekdays: [2] },
      repeatDone: ["2026-12-16"],
      repeatSkip: ["2026-12-21"],
    });
  });

  test("the first occurrence moves in place; the days it passes over are not added", () => {
    const task: RepeatSeries = { date: MON, repeat: daily };
    expect(planRepeatEdit(task, daily, MON, "2026-12-09")).toEqual({
      kind: "inPlace",
      moved: { date: "2026-12-09", repeat: daily, repeatDone: [], repeatSkip: [] },
    });
    const earlier = planRepeatEdit(task, daily, "2026-12-10", "2026-12-08");
    expect(earlier.kind === "split" && earlier.next).toMatchObject({
      date: "2026-12-08",
      repeatSkip: ["2026-12-09"],
    });
  });
});

test("the next date passes over skipped days and ends with the series (#655)", () => {
  const task = { date: MON, repeat: daily, repeatSkip: ["2026-12-08"] };
  expect(occurrenceAfter(task, MON)).toBe("2026-12-09");
  const last: RepeatRule = { ...daily, until: "2026-12-08" };
  expect(occurrenceAfter({ ...task, repeat: last }, MON)).toBeNull();
  expect(occurrenceAfter({ date: MON, repeat: null }, MON)).toBeNull();
});
