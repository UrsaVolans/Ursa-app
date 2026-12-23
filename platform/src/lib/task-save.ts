// Pure task-sheet persistence logic (#330): builds records saved on "Готово" (Done),
// series edits (#84), and moving to tomorrow. Execution and toasts live in task-sheet-actions.ts.
import type { Draft, Row } from "~/data/collections";
import type { Day } from "./dates";
import {
  cleanRule,
  editedSeriesState,
  type RepeatEditPlan,
  type RepeatRule,
  sameRule,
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
  startNow,
}: {
  editing: Row<"tasks"> | null;
  form: TaskSheetFields;
  id: string;
  tasks: OrderTasks;
  /** Day on which the sheet was opened. */
  day: Day;
  /** Create task directly in "Сейчас" (Now mode). */
  startNow: boolean;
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
    date,
    order,
    status: editing?.status ?? "open",
    firstPlannedDate: moved ? date : editing.firstPlannedDate,
    carriedCount: moved ? 0 : editing.carriedCount,
    doneAt: editing?.doneAt ?? null,
    rating: editing?.rating ?? null,
    nowDay: editing?.nowDay ?? (startNow && date ? date : null),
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

/** Fields applied to future occurrences of a repeating series: title, note, dayPart, project. */
export type SeriesFields = Pick<TaskDraft, "title" | "note" | "dayPart" | "projectId">;

/**
 * Prepare edits for a repeating series: updated fields, updated rule (null = no repeat),
 * and whether anything actually changed. `sameSpheres` tracks unchanged sphere selection.
 */
export function seriesEdit(
  task: Row<"tasks">,
  form: Omit<TaskSheetFields, "date">,
  sameSpheres: boolean,
): { fields: SeriesFields; rule: RepeatRule | null; changed: boolean } {
  const rule = form.repeat ? cleanRule(form.repeat) : null;
  const fields = {
    title: form.title || task.title,
    note: form.note.trim(),
    dayPart: form.part,
    projectId: form.projectId || null,
  };
  const changed =
    fields.title !== task.title ||
    fields.note !== task.note ||
    fields.dayPart !== task.dayPart ||
    fields.projectId !== task.projectId ||
    !sameSpheres ||
    !sameRule(rule, task.repeat);
  return { fields, rule, changed };
}

/** Series without past occurrences: edit in place. Renaming a finished series keeps it closed. */
export function seriesInPlaceDraft({
  base,
  task,
  fields,
  rule,
  tasks,
  today,
  at,
}: {
  /** Task record stripped of server metadata (draftOf). */
  base: TaskDraft;
  task: Row<"tasks"> & { repeat: RepeatRule; date: Day };
  fields: SeriesFields;
  rule: RepeatRule | null;
  tasks: OrderTasks;
  today: Day;
  /** Completion timestamp when series has ended. */
  at: Date;
}): TaskDraft {
  const part = fields.dayPart as PartKey;
  return {
    ...base,
    ...fields,
    repeat: rule,
    ...editedSeriesState(task, rule, today, at),
    order: part !== task.dayPart ? nextOrderInPart(tasks, task.date, part, task.id) : task.order,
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
 * "Only this time" (#619): the series skips `day`, and an edited copy takes its place there.
 * Today and later the copy is a one-off task. In the past it is a finished series of one
 * occurrence, so a missed day stays missed instead of being carried over to today.
 */
export function occurrenceEditDrafts({
  base,
  task,
  day,
  today,
  fields,
  copyId,
  tasks,
  at,
}: {
  base: TaskDraft;
  task: Row<"tasks"> & { repeat: RepeatRule };
  /** Day of the edited occurrence. */
  day: Day;
  today: Day;
  fields: SeriesFields;
  copyId: string;
  tasks: OrderTasks;
  at: Date;
}): { skip: TaskDraft; copy: TaskDraft } {
  const done = !!task.repeatDone?.includes(day);
  const past = day < today;
  return {
    skip: {
      ...base,
      repeatDone: (task.repeatDone ?? []).filter((d) => d !== day),
      repeatSkip: toggleDay(task.repeatSkip, day),
    },
    copy: {
      ...base,
      ...fields,
      id: copyId,
      date: day,
      repeat: past ? cleanRule({ ...task.repeat, until: day, count: null }) : null,
      repeatDone: past && done ? [day] : [],
      repeatSkip: [],
      status: past || done ? "done" : "open",
      doneAt: past || done ? at : null,
      rating: null,
      nowDay: task.nowDay === day ? day : null,
      firstPlannedDate: day,
      carriedCount: 0,
      order:
        fields.dayPart === task.dayPart
          ? task.order
          : nextOrderInPart(tasks, day, fields.dayPart as PartKey, copyId),
    },
  };
}

/**
 * Move one occurrence of a repeating task to tomorrow: skips it on its original day (`skip`)
 * and creates a one-off copy `copyId` (`copy`). Server persists `skip` before `copy`.
 */
export function occurrenceMoveDrafts({
  base,
  task,
  day,
  tomorrow,
  copyId,
  tasks,
}: {
  base: TaskDraft;
  task: Row<"tasks">;
  /** Day of the occurrence being moved. */
  day: Day;
  tomorrow: Day;
  copyId: string;
  tasks: OrderTasks;
}): { skip: TaskDraft; copy: TaskDraft } {
  return {
    skip: { ...base, repeatSkip: toggleDay(task.repeatSkip, day) },
    copy: {
      ...base,
      id: copyId,
      date: tomorrow,
      repeat: null,
      repeatDone: [],
      repeatSkip: [],
      status: "open",
      doneAt: null,
      rating: null,
      nowDay: null,
      firstPlannedDate: tomorrow,
      carriedCount: 0,
      order: nextOrderInPart(tasks, tomorrow, task.dayPart, copyId),
    },
  };
}

/**
 * Move regular task to tomorrow. Matches date-change rules (#331): appends to end of its
 * day part on tomorrow; "сейчас" is specific to today and does not carry over.
 */
export function tomorrowDraft(task: Row<"tasks">, tomorrow: Day, tasks: OrderTasks): TaskDraft {
  return {
    id: task.id,
    title: task.title,
    note: task.note,
    projectId: task.projectId,
    dayPart: task.dayPart,
    date: tomorrow,
    order: nextOrderInPart(tasks, tomorrow, (task.dayPart as PartKey) || "any", task.id),
    status: task.status,
    firstPlannedDate: tomorrow,
    carriedCount: 0,
    doneAt: task.doneAt,
    rating: task.rating,
    nowDay: null,
    orderS: task.orderS,
    orderP: task.orderP,
    orderN: task.orderN,
  };
}

/** Total daily minutes after applying `delta` to `had`, clamped between 0 and 24 hours (#335). */
export function spentAfter(had: number, delta: number): number {
  return Math.min(24 * 60, Math.max(0, had + delta));
}
