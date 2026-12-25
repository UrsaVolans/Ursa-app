import { describe, expect, test } from "bun:test";
import type { Draft, Row } from "~/data/collections";
import { planRepeatEdit, type RepeatRule } from "./repeat";
import {
  occurrenceEditDrafts,
  seriesEdit,
  seriesEndDraft,
  seriesInPlaceDraft,
  seriesSplitDrafts,
  spentAfter,
  type TaskSheetFields,
  taskDraft,
  todayPatch,
  undatedDraft,
} from "./task-save";

const TODAY = "2026-12-10";
const AT = new Date("2026-12-10T09:00:00Z");
const daily: RepeatRule = { unit: "day", every: 1 };

/** Fictitious task fixture. */
function task(extra: Partial<Row<"tasks">> = {}): Row<"tasks"> {
  return {
    id: "t1",
    createdAt: new Date("2026-12-01T08:00:00Z"),
    updatedAt: new Date("2026-12-01T08:00:00Z"),
    deletedAt: null,
    title: "Water the plants",
    note: "",
    projectId: null,
    date: TODAY,
    dayPart: "morning",
    time: null,
    order: 3,
    orderS: null,
    orderP: null,
    orderN: null,
    status: "open",
    doneAt: null,
    rating: null,
    firstPlannedDate: "2026-12-08",
    carriedCount: 2,
    nowDay: null,
    repeat: null,
    repeatDone: [],
    repeatSkip: [],
    ...extra,
  };
}

/** Task record stripped of server timestamps (matches draftOf). */
function base(t: Row<"tasks">): Draft<"tasks"> {
  const { createdAt: _c, updatedAt: _u, deletedAt: _d, ...rest } = t;
  return rest;
}

const form = (extra: Partial<TaskSheetFields> = {}): TaskSheetFields => ({
  title: "Water the plants",
  note: "",
  part: "morning",
  time: null,
  date: TODAY,
  projectId: null,
  repeat: null,
  ...extra,
});

// Other tasks on the same day: appending to end of day part places after order 5.
const others = [task({ id: "o1", order: 5 }), task({ id: "o2", dayPart: "day", order: 9 })];

describe("saving a task", () => {
  test("new task appends to end of day part with zero carriedCount", () => {
    const d = taskDraft({
      editing: null,
      form: form({ title: "Buy bread", note: "  for dinner ", projectId: "" }),
      id: "n1",
      tasks: others,
      day: TODAY,
    });
    expect(d).toMatchObject({
      id: "n1",
      title: "Buy bread",
      note: "for dinner",
      projectId: null,
      dayPart: "morning",
      date: TODAY,
      order: 6,
      status: "open",
      firstPlannedDate: TODAY,
      carriedCount: 0,
      nowDay: null,
    });
    expect(d.repeat).toBeUndefined();
  });

  test("editing without changing date or part preserves order and carriedCount", () => {
    const t = task();
    const d = taskDraft({
      editing: t,
      form: form({ title: "" }),
      id: t.id,
      tasks: others,
      day: TODAY,
    });
    expect(d).toMatchObject({
      title: "Water the plants",
      order: 3,
      firstPlannedDate: "2026-12-08",
      carriedCount: 2,
    });
  });

  test("changing date moves to end of target day part and resets carriedCount", () => {
    const t = task();
    const d = taskDraft({
      editing: t,
      form: form({ date: "2026-12-12" }),
      id: t.id,
      tasks: others,
      day: TODAY,
    });
    expect(d).toMatchObject({ date: "2026-12-12", order: 1, firstPlannedDate: "2026-12-12" });
    expect(d.carriedCount).toBe(0);
  });

  test("making task repeating: dateless starts today; done task becomes first done occurrence", () => {
    const done = task({ status: "done", doneAt: AT, date: "2026-12-09" });
    const d = taskDraft({
      editing: done,
      form: form({ date: null, repeat: { unit: "day", every: 1, weekdays: [] } }),
      id: done.id,
      tasks: others,
      day: TODAY,
    });
    expect(d).toMatchObject({
      date: TODAY,
      firstPlannedDate: TODAY,
      status: "open",
      doneAt: null,
      repeatDone: ["2026-12-09"],
    });
    expect(d.repeat?.unit).toBe("day");
  });
});

describe("editing repeating series", () => {
  const series = task({ repeat: daily, date: "2026-12-01" }) as Row<"tasks"> & {
    repeat: RepeatRule;
    date: string;
  };

  test("detects no changes", () => {
    expect(seriesEdit(series, form({ repeat: daily }), TODAY, true).changed).toBe(false);
  });

  test("title, spheres, or rule changes flag dirty state", () => {
    expect(
      seriesEdit(series, form({ title: "Water the garden", repeat: daily }), TODAY, true).changed,
    ).toBe(true);
    expect(seriesEdit(series, form({ repeat: daily }), TODAY, false).changed).toBe(true);
    const { rule, changed } = seriesEdit(series, form({ repeat: null }), TODAY, true);
    expect(rule).toBe(null);
    expect(changed).toBe(true);
  });

  test("empty title keeps previous title; note whitespace is trimmed", () => {
    const { fields } = seriesEdit(
      series,
      form({ title: "", note: " in the evening ", repeat: daily }),
      TODAY,
      true,
    );
    expect(fields).toEqual({
      title: "Water the plants",
      note: "in the evening",
      dayPart: "morning",
      time: null,
      projectId: null,
    });
  });

  test("in-place: changed part gets new order; unchanged part keeps order", () => {
    const args = {
      base: base(series),
      task: series,
      rule: daily,
      tasks: others,
      today: TODAY,
      at: AT,
    };
    const fields = seriesEdit(series, form({ repeat: daily }), TODAY, true).fields;
    expect(seriesInPlaceDraft({ ...args, fields }).order).toBe(3);
    const moved = seriesInPlaceDraft({ ...args, fields: { ...fields, dayPart: "day" } });
    expect(moved.dayPart).toBe("day");
    expect(moved.order).toBe(1);
    expect(moved).toMatchObject({ status: "open", doneAt: null, repeat: daily });
  });

  test("in-place: series ending under updated rule becomes done", () => {
    const ended = { ...daily, until: "2026-12-05" };
    const d = seriesInPlaceDraft({
      base: base(series),
      task: series,
      fields: seriesEdit(series, form({ repeat: ended }), TODAY, true).fields,
      rule: ended,
      tasks: others,
      today: TODAY,
      at: AT,
    });
    expect(d).toMatchObject({ status: "done", doneAt: AT });
  });

  test("split: history stays on old task; future moves to new edited task", () => {
    const weekly: RepeatRule = { unit: "week", every: 1 };
    const plan = planRepeatEdit(series, weekly, TODAY);
    if (plan.kind !== "split") throw new Error("expected a split");
    const fields = {
      title: "Water the garden",
      note: "",
      dayPart: "morning" as const,
      time: null,
      projectId: null,
    };
    const { old, next } = seriesSplitDrafts({
      base: base(series),
      task: series,
      plan,
      fields,
      nextId: "n2",
      tasks: others,
      today: TODAY,
      at: AT,
    });
    expect(old).toMatchObject({
      id: "t1",
      title: "Water the plants",
      status: "done",
      doneAt: AT,
      repeat: plan.old.repeat,
    });
    expect(next).toMatchObject({
      id: "n2",
      title: "Water the garden",
      date: TODAY,
      repeat: plan.next.repeat,
      status: "open",
      doneAt: null,
      firstPlannedDate: TODAY,
      carriedCount: 0,
      nowDay: null,
      order: 6,
    });
  });

  test("split: existing doneAt on old task is preserved", () => {
    const doneAt = new Date("2026-12-02T10:00:00Z");
    const t = { ...series, doneAt };
    const plan = planRepeatEdit(t, { unit: "week", every: 1 }, TODAY);
    if (plan.kind !== "split") throw new Error("expected a split");
    const { old } = seriesSplitDrafts({
      base: base(t),
      task: t,
      plan,
      fields: seriesEdit(t, form({ repeat: plan.next.repeat }), TODAY, true).fields,
      nextId: "n2",
      tasks: others,
      today: TODAY,
      at: AT,
    });
    expect(old.doneAt).toBe(doneAt);
  });
});

describe("only this time (#619)", () => {
  const series = {
    ...task({ repeatDone: ["2026-12-02", TODAY] }),
    repeat: daily,
    date: "2026-12-01",
  };
  const edit = (day: string, extra: Partial<TaskSheetFields> = {}) =>
    occurrenceEditDrafts({
      base: base(series),
      task: series,
      day,
      today: TODAY,
      fields: seriesEdit(series, form({ repeat: daily, title: "Once", ...extra }), TODAY, true)
        .fields,
      copyId: "c1",
      tasks: others,
      at: AT,
    });

  test("today: one-off copy keeps the mark; the series only skips the day", () => {
    const { skip, copy } = edit(TODAY);
    expect(skip).toMatchObject({
      id: "t1",
      title: series.title,
      repeat: daily,
      repeatDone: ["2026-12-02"],
      repeatSkip: [TODAY],
    });
    expect(copy).toMatchObject({ id: "c1", title: "Once", date: TODAY, repeat: null });
    expect(copy).toMatchObject({ status: "done", doneAt: AT, repeatDone: [] });
    expect(edit("2026-12-12").copy).toMatchObject({ status: "open", doneAt: null });
  });

  test("past missed day: finished series of one occurrence, nothing to carry over", () => {
    expect(edit("2026-12-05").copy).toMatchObject({
      date: "2026-12-05",
      repeat: { unit: "day", every: 1, until: "2026-12-05" },
      repeatDone: [],
      status: "done",
    });
  });
});

describe("moving, ending and undating a series (#655)", () => {
  const weekly: RepeatRule = { unit: "week", every: 1, weekdays: [3] };
  // 2026-12-10 is Thursday
  const series = {
    ...task({
      repeat: weekly,
      date: "2026-11-26",
      repeatDone: ["2026-12-03"],
      repeatSkip: ["2026-12-17"],
      projectId: "p1",
    }),
    repeat: weekly,
    date: "2026-11-26",
  };
  const fields = {
    title: "Water the plants",
    note: "",
    dayPart: "morning" as const,
    time: null,
    projectId: "p1",
  };

  test("a new date alone is a change and names the day the series moves to", () => {
    const same = form({ repeat: weekly, projectId: "p1" });
    expect(seriesEdit(series, same, TODAY, true)).toMatchObject({ to: TODAY, changed: false });
    const moved = seriesEdit(series, { ...same, date: "2026-12-11" }, TODAY, true);
    expect(moved).toMatchObject({ to: "2026-12-11", changed: true });
  });

  test("only this time to another day: the series skips the day, the copy stands on the new one", () => {
    const { skip, copy } = occurrenceEditDrafts({
      base: base(series),
      task: series,
      day: TODAY,
      to: "2026-12-11",
      today: TODAY,
      fields,
      copyId: "c1",
      tasks: [...others, task({ id: "o3", date: "2026-12-11", order: 4 })],
      at: AT,
    });
    expect(skip).toMatchObject({ id: "t1", repeat: weekly, repeatSkip: [TODAY, "2026-12-17"] });
    expect(copy).toMatchObject({
      id: "c1",
      date: "2026-12-11",
      repeat: null,
      status: "open",
      firstPlannedDate: "2026-12-11",
      carriedCount: 0,
      order: 5,
    });
  });

  test("a series that starts on another day moves in place", () => {
    const first = { ...series, date: TODAY, repeatDone: [], repeatSkip: [] };
    const plan = planRepeatEdit(first, weekly, TODAY, "2026-12-11");
    if (plan.kind !== "inPlace" || !plan.moved) throw new Error("expected a move in place");
    const d = seriesInPlaceDraft({
      base: base(first),
      task: first,
      fields,
      rule: plan.moved.repeat,
      moved: plan.moved,
      tasks: others,
      today: TODAY,
      at: AT,
    });
    expect(d).toMatchObject({
      id: "t1",
      date: "2026-12-11",
      firstPlannedDate: "2026-12-11",
      carriedCount: 0,
      repeat: { unit: "week", weekdays: [4] },
      status: "open",
      order: 1,
    });
  });

  test("end of the series keeps the earlier days; nothing left gives null", () => {
    expect(seriesEndDraft(base(series), series, TODAY, AT)).toMatchObject({
      id: "t1",
      repeat: { ...weekly, until: "2026-12-09" },
      repeatDone: ["2026-12-03"],
      repeatSkip: [],
      status: "done",
      doneAt: AT,
    });
    expect(seriesEndDraft(base(series), series, "2026-11-26", AT)).toBeNull();
  });

  test("moved to Inbox: one open task without a date and a rule, in the same project", () => {
    const d = undatedDraft({ base: base(series), fields, id: "n1", tasks: others });
    expect(d).toMatchObject({
      id: "n1",
      projectId: "p1",
      date: null,
      repeat: null,
      repeatDone: [],
      repeatSkip: [],
      status: "open",
      firstPlannedDate: null,
      carriedCount: 0,
      nowDay: null,
      order: 1,
    });
  });
});

test("+ Today puts the task at the end of its part of the day (#655)", () => {
  expect(todayPatch({ id: "n1", dayPart: "morning" }, others, TODAY)).toEqual({
    id: "n1",
    date: TODAY,
    firstPlannedDate: TODAY,
    carriedCount: 0,
    order: 6,
  });
});

describe("daily minutes", () => {
  test("applies delta on top of saved time, clamped from 0 to 24h", () => {
    expect(spentAfter(30, 15)).toBe(45);
    expect(spentAfter(10, -15)).toBe(0);
    expect(spentAfter(24 * 60 - 5, 15)).toBe(24 * 60);
  });
});

describe("time of a task (#665)", () => {
  const weekly: RepeatRule = { unit: "week", every: 1, weekdays: [3] };
  const series = {
    ...task({ repeat: weekly, date: "2026-11-26", repeatDone: ["2026-12-03"], time: "10:00" }),
    repeat: weekly,
    date: "2026-11-26",
  };
  const at11 = form({ repeat: weekly, time: "11:00" });
  const { fields, changed } = seriesEdit(series, at11, TODAY, true);
  const common = { base: base(series), task: series, fields, tasks: others, today: TODAY, at: AT };

  test("one task: the sheet writes the time and clears it", () => {
    const args = { id: "t1", tasks: others, day: TODAY };
    const timed = form({ part: "day", time: "14:30" });
    expect(taskDraft({ ...args, editing: null, form: timed })).toMatchObject({
      dayPart: "day",
      time: "14:30",
    });
    const was = task({ dayPart: "day", time: "14:30" });
    expect(taskDraft({ ...args, editing: was, form: form({ part: "evening" }) })).toMatchObject({
      dayPart: "evening",
      time: null,
    });
  });

  test("a series: a new time is a change", () => {
    expect(changed).toBe(true);
    const same = form({ repeat: weekly, time: "10:00" });
    expect(seriesEdit(series, same, TODAY, true).changed).toBe(false);
  });

  test("only this time: the day gets the new time, the series keeps its own", () => {
    const { skip, copy } = occurrenceEditDrafts({ ...common, day: TODAY, copyId: "c1" });
    expect([skip.time, copy.time]).toEqual(["10:00", "11:00"]);
  });

  test("this and future: the past stays at the old time", () => {
    const plan = planRepeatEdit(series, weekly, TODAY);
    if (plan.kind !== "split") throw new Error("expected a split");
    const { old, next } = seriesSplitDrafts({ ...common, plan, nextId: "n2" });
    expect([old.time, next.time]).toEqual(["10:00", "11:00"]);
    expect(seriesInPlaceDraft({ ...common, rule: weekly }).time).toBe("11:00");
  });

  test("moved to Inbox: no date, no time, the same part", () => {
    const d = undatedDraft({ base: base(series), fields, id: "n1", tasks: others });
    expect(d).toMatchObject({ date: null, time: null, dayPart: "morning" });
  });
});
