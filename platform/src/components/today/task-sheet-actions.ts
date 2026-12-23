// Task sheet actions (#330, extracted from task-sheet.tsx): "Готово" (Done), recurring series
// editing (#84), "Перенести на завтра" (Move to tomorrow), "Удалить" (Delete), "Следующий шаг" (Next step). Records are built by lib/task-save.ts.
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { choose, confirm } from "~/components/ui/confirm";
import { toast } from "~/components/ui/toast";
import type { Draft, Row } from "~/data/collections";
import { saveRecordFn, splitTaskSeriesFn } from "~/data/server-fns";
import { setTaskSpent, setTaskSphereLinks } from "~/data/today-data";
import { CONFLICT_TEXT, collectionQuery, draftOf, errorCode, useRecords } from "~/data/use-data";
import { dayTimeQuery, taskSpheresQuery } from "~/data/use-today-board";
import { addDays, type Day } from "~/lib/dates";
import { newId } from "~/lib/id";
import { inInboxSheet } from "~/lib/inbox";
import {
  asksEditScope,
  editFromDay,
  planRepeatEdit,
  type RepeatRule,
  sameRule,
} from "~/lib/repeat";
import {
  occurrenceEditDrafts,
  occurrenceMoveDrafts,
  seriesEdit,
  seriesInPlaceDraft,
  seriesSplitDrafts,
  spentAfter,
  type TaskSheetFields,
  taskDraft,
  tomorrowDraft,
} from "~/lib/task-save";
import { sameSphereSet, spentOf } from "~/lib/task-sheet";
import type { TaskSheetSaveInfo, TaskSheetTarget } from "./task-sheet";

/** Repeating task: has both a rule and a series start date. */
export type SeriesRow = Row<"tasks"> & { repeat: RepeatRule; date: Day };

export function useTaskSheetActions({
  target,
  editing,
  series,
  day,
  now,
  form,
  spheres,
  initialSelected,
  delta,
  spentDay,
  tasks,
  projects,
  live,
  sphereIdsOf,
  cloud,
  project,
  isNextStep,
  onClose,
  onSaved,
}: {
  target: Exclude<TaskSheetTarget, null>;
  editing: Row<"tasks"> | null | undefined;
  series: SeriesRow | null;
  /** Day for which the sheet was opened. */
  day: Day;
  now: Day;
  form: TaskSheetFields;
  spheres: ReadonlySet<string>;
  /** Task spheres when the sheet was opened. */
  initialSelected: readonly string[];
  /** Time adjustment delta for the day (−15m / +15m / input). */
  delta: number;
  /** Day to which the time is recorded. */
  spentDay: Day;
  tasks: Row<"tasks">[];
  projects: Row<"projects">[];
  live: Row<"spheres">[];
  sphereIdsOf: (taskId: string) => string[];
  cloud: { ok: true } | { ok: false; reason: string };
  project: Row<"projects"> | null | undefined;
  isNextStep: boolean;
  onClose: () => void;
  onSaved?: (info: TaskSheetSaveInfo) => void;
}) {
  const qc = useQueryClient();
  const { remove } = useRecords("tasks");
  const projectsRec = useRecords("projects");
  const [busy, setBusy] = useState(false);
  const fromInbox = target.from === "inbox";
  const { title: trimmed, note, part, date, projectId } = form;

  const onNextStep = () => {
    if (!editing || !project || !cloud.ok) return;
    onClose();
    if (isNextStep) {
      projectsRec.save({ id: project.id, nextTaskId: null });
    } else {
      projectsRec.save({ id: project.id, nextTaskId: editing.id });
      toast(`Next step: ${editing.title || ""}`);
    }
  };

  const refreshBoard = async () => {
    await Promise.all([
      qc.invalidateQueries({ queryKey: collectionQuery("tasks").queryKey }),
      qc.invalidateQueries({ queryKey: taskSpheresQuery.queryKey }),
      qc.invalidateQueries({ queryKey: ["day-time"] }),
      qc.invalidateQueries({ queryKey: ["project-time"] }),
      qc.invalidateQueries({ queryKey: ["time-range"] }), // sphere activity minutes (#5)
      qc.invalidateQueries({ queryKey: ["planned-days"] }),
    ]);
  };

  const onSave = async () => {
    if (!trimmed && !editing) {
      onClose();
      return;
    }
    if (!cloud.ok) {
      toast(`Cloud offline (${cloud.reason}) — not saving`);
      return;
    }
    if (busy) return;
    setBusy(true);
    if (series) {
      await saveSeries(series);
      return;
    }
    const id = editing?.id ?? newId();
    const draft = taskDraft({
      editing: editing ?? null,
      form,
      id,
      tasks,
      day,
      startNow: target.mode === "new" && !!target.now,
    });

    try {
      const known = editing?.updatedAt ?? null;
      const res = await saveRecordFn({
        data: { coll: "tasks", record: draft, knownUpdatedAt: known },
      });
      if (!res.ok) {
        if (res.code === "conflict") toast(CONFLICT_TEXT);
        else toast(`Could not save: record (code: ${res.code})`);
        await refreshBoard();
        return;
      }

      await setTaskSphereLinks({ data: { taskId: id, sphereIds: [...spheres] } });
      await saveSpent(id);
      await refreshBoard();

      const sphereMap = new Map(
        live.map((s) => [s.id, { id: s.id, deletedAt: s.deletedAt ?? null }]),
      );
      const projectMap = new Map(
        projects.map((p) => [
          p.id,
          { id: p.id, title: p.title, status: p.status, deletedAt: p.deletedAt },
        ]),
      );
      const stillInInbox = inInboxSheet(
        {
          id,
          title: trimmed || editing!.title,
          note: note.trim(),
          date,
          dayPart: part,
          status: editing?.status ?? "open",
          order: draft.order ?? null,
          projectId: projectId || null,
          deletedAt: null,
          createdAt: editing?.createdAt ?? new Date(),
          sphereIds: [...spheres],
        },
        sphereMap,
        projectMap,
      );

      onClose();
      if (fromInbox) {
        onSaved?.({ from: "inbox", editing: !!editing, stillInInbox });
        if (!stillInInbox) toast("Sorted — removed from Inbox");
      } else {
        onSaved?.({ editing: !!editing, stillInInbox });
        if (!editing) toast(date ? "Added" : "Added to Someday");
      }
    } catch (e) {
      console.error(e);
      toast(`Could not save: record (code: ${errorCode(e)})`);
    } finally {
      setBusy(false);
    }
  };

  /** Task minutes for the day fetched directly from server (cache may be stale). */
  const freshSpent = async (d: Day, taskId: string) =>
    spentOf(await qc.fetchQuery({ ...dayTimeQuery(d), staleTime: 0 }), taskId);

  /** Persist time: delta is applied on top of server total for the day, never blindly overwritten (#335). */
  const saveSpent = async (taskId: string) => {
    if (!delta) return;
    const had = editing ? await freshSpent(spentDay, taskId) : 0;
    const minutes = spentAfter(had, delta);
    await setTaskSpent({ data: { taskId, day: spentDay, minutes } });
  };

  /** Save task record; returns false on failure (toast already shown). */
  const put = async (record: Draft<"tasks">, known: Date | null) => {
    const res = await saveRecordFn({ data: { coll: "tasks", record, knownUpdatedAt: known } });
    if (res.ok) return true;
    if (res.code === "conflict") toast(CONFLICT_TEXT);
    else toast(`Could not save: record (code: ${res.code})`);
    await refreshBoard();
    return false;
  };

  /** Save the old series and the new task in one server transaction (#336); false on failure. */
  const split = async (
    task: SeriesRow,
    old: Draft<"tasks">,
    next: Draft<"tasks">,
    moveTime: { from: Day; to: Day | null },
  ) => {
    const res = await splitTaskSeriesFn({
      data: {
        old,
        oldKnownUpdatedAt: task.updatedAt,
        next,
        nextSphereIds: [...spheres],
        moveTime,
      },
    });
    if (res.ok) return true;
    if (res.code === "conflict") toast(CONFLICT_TEXT);
    else toast(`Could not save: record (code: ${res.code})`);
    await refreshBoard();
    return false;
  };

  /**
   * Edit a recurring task (#84, #619). Changed fields ask "Only this time" (the day leaves the
   * series and becomes its own task) or "This and future" (the series splits at the opened day).
   * A changed repeat rule never asks and applies from today on. Earlier occurrences stay as they were.
   */
  const saveSeries = async (task: SeriesRow) => {
    try {
      const { fields, rule, changed } = seriesEdit(
        task,
        form,
        sameSphereSet(initialSelected, spheres),
      );

      let timeTaskId = task.id;
      if (changed) {
        const asks = sameRule(rule, task.repeat) && asksEditScope(task, day);
        const scope = asks
          ? await choose({
              title: "Change repeating task",
              text: "Earlier occurrences stay as they are.",
              options: [
                { value: "once", label: "Only this time" },
                { value: "future", label: "This and future" },
              ],
            })
          : "future";
        if (!scope) return; // cancelled: the sheet keeps the edits
        const base = draftOf<"tasks">(task);
        const at = new Date();
        const nextId = newId();

        if (scope === "once") {
          const drafts = occurrenceEditDrafts({
            base,
            task,
            day,
            today: now,
            fields,
            copyId: nextId,
            tasks,
            at,
          });
          if (!(await split(task, drafts.skip, drafts.copy, { from: day, to: day }))) return;
          timeTaskId = nextId;
        } else {
          let from = day;
          if (!asks) {
            const todayTime = (await freshSpent(now, task.id)) > 0;
            from = editFromDay(task, now, todayTime || (spentDay === now && delta !== 0));
          }
          const plan = planRepeatEdit(task, rule, from);
          if (plan.kind === "inPlace") {
            const ok = await put(
              seriesInPlaceDraft({ base, task, fields, rule, tasks, today: now, at }),
              task.updatedAt,
            );
            if (!ok) return;
            await setTaskSphereLinks({ data: { taskId: task.id, sphereIds: [...spheres] } });
          } else {
            // Past stays on the old task: series ended, old task marked done overall.
            const drafts = seriesSplitDrafts({
              base,
              task,
              plan,
              fields,
              nextId,
              tasks,
              today: now,
              at,
            });
            if (!(await split(task, drafts.old, drafts.next, { from: plan.from, to: null })))
              return;
            if (spentDay >= plan.from) timeTaskId = nextId;
          }
        }
      }
      await saveSpent(timeTaskId);
      await refreshBoard();
      onClose();
      onSaved?.({ from: target.from, editing: true, stillInInbox: false });
    } catch (e) {
      console.error(e);
      toast(`Could not save: record (code: ${errorCode(e)})`);
    } finally {
      setBusy(false);
    }
  };

  /** "Перенести на завтра" (Move to tomorrow) for one occurrence: removes it from its day and creates a one-off task for tomorrow. */
  const moveOccurrence = async (task: Row<"tasks">) => {
    const tom = addDays(now, 1);
    const copyId = newId();
    try {
      const drafts = occurrenceMoveDrafts({
        base: draftOf<"tasks">(task),
        task,
        day,
        tomorrow: tom,
        copyId,
        tasks,
      });
      // Remove the occurrence from its day first, then create tomorrow's copy: if another device
      // modified the series (conflict), no copy is created and the occurrence is not duplicated.
      const okSkip = await put(drafts.skip, task.updatedAt);
      if (!okSkip) return;
      const okCopy = await put(drafts.copy, null);
      if (!okCopy) return;
      await setTaskSphereLinks({ data: { taskId: copyId, sphereIds: sphereIdsOf(task.id) } });
      await refreshBoard();
      onClose();
      toast("This occurrence moved to tomorrow");
    } catch (e) {
      console.error(e);
      toast(`Could not move (code: ${errorCode(e)})`);
    }
  };

  const onDelete = async () => {
    if (!editing) return;
    const snapshot = editing;
    onClose();
    // Opened from Inbox: return there whether the deletion is confirmed or cancelled (#517).
    const backToInbox = () => {
      if (fromInbox) onSaved?.({ from: "inbox", editing: true, stillInInbox: false });
    };
    const ok = await confirm({
      title: `Delete “${snapshot.title || ""}”?`,
      text: snapshot.repeat
        ? "A repeating task will leave every day, including past ones. Restore from backup or a file."
        : "The task will leave all lists. Restore from backup or a file.",
      yes: "Delete",
      danger: true,
    });
    if (!ok) {
      backToInbox();
      return;
    }
    remove(snapshot.id);
    toast("Deleted");
    backToInbox();
  };

  const onTomorrow = async () => {
    if (!editing || !cloud.ok) return;
    if (series) {
      await moveOccurrence(series);
      return;
    }
    const tom = addDays(now, 1);
    try {
      const res = await saveRecordFn({
        data: {
          coll: "tasks",
          record: tomorrowDraft(editing, tom, tasks),
          knownUpdatedAt: editing.updatedAt,
        },
      });
      if (res.ok) {
        await refreshBoard();
        onClose();
        toast("Moved to tomorrow");
      } else if (res.code === "conflict") {
        toast(CONFLICT_TEXT);
      } else {
        toast(`Could not move (code: ${res.code})`);
      }
    } catch (e) {
      console.error(e);
      toast(`Could not move (code: ${errorCode(e)})`);
    }
  };

  return { busy, onSave, onTomorrow, onDelete, onNextStep };
}
