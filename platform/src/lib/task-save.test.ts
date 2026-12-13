import { describe, expect, test } from "bun:test";
import type { Draft, Row } from "~/data/collections";
import { planRepeatEdit, type RepeatRule } from "./repeat";
import {
  occurrenceMoveDrafts,
  seriesEdit,
  seriesInPlaceDraft,
  seriesSplitDrafts,
  spentAfter,
  type TaskSheetFields,
  taskDraft,
  tomorrowDraft,
} from "./task-save";

const TODAY = "2026-12-10";
const AT = new Date("2026-12-10T09:00:00Z");
const daily: RepeatRule = { unit: "day", every: 1 };

/** Выдуманное дело. */
function task(extra: Partial<Row<"tasks">> = {}): Row<"tasks"> {
  return {
    id: "t1",
    createdAt: new Date("2026-12-01T08:00:00Z"),
    updatedAt: new Date("2026-12-01T08:00:00Z"),
    deletedAt: null,
    title: "Полить цветы",
    note: "",
    projectId: null,
    date: TODAY,
    dayPart: "morning",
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

/** Запись дела как есть — как draftOf: без серверных полей. */
function base(t: Row<"tasks">): Draft<"tasks"> {
  const { createdAt: _c, updatedAt: _u, deletedAt: _d, ...rest } = t;
  return rest;
}

const form = (extra: Partial<TaskSheetFields> = {}): TaskSheetFields => ({
  title: "Полить цветы",
  note: "",
  part: "morning",
  date: TODAY,
  projectId: null,
  repeat: null,
  ...extra,
});

// Другие дела того же дня: место в конце части дня — после order 5.
const others = [task({ id: "o1", order: 5 }), task({ id: "o2", dayPart: "day", order: 9 })];

describe("запись по «Готово»", () => {
  test("новое дело — в конец части дня, с чистым автопереносом", () => {
    const d = taskDraft({
      editing: null,
      form: form({ title: "Купить хлеб", note: "  к ужину ", projectId: "" }),
      id: "n1",
      tasks: others,
      day: TODAY,
      startNow: false,
    });
    expect(d).toMatchObject({
      id: "n1",
      title: "Купить хлеб",
      note: "к ужину",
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

  test("новое дело в «Сейчас» — отметка дня; без даты отметки нет", () => {
    const args = { editing: null, id: "n1", tasks: others, day: TODAY, startNow: true };
    expect(taskDraft({ ...args, form: form() }).nowDay).toBe(TODAY);
    expect(taskDraft({ ...args, form: form({ date: null }) }).nowDay).toBe(null);
  });

  test("правка без смены дня и части — место и автоперенос те же", () => {
    const t = task();
    const d = taskDraft({
      editing: t,
      form: form({ title: "" }),
      id: t.id,
      tasks: others,
      day: TODAY,
      startNow: false,
    });
    expect(d).toMatchObject({
      title: "Полить цветы",
      order: 3,
      firstPlannedDate: "2026-12-08",
      carriedCount: 2,
    });
  });

  test("смена даты — новое место и автоперенос с нуля", () => {
    const t = task();
    const d = taskDraft({
      editing: t,
      form: form({ date: "2026-12-12" }),
      id: t.id,
      tasks: others,
      day: TODAY,
      startNow: false,
    });
    expect(d).toMatchObject({ date: "2026-12-12", order: 1, firstPlannedDate: "2026-12-12" });
    expect(d.carriedCount).toBe(0);
  });

  test("дело становится повторяющимся: без даты — с этого дня; сделанное — сделанный первый раз", () => {
    const done = task({ status: "done", doneAt: AT, date: "2026-12-09" });
    const d = taskDraft({
      editing: done,
      form: form({ date: null, repeat: { unit: "day", every: 1, weekdays: [] } }),
      id: done.id,
      tasks: others,
      day: TODAY,
      startNow: false,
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

describe("правка серии с повтором", () => {
  const series = task({ repeat: daily, date: "2026-12-01" }) as Row<"tasks"> & {
    repeat: RepeatRule;
    date: string;
  };

  test("ничего не поменялось", () => {
    expect(seriesEdit(series, form({ repeat: daily }), true).changed).toBe(false);
  });

  test("название, сферы или правило — поменялось", () => {
    expect(seriesEdit(series, form({ title: "Полить сад", repeat: daily }), true).changed).toBe(
      true,
    );
    expect(seriesEdit(series, form({ repeat: daily }), false).changed).toBe(true);
    const { rule, changed } = seriesEdit(series, form({ repeat: null }), true);
    expect(rule).toBe(null);
    expect(changed).toBe(true);
  });

  test("пустое название оставляет старое, заметка без пробелов по краям", () => {
    const { fields } = seriesEdit(
      series,
      form({ title: "", note: " полив ", repeat: daily }),
      true,
    );
    expect(fields).toEqual({
      title: "Полить цветы",
      note: "полив",
      dayPart: "morning",
      projectId: null,
    });
  });

  test("на месте: другая часть дня — новое место, та же — прежнее", () => {
    const args = {
      base: base(series),
      task: series,
      rule: daily,
      tasks: others,
      today: TODAY,
      at: AT,
    };
    const fields = seriesEdit(series, form({ repeat: daily }), true).fields;
    expect(seriesInPlaceDraft({ ...args, fields }).order).toBe(3);
    const moved = seriesInPlaceDraft({ ...args, fields: { ...fields, dayPart: "day" } });
    expect(moved.dayPart).toBe("day");
    expect(moved.order).toBe(1);
    expect(moved).toMatchObject({ status: "open", doneAt: null, repeat: daily });
  });

  test("на месте: серия кончилась по новому правилу — сделана", () => {
    const ended = { ...daily, until: "2026-12-05" };
    const d = seriesInPlaceDraft({
      base: base(series),
      task: series,
      fields: seriesEdit(series, form({ repeat: ended }), true).fields,
      rule: ended,
      tasks: others,
      today: TODAY,
      at: AT,
    });
    expect(d).toMatchObject({ status: "done", doneAt: AT });
  });

  test("деление: прошлое у старого дела, будущее — новое дело с правкой", () => {
    const weekly: RepeatRule = { unit: "week", every: 1 };
    const plan = planRepeatEdit(series, weekly, TODAY);
    if (plan.kind !== "split") throw new Error("ожидалось деление");
    const fields = { title: "Полить сад", note: "", dayPart: "morning" as const, projectId: null };
    const { old, next } = seriesSplitDrafts({
      base: base(series),
      task: series,
      plan,
      fields,
      nextId: "n2",
      tasks: others,
      at: AT,
    });
    expect(old).toMatchObject({
      id: "t1",
      title: "Полить цветы",
      status: "done",
      doneAt: AT,
      repeat: plan.old.repeat,
    });
    expect(next).toMatchObject({
      id: "n2",
      title: "Полить сад",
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

  test("деление: старая отметка «сделано» не перезаписывается", () => {
    const doneAt = new Date("2026-12-02T10:00:00Z");
    const t = { ...series, doneAt };
    const plan = planRepeatEdit(t, { unit: "week", every: 1 }, TODAY);
    if (plan.kind !== "split") throw new Error("ожидалось деление");
    const { old } = seriesSplitDrafts({
      base: base(t),
      task: t,
      plan,
      fields: seriesEdit(t, form({ repeat: plan.next.repeat }), true).fields,
      nextId: "n2",
      tasks: others,
      at: AT,
    });
    expect(old.doneAt).toBe(doneAt);
  });
});

describe("перенос на завтра", () => {
  test("раз повтора: уходит из своего дня, на завтра — разовое дело", () => {
    const series = task({ repeat: daily, date: "2026-12-01", repeatDone: ["2026-12-02"] });
    const { skip, copy } = occurrenceMoveDrafts({
      base: base(series),
      task: series,
      day: TODAY,
      tomorrow: "2026-12-11",
      copyId: "c1",
      tasks: others,
    });
    expect(skip).toMatchObject({ id: "t1", repeatSkip: [TODAY], repeat: daily });
    expect(copy).toMatchObject({
      id: "c1",
      date: "2026-12-11",
      repeat: null,
      repeatDone: [],
      repeatSkip: [],
      status: "open",
      firstPlannedDate: "2026-12-11",
      carriedCount: 0,
      order: 1,
    });
  });

  test("обычное дело: завтра в конец своей части, «сейчас» не переходит", () => {
    const t = task({ nowDay: TODAY });
    const d = tomorrowDraft(t, "2026-12-11", [
      ...others,
      task({ id: "o3", date: "2026-12-11", order: 4 }),
    ]);
    expect(d).toMatchObject({
      id: "t1",
      date: "2026-12-11",
      order: 5,
      firstPlannedDate: "2026-12-11",
      carriedCount: 0,
      nowDay: null,
    });
    expect("repeat" in d).toBe(false);
  });
});

describe("минуты за день", () => {
  test("добавка к записанному, от 0 до суток", () => {
    expect(spentAfter(30, 15)).toBe(45);
    expect(spentAfter(10, -15)).toBe(0);
    expect(spentAfter(24 * 60 - 5, 15)).toBe(24 * 60);
  });
});
