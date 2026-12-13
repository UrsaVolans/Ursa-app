// Записи шторки дела без экрана (#330): что уходит на сервер по «Готово», при правке серии
// с повтором (#84) и при переносе на завтра. Сохраняет и показывает тосты — task-sheet-actions.ts.
import type { Draft, Row } from "~/data/collections";
import type { Day } from "./dates";
import {
  cleanRule,
  editedSeriesState,
  type RepeatEditPlan,
  type RepeatRule,
  sameRule,
  toggleDay,
} from "./repeat";
import { nextOrderInPart } from "./task-sheet";
import type { PartKey } from "./today-board";

type TaskDraft = Draft<"tasks">;
/** Дела, среди которых ищется место в конце части дня. */
type OrderTasks = Parameters<typeof nextOrderInPart>[0];

/** Поля формы шторки. title — уже без пробелов по краям. */
export type TaskSheetFields = {
  title: string;
  note: string;
  part: PartKey;
  date: Day | null;
  projectId: string | null;
  repeat: RepeatRule | null;
};

/**
 * Запись нового или правленого дела (не серии). Новое место в части дня — если дело новое
 * или сменились часть дня или дата. Дело с повтором начинается с даты дела, без даты — с day.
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
  /** День, на котором открыта шторка. */
  day: Day;
  /** Новое дело сразу в «Сейчас» (режим now). */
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
    // Дело становится повторяющимся: начало серии — его дата (без даты — этот день).
    draft.repeat = cleanRule(form.repeat);
    draft.date = date ?? day;
    draft.firstPlannedDate = draft.date;
    if (editing?.status === "done") {
      // Сделанное дело — сделанный первый раз серии.
      draft.status = "open";
      draft.doneAt = null;
      draft.repeatDone = editing.date ? [editing.date] : [];
    }
  }
  return draft;
}

/** Что правится у будущих разов серии: название, заметка, часть дня, проект. */
export type SeriesFields = Pick<TaskDraft, "title" | "note" | "dayPart" | "projectId">;

/**
 * Правка серии с повтором: новые поля, правило после правки (null — «Без повтора»)
 * и поменялось ли что-нибудь вообще. sameSpheres — сферы те же, что при открытии.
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

/** Серия без прошлого: правим само дело. Кончившаяся после правки названия не открывается снова. */
export function seriesInPlaceDraft({
  base,
  task,
  fields,
  rule,
  tasks,
  today,
  at,
}: {
  /** Запись дела как есть (draftOf). */
  base: TaskDraft;
  task: Row<"tasks"> & { repeat: RepeatRule; date: Day };
  fields: SeriesFields;
  rule: RepeatRule | null;
  tasks: OrderTasks;
  today: Day;
  /** Время отметки «сделано», если серия кончилась. */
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
 * Деление серии: прошлое — у старого дела (серия кончилась, дело «сделано» целиком),
 * будущее — новое дело nextId с правкой. Обе записи сервер пишет одной транзакцией (#336).
 */
export function seriesSplitDrafts({
  base,
  task,
  plan,
  fields,
  nextId,
  tasks,
  at,
}: {
  base: TaskDraft;
  task: Row<"tasks">;
  plan: Extract<RepeatEditPlan, { kind: "split" }>;
  fields: SeriesFields;
  nextId: string;
  tasks: OrderTasks;
  /** Время отметки «сделано» у старого дела, если её ещё нет. */
  at: Date;
}): { old: TaskDraft; next: TaskDraft } {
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
      status: "open",
      doneAt: null,
      rating: null,
      nowDay: null,
      firstPlannedDate: plan.next.date,
      carriedCount: 0,
      order: nextOrderInPart(tasks, plan.next.date, fields.dayPart as PartKey, nextId),
    },
  };
}

/**
 * «Перенести этот раз на завтра» у дела с повтором: раз уходит из своего дня (skip),
 * на завтра — разовое дело copyId (copy). Сначала пишется skip, потом copy.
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
  /** День раза, который переносим. */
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
 * «Перенести на завтра» у обычного дела. Как при смене даты (#331): в конец своей части дня
 * на завтра, а «сейчас» — отметка сегодняшнего дня, на завтра она не переходит.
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

/** Минуты за день после добавки delta к уже записанным had: от 0 до суток (#335). */
export function spentAfter(had: number, delta: number): number {
  return Math.min(24 * 60, Math.max(0, had + delta));
}
