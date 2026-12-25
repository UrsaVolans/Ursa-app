// What the task sheet writes (#330, #655): "Save" of one task and of a series (#84), "Move to
// Inbox" and "Delete" of one day or of the series. Records are built by lib/task-save.ts.
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import type { EditScope } from "~/components/today/task-sheet-scope";
import type { TurnWrite } from "~/components/today/turn-into";
import { toast } from "~/components/ui/toast";
import type { Draft, Row } from "~/data/collections";
import { saveRecordFn, splitTaskSeriesFn } from "~/data/server-fns";
import { setTaskSpent, setTaskSphereLinks } from "~/data/today-data";
import { CONFLICT_TEXT, collectionQuery, draftOf, useRecords } from "~/data/use-data";
import { dayTimeQuery, taskSpheresQuery } from "~/data/use-today-board";
import type { Day } from "~/lib/dates";
import { newId } from "~/lib/id";
import { editFromDay, planRepeatEdit, type RepeatRule } from "~/lib/repeat";
import {
  occurrenceEditDrafts,
  seriesEdit,
  seriesEndDraft,
  seriesInPlaceDraft,
  seriesSplitDrafts,
  skipDraft,
  spentAfter,
  type TaskSheetFields,
  taskDraft,
  undatedDraft,
} from "~/lib/task-save";
import { sameSphereSet, spentOf } from "~/lib/task-sheet";

/** Repeating task: has both a rule and a series start date. */
export type SeriesRow = Row<"tasks"> & { repeat: RepeatRule; date: Day };

/** Everything the sheet edits: the record, its spheres, its time and its place in the project. */
export type TaskForm = TaskSheetFields & {
  spheres: string[];
  /** Next step of its project */
  next: boolean;
  /** Minutes added to the total of the day; negative when it was lowered */
  minutes: number;
};

export function useTaskSheetActions({
  editing,
  series,
  day,
  now,
  form,
  base,
  spentDay,
  tasks,
  cloud,
  turnInto,
  onDone,
}: {
  editing: Row<"tasks"> | null;
  series: SeriesRow | null;
  /** Day for which the sheet was opened. */
  day: Day;
  now: Day;
  form: TaskForm;
  /** The task as it is saved now. */
  base: TaskForm;
  /** Day to which the time is recorded. */
  spentDay: Day;
  tasks: Row<"tasks">[];
  cloud: { ok: true } | { ok: false; reason: string };
  /** The task comes out of another entry (#694): both are written together */
  turnInto: TurnWrite | null;
  /** Everything is saved: forget the draft and close. */
  onDone: () => void;
}) {
  const qc = useQueryClient();
  const { save, remove } = useRecords("tasks");
  const projects = useRecords("projects");
  const [busy, setBusy] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const fields: TaskSheetFields = { ...form, title: form.title.trim() };

  const refreshBoard = async () => {
    await Promise.all([
      qc.invalidateQueries({ queryKey: collectionQuery("tasks").queryKey }),
      qc.invalidateQueries({ queryKey: taskSpheresQuery.queryKey }),
      qc.invalidateQueries({ queryKey: ["day-time"] }),
      qc.invalidateQueries({ queryKey: ["project-time"] }),
      qc.invalidateQueries({ queryKey: ["time-range"] }), // sphere activity minutes (#5)
    ]);
  };

  /** Runs one writing action; the sheet closes only when it says that everything is saved. */
  const run = async (write: () => Promise<boolean>) => {
    if (busy) return;
    if (!cloud.ok) {
      setSaveFailed(true);
      return;
    }
    setBusy(true);
    setSaveFailed(false);
    try {
      const saved = await write();
      await refreshBoard();
      if (saved) onDone();
    } catch (e) {
      console.error(e);
      setSaveFailed(true);
    } finally {
      setBusy(false);
    }
  };

  const answer = (res: { ok: true } | { ok: false; code: string }) => {
    if (!res.ok) {
      if (res.code === "conflict") toast(CONFLICT_TEXT);
      else setSaveFailed(true);
    }
    return res.ok;
  };

  /** Save task record; returns false on failure (toast already shown). */
  const put = async (record: Draft<"tasks">, known: Date | null) =>
    answer(await saveRecordFn({ data: { coll: "tasks", record, knownUpdatedAt: known } }));

  /** Save the old series and the new task in one server transaction (#336); false on failure. */
  const split = async (
    task: SeriesRow,
    old: Draft<"tasks">,
    next: Draft<"tasks">,
    moveTime: { from: Day; to: Day | null },
  ) =>
    answer(
      await splitTaskSeriesFn({
        data: {
          old,
          oldKnownUpdatedAt: task.updatedAt,
          next,
          nextSphereIds: form.spheres,
          moveTime,
        },
      }),
    );

  /** Task minutes for the day fetched directly from server (cache may be stale). */
  const freshSpent = async (d: Day, taskId: string) =>
    spentOf(await qc.fetchQuery({ ...dayTimeQuery(d), staleTime: 0 }), taskId);

  /** Persist time: delta is applied on top of server total for the day, never blindly overwritten (#335). */
  const saveSpent = async (taskId: string) => {
    if (!form.minutes) return;
    const minutes = spentAfter(await freshSpent(spentDay, taskId), form.minutes);
    await setTaskSpent({ data: { taskId, day: spentDay, minutes } });
  };

  /** `taskId` is the task of the coming days: the next step of a project follows a split series. */
  const saveNext = (taskId: string) => {
    if (base.next && base.projectId && (!form.next || form.projectId !== base.projectId)) {
      projects.save({ id: base.projectId, nextTaskId: null });
    }
    if (form.next && form.projectId && (!base.next || taskId !== editing?.id)) {
      projects.save({ id: form.projectId, nextTaskId: taskId });
    }
  };

  const saveTask = async () => {
    const id = editing?.id ?? newId();
    const draft = taskDraft({ editing, form: fields, id, tasks, day });
    if (turnInto) return turnInto({ coll: "tasks", record: draft }, form.spheres);
    if (!(await put(draft, editing?.updatedAt ?? null))) return false;
    await setTaskSphereLinks({ data: { taskId: id, sphereIds: form.spheres } });
    await saveSpent(id);
    saveNext(id);
    return true;
  };

  const edit = series
    ? seriesEdit(series, fields, day, sameSphereSet(base.spheres, new Set(form.spheres)))
    : null;

  /**
   * Edit a recurring task (#84, #619). "Only this time": the day leaves the series and becomes its
   * own task. "This and future": the series splits at the opened day. Without a scope the rule has
   * changed or there is nothing to choose, and the edit applies from today on. Earlier occurrences
   * stay as they were.
   */
  const saveSeries = async (task: SeriesRow, scope: EditScope | null) => {
    const { fields: own, rule, to, changed } = edit!;
    const at = new Date();
    const nextId = newId();
    const record = draftOf<"tasks">(task);
    let timeTask = task.id;
    let coming = task.id;

    if (changed && scope === "once") {
      const d = occurrenceEditDrafts({
        base: record,
        task,
        day,
        to,
        today: now,
        fields: own,
        copyId: nextId,
        tasks,
        at,
      });
      if (!(await split(task, d.skip, d.copy, { from: day, to: day }))) return false;
      if (spentDay === day) timeTask = nextId;
    } else if (changed) {
      let from = day;
      if (!scope && to === day) {
        const touched = (await freshSpent(now, task.id)) > 0;
        from = editFromDay(task, now, touched || (spentDay === now && form.minutes !== 0));
      }
      const plan = planRepeatEdit(task, rule, from, to === day ? from : to);
      if (plan.kind === "inPlace") {
        const next = seriesInPlaceDraft({
          base: record,
          task,
          fields: own,
          rule,
          moved: plan.moved,
          tasks,
          today: now,
          at,
        });
        if (!(await put(next, task.updatedAt))) return false;
        await setTaskSphereLinks({ data: { taskId: task.id, sphereIds: form.spheres } });
      } else {
        // Past stays on the old task: series ended, old task marked done overall.
        const d = seriesSplitDrafts({
          base: record,
          task,
          plan,
          fields: own,
          nextId,
          tasks,
          today: now,
          at,
        });
        if (!(await split(task, d.old, d.next, { from: plan.from, to: null }))) return false;
        if (spentDay >= plan.from) timeTask = nextId;
        coming = nextId;
      }
    }
    await saveSpent(timeTask);
    saveNext(coming);
    return true;
  };

  /** "Move to Inbox": one undated task instead of this day, or instead of the rest of the series. */
  const undate = async (task: SeriesRow, scope: EditScope) => {
    const record = draftOf<"tasks">(task);
    const own = edit!.fields;
    const old =
      scope === "once"
        ? skipDraft(record, task, day)
        : seriesEndDraft(record, task, day, new Date());
    if (!old) {
      const only = undatedDraft({ base: record, fields: own, id: task.id, tasks });
      if (!(await put(only, task.updatedAt))) return false;
      await setTaskSphereLinks({ data: { taskId: task.id, sphereIds: form.spheres } });
      await saveSpent(task.id);
      saveNext(task.id);
      return true;
    }
    const id = newId();
    const copy = undatedDraft({ base: record, fields: own, id, tasks });
    const days = { from: day, to: scope === "once" ? day : null };
    if (!(await split(task, old, copy, days))) return false;
    await saveSpent(spentDay >= day && (scope === "future" || spentDay === day) ? id : task.id);
    saveNext(scope === "future" ? id : task.id);
    return true;
  };

  return {
    busy,
    saveFailed,
    clearSaveFailed: () => setSaveFailed(false),
    /** The series edit that "Save" would write; null for a one-off task */
    edit,
    onSave: (scope: EditScope | null = null) =>
      run(() => (series ? saveSeries(series, scope) : saveTask())),
    onUndate: (scope: EditScope) => run(() => undate(series!, scope)),
    /** "Delete" of one day or of the rest; the past days stay. */
    onDelete: (scope: EditScope | null = null) => {
      if (!editing) return;
      const record = draftOf<"tasks">(editing);
      const rest =
        series && scope === "once"
          ? skipDraft(record, series, day)
          : series && scope === "future"
            ? seriesEndDraft(record, series, day, new Date())
            : null;
      onDone();
      if (rest) save(rest);
      else remove(editing.id);
      toast("Task deleted");
    },
  };
}
