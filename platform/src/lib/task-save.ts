// Pure task-sheet persistence logic (#330, #655): the records written by "Save", "Move to Inbox"
// and "Delete", for one task and for a series (#84). Execution and toasts live in
// components/today/task-sheet-actions.ts.
import type { Draft, Row } from "~/data/collections";
import { addDays, type Day } from "./dates";
import {
  cleanRule,
  editedSeriesState,
  movedRule,
  occurrencesBetween,
  type RepeatEditPlan,
  type RepeatRule,
  sameRule,
  type SeriesPart,
  seriesOver,
  toggleDay,
} from "./repeat";
import { nextOrderInPart } from "./task-sheet";
import type { PartKey } from "./today-board";

type TaskDraft = Draft<"tasks">;
/** Existing tasks used to find the append position at the end of a day part. */
type OrderTasks = Parameters<typeof nextOrderInPart>[0];

/** Sheet form fields; `title` is already trimmed. */
export type TaskSheetFields = {
  title: string;
  note: string;
  part: PartKey;
  /** HH:MM, always inside `part`; none without a date */
  time: string | null;
  date: Day | null;
  projectId: string | null;
  repeat: RepeatRule | null;
};

/**
 * Build payload for a new or edited regular task. Assigns new end-of-part order when
 * creating or changing part/date. Repeating tasks anchor at task date, or `day` if dateless.
 */
export function taskDraft({
  editing,
  form,
  id,
  tasks,
  day,
}: {
  editing: Row<"tasks"> | null;
  form: TaskSheetFields;
  id: string;
  tasks: OrderTasks;
  /** Day on which the sheet was opened. */
  day: Day;
}): TaskDraft {
  const { date, part: dayPart } = form;
  const needOrder = !editing || editing.dayPart !== dayPart || editing.date !== date;
  const order = needOrder ? nextOrderInPart(tasks, date, dayPart, id) : (editing?.order ?? null);
  const moved = !editing || editing.date !== date;

  const draft: TaskDraft = {
    id,
    title: form.title || (editing?.title ?? ""),
    note: form.note.trim(),
    projectId: form.projectId || null,
    dayPart,
    time: form.time,
    date,
    order,
    status: editing?.status ?? "open",
    firstPlannedDate: moved ? date : editing.firstPlannedDate,
    carriedCount: moved ? 0 : editing.carriedCount,
    doneAt: editing?.doneAt ?? null,
    rating: editing?.rating ?? null,
    nowDay: editing?.nowDay ?? null,
    orderS: editing?.orderS ?? null,
    orderP: editing?.orderP ?? null,
    orderN: editing?.orderN ?? null,
  };
  if (form.repeat) {
    // Task becomes repeating: series starts at its date (or this day if dateless).
    draft.repeat = cleanRule(form.repeat);
    draft.date = date ?? day;
    draft.firstPlannedDate = draft.date;
    if (editing?.status === "done") {
      // A previously done task becomes the first completed occurrence of the series.
      draft.status = "open";
      draft.doneAt = null;
      draft.repeatDone = editing.date ? [editing.date] : [];
    }
  }
  return draft;
}

/** Fields of one task that a series edit may change besides its day and rule. */
export type SeriesFields = Pick<TaskDraft, "title" | "note" | "dayPart" | "time" | "projectId">;

type Series = Row<"tasks"> & { repeat: RepeatRule; date: Day };

/**
 * Prepare edits for a repeating series: updated fields, updated rule (null = no repeat), the new
 * day of the opened occurrence, and whether anything actually changed.
 */
export function seriesEdit(
  task: Row<"tasks">,
  form: TaskSheetFields,
  /** Day of the opened occurrence */
  day: Day,
  /** The sphere selection is as it was */
  sameSpheres: boolean,
): { fields: SeriesFields; rule: RepeatRule | null; to: Day; changed: boolean } {
  const rule = form.repeat ? cleanRule(form.repeat) : null;
  const to = form.date ?? day;
  const fields = {
    title: form.title || task.title,
    note: form.note.trim(),
    dayPart: form.part,
    time: form.time,
    projectId: form.projectId || null,
  };
  const changed =
    fields.title !== task.title ||
    fields.note !== task.note ||
    fields.dayPart !== task.dayPart ||
    fields.time !== task.time ||
    fields.projectId !== task.projectId ||
    to !== day ||
    !sameSpheres ||
    !sameRule(rule, task.repeat);
  return { fields, rule, to, changed };
}

/** Series without past occurrences: edit in place. Renaming a finished series keeps it closed. */
export function seriesInPlaceDraft({
  base,
  task,
  fields,
  rule,
  moved,
  tasks,
  today,
  at,
}: {
  /** Task record stripped of server metadata (draftOf). */
  base: TaskDraft;
  task: Series;
  fields: SeriesFields;
  rule: RepeatRule | null;
  /** The series starts on another day from now on. */
  moved?: SeriesPart;
  tasks: OrderTasks;
  today: Day;
  /** Completion timestamp when series has ended. */
  at: Date;
}): TaskDraft {
  const part = fields.dayPart as PartKey;
  const next = moved ? { ...task, ...moved, repeat: moved.repeat ?? task.repeat } : task;
  return {
    ...base,
    ...fields,
    repeat: rule,
    ...(moved ? { ...moved, firstPlannedDate: moved.date, carriedCount: 0 } : {}),
    ...editedSeriesState(next, moved ? moved.repeat : rule, today, at),
    order:
      moved || part !== task.dayPart
        ? nextOrderInPart(tasks, next.date, part, task.id)
        : task.order,
  };
}

/**
 * Split series: past remains on old task (series ended, task marked done overall),
 * while future moves to a new `nextId` task with edits. Server writes both in one transaction (#336).
 */
export function seriesSplitDrafts({
  base,
  task,
  plan,
  fields,
  nextId,
  tasks,
  today,
  at,
}: {
  base: TaskDraft;
  task: Row<"tasks">;
  plan: Extract<RepeatEditPlan, { kind: "split" }>;
  fields: SeriesFields;
  nextId: string;
  tasks: OrderTasks;
  today: Day;
  /** Completion timestamp on old task, preserved if already set. */
  at: Date;
}): { old: TaskDraft; next: TaskDraft } {
  // Split at a past occurrence of a finished series: the new part is finished as well.
  const nextOver = seriesOver(plan.next, today);
  return {
    old: {
      ...base,
      repeat: plan.old.repeat,
      repeatDone: plan.old.repeatDone,
      repeatSkip: plan.old.repeatSkip,
      status: "done",
      doneAt: task.doneAt ?? at,
    },
    next: {
      ...base,
      ...fields,
      id: nextId,
      date: plan.next.date,
      repeat: plan.next.repeat,
      repeatDone: plan.next.repeatDone,
      repeatSkip: plan.next.repeatSkip,
      status: nextOver ? "done" : "open",
      doneAt: nextOver ? at : null,
      rating: null,
      nowDay: null,
      firstPlannedDate: plan.next.date,
      carriedCount: 0,
      order: nextOrderInPart(tasks, plan.next.date, fields.dayPart as PartKey, nextId),
    },
  };
}

/**
 * "Only this time" (#619): the series skips `day`, and an edited copy stands on `to` instead.
 * Today and later the copy is a one-off task. In the past it is a finished series of one
 * occurrence, so a missed day stays missed instead of being carried over to today.
 */
export function occurrenceEditDrafts({
  base,
  task,
  day,
  to = day,
  today,
  fields,
  copyId,
  tasks,
  at,
}: {
  base: TaskDraft;
  task: Series;
  /** Day of the edited occurrence. */
  day: Day;
  /** Its new day, when the edit moves it. */
  to?: Day;
  today: Day;
  fields: SeriesFields;
  copyId: string;
  tasks: OrderTasks;
  at: Date;
}): { skip: TaskDraft; copy: TaskDraft } {
  const done = !!task.repeatDone?.includes(day);
  const past = to < today;
  const one = { ...movedRule(task.repeat, task.date, day, to), until: to, count: null };
  return {
    skip: skipDraft(base, task, day),
    copy: {
      ...base,
      ...fields,
      id: copyId,
      date: to,
      repeat: past ? cleanRule(one) : null,
      repeatDone: past && done ? [to] : [],
      repeatSkip: [],
      status: past || done ? "done" : "open",
      doneAt: past || done ? at : null,
      rating: null,
      nowDay: to === day && task.nowDay === day ? day : null,
      firstPlannedDate: to,
      carriedCount: 0,
      order:
        to === day && fields.dayPart === task.dayPart
          ? task.order
          : nextOrderInPart(tasks, to, fields.dayPart as PartKey, copyId),
    },
  };
}

/** The series passes over `day`: its mark goes, the other days stay. */
export function skipDraft(base: TaskDraft, task: Row<"tasks">, day: Day): TaskDraft {
  return {
    ...base,
    repeatDone: (task.repeatDone ?? []).filter((d) => d !== day),
    repeatSkip: task.repeatSkip?.includes(day) ? task.repeatSkip : toggleDay(task.repeatSkip, day),
  };
}

/** The series ends the day before `from`; null when nothing of it is left. */
export function seriesEndDraft(
  base: TaskDraft,
  task: Series,
  from: Day,
  at: Date,
): TaskDraft | null {
  const last = addDays(from, -1);
  if (!occurrencesBetween(task.repeat, task.date, task.date, last).length) return null;
  const before = (d: Day) => d < from;
  return {
    ...base,
    repeat: cleanRule({ ...task.repeat, until: last, count: null }),
    repeatDone: (task.repeatDone ?? []).filter(before),
    repeatSkip: (task.repeatSkip ?? []).filter(before),
    status: "done",
    doneAt: task.doneAt ?? at,
  };
}

/** One undated task out of a repeating one: "Move to Inbox" for a day or for the whole series. */
export function undatedDraft({
  base,
  fields,
  id,
  tasks,
}: {
  base: TaskDraft;
  fields: SeriesFields;
  id: string;
  tasks: OrderTasks;
}): TaskDraft {
  return {
    ...base,
    ...fields,
    id,
    date: null,
    time: null,
    repeat: null,
    repeatDone: [],
    repeatSkip: [],
    status: "open",
    doneAt: null,
    rating: null,
    nowDay: null,
    firstPlannedDate: null,
    carriedCount: 0,
    order: nextOrderInPart(tasks, null, fields.dayPart as PartKey, id),
  };
}

/** "+ Today" in Inbox: the task goes to the end of its part of the day. */
export function todayPatch(
  task: { id: string; dayPart: string },
  tasks: OrderTasks,
  day: Day,
): Pick<TaskDraft, "id" | "date" | "firstPlannedDate" | "carriedCount" | "order"> {
  return {
    id: task.id,
    date: day,
    firstPlannedDate: day,
    carriedCount: 0,
    order: nextOrderInPart(tasks, day, (task.dayPart || "any") as PartKey, task.id),
  };
}

/** Total daily minutes after applying `delta` to `had`, clamped between 0 and 24 hours (#335). */
export function spentAfter(had: number, delta: number): number {
  return Math.min(24 * 60, Math.max(0, had + delta));
}
