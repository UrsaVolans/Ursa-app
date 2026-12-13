// Действия шторки дела (#330, из task-sheet.tsx): «Готово», правка серии с повтором (#84),
// «Перенести на завтра», «Удалить», «Следующий шаг». Сами записи собирает lib/task-save.ts.
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { confirm } from "~/components/ui/confirm";
import { toast } from "~/components/ui/toast";
import type { Draft, Row } from "~/data/collections";
import { saveRecordFn, splitTaskSeriesFn } from "~/data/server-fns";
import { setTaskSpent, setTaskSphereLinks } from "~/data/today-data";
import { CONFLICT_TEXT, collectionQuery, draftOf, errorCode, useRecords } from "~/data/use-data";
import { dayTimeQuery, taskSpheresQuery } from "~/data/use-today-board";
import { addDays, type Day } from "~/lib/dates";
import { newId } from "~/lib/id";
import { inInboxSheet } from "~/lib/inbox";
import { editFromDay, planRepeatEdit, type RepeatRule } from "~/lib/repeat";
import {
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

/** Дело с повтором: есть правило и начало серии. */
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
  /** День, на котором открыта шторка. */
  day: Day;
  now: Day;
  form: TaskSheetFields;
  spheres: ReadonlySet<string>;
  /** Сферы дела при открытии шторки. */
  initialSelected: readonly string[];
  /** Добавка к минутам за день (−15м / +15м / ввод). */
  delta: number;
  /** День, за который записывается время. */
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
      toast(`Следующий шаг: ${editing.title || ""}`);
    }
  };

  const refreshBoard = async () => {
    await Promise.all([
      qc.invalidateQueries({ queryKey: collectionQuery("tasks").queryKey }),
      qc.invalidateQueries({ queryKey: taskSpheresQuery.queryKey }),
      qc.invalidateQueries({ queryKey: ["day-time"] }),
      qc.invalidateQueries({ queryKey: ["project-time"] }),
      qc.invalidateQueries({ queryKey: ["time-range"] }), // минуты активности сферы (#5)
      qc.invalidateQueries({ queryKey: ["planned-days"] }),
    ]);
  };

  const onSave = async () => {
    if (!trimmed && !editing) {
      onClose();
      return;
    }
    if (!cloud.ok) {
      toast(`Облако не на связи (${cloud.reason}) — ничего не сохраняю`);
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
        else toast(`Не получилось сохранить: запись (код: ${res.code})`);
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
        if (!stillInInbox) toast("Разложено — ушло из входящих");
      } else {
        onSaved?.({ editing: !!editing, stillInInbox });
        if (!editing) toast(date ? "Добавлено" : "Добавлено в «когда-нибудь»");
      }
    } catch (e) {
      console.error(e);
      toast(`Не получилось сохранить: запись (код: ${errorCode(e)})`);
    } finally {
      setBusy(false);
    }
  };

  /** Минуты дела за день прямо с сервера: в кэше они могли отстать. */
  const freshSpent = async (d: Day, taskId: string) =>
    spentOf(await qc.fetchQuery({ ...dayTimeQuery(d), staleTime: 0 }), taskId);

  /** Записать время: добавка — к тому, что уже есть за этот день, а не поверх (#335). */
  const saveSpent = async (taskId: string) => {
    if (!delta) return;
    const had = editing ? await freshSpent(spentDay, editing.id) : 0;
    const minutes = spentAfter(had, delta);
    await setTaskSpent({ data: { taskId, day: spentDay, minutes } });
    // Серию разделили: минуты этого дня переехали к новому делу, у старого их не остаётся.
    if (editing && taskId !== editing.id && had > 0) {
      await setTaskSpent({ data: { taskId: editing.id, day: spentDay, minutes: 0 } });
    }
  };

  /** Сохранить запись дела; false — не получилось (тост уже показан). */
  const put = async (record: Draft<"tasks">, known: Date | null) => {
    const res = await saveRecordFn({ data: { coll: "tasks", record, knownUpdatedAt: known } });
    if (res.ok) return true;
    if (res.code === "conflict") toast(CONFLICT_TEXT);
    else toast(`Не получилось сохранить: запись (код: ${res.code})`);
    await refreshBoard();
    return false;
  };

  /**
   * Правка дела с повтором (#84): название, заметка, часть дня, проект, сферы и повтор меняются
   * у будущих разов. Если у серии есть прошлое, она делится: старое дело заканчивается накануне
   * и остаётся с прошлыми и сделанными разами, будущее — новое дело с правкой.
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
        const todayTime = (await freshSpent(now, task.id)) > 0;
        const todayTouched = todayTime || (spentDay === now && delta !== 0);
        const plan = planRepeatEdit(task, rule, editFromDay(task, now, todayTouched));

        if (plan.kind === "inPlace") {
          const ok = await put(
            seriesInPlaceDraft({
              base: draftOf<"tasks">(task),
              task,
              fields,
              rule,
              tasks,
              today: now,
              at: new Date(),
            }),
            task.updatedAt,
          );
          if (!ok) return;
          await setTaskSphereLinks({ data: { taskId: task.id, sphereIds: [...spheres] } });
        } else {
          // Прошлое — у старого дела: серия кончилась, дело «сделано» целиком. Будущее — новое
          // дело. Оба — одной транзакцией на сервере (#336): иначе при сбое будущие разы пропадут.
          const nextId = newId();
          const drafts = seriesSplitDrafts({
            base: draftOf<"tasks">(task),
            task,
            plan,
            fields,
            nextId,
            tasks,
            at: new Date(),
          });
          const res = await splitTaskSeriesFn({
            data: {
              old: drafts.old,
              oldKnownUpdatedAt: task.updatedAt,
              next: drafts.next,
              nextSphereIds: [...spheres],
            },
          });
          if (!res.ok) {
            if (res.code === "conflict") toast(CONFLICT_TEXT);
            else toast(`Не получилось сохранить: запись (код: ${res.code})`);
            await refreshBoard();
            return;
          }
          if (spentDay >= plan.from) timeTaskId = nextId;
        }
      }
      await saveSpent(timeTaskId);
      await refreshBoard();
      onClose();
      onSaved?.({ from: target.from, editing: true, stillInInbox: false });
    } catch (e) {
      console.error(e);
      toast(`Не получилось сохранить: запись (код: ${errorCode(e)})`);
    } finally {
      setBusy(false);
    }
  };

  /** «Перенести на завтра» у раза повтора: раз уходит из своего дня, на завтра — разовое дело. */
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
      // Сначала раз уходит из своего дня, потом — копия на завтра: если серию уже поменяли
      // на другом устройстве (конфликт), копии нет и раз не виден дважды.
      const okSkip = await put(drafts.skip, task.updatedAt);
      if (!okSkip) return;
      const okCopy = await put(drafts.copy, null);
      if (!okCopy) return;
      await setTaskSphereLinks({ data: { taskId: copyId, sphereIds: sphereIdsOf(task.id) } });
      await refreshBoard();
      onClose();
      toast("Этот раз перенесён на завтра");
    } catch (e) {
      console.error(e);
      toast(`Не получилось перенести (код: ${errorCode(e)})`);
    }
  };

  const onDelete = async () => {
    if (!editing) return;
    const snapshot = editing;
    onClose();
    const ok = await confirm({
      title: `Удалить «${snapshot.title || ""}»?`,
      text: snapshot.repeat
        ? "Дело с повтором уйдёт из всех дней, и из прошлых тоже. Вернуть можно из бэкапа или файла."
        : "Дело уйдёт из всех списков. Вернуть можно из бэкапа или файла.",
      yes: "Удалить",
      danger: true,
    });
    if (!ok) return;
    remove(snapshot.id);
    toast("Удалено");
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
        toast("Перенесено на завтра");
      } else if (res.code === "conflict") {
        toast(CONFLICT_TEXT);
      } else {
        toast(`Не получилось перенести (код: ${res.code})`);
      }
    } catch (e) {
      console.error(e);
      toast(`Не получилось перенести (код: ${errorCode(e)})`);
    }
  };

  return { busy, onSave, onTomorrow, onDelete, onNextStep };
}
