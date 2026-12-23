// Today screen assembly (P5.4): combines collections with daily minutes and sphere links.
import { queryOptions, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo } from "react";
import type { Row } from "~/data/collections";
import {
  listDayTimeEntries,
  listTaskSphereLinks,
  setTaskSpent,
  setTaskSphereLinks,
} from "~/data/today-data";
import {
  collectionQuery,
  errorCode,
  RELOAD_MS,
  useCloud,
  useCollection,
  useRecords,
} from "~/data/use-data";
import { toast } from "~/components/ui/toast";
import { type Day, today } from "~/lib/dates";
import { reopenedSeries, seriesOver, toggleDay } from "~/lib/repeat";
import { ORDER_KEY, type GroupMode } from "~/lib/group-mode";
import { habitMarkId, habitOnDay, liveHabits, markPatch, type HabitMarkRecord } from "~/lib/habits";
import {
  dropPatch,
  isBoardHabit,
  type BoardHabit,
  type BoardItem,
  type BoardProject,
  type BoardSphere,
  type BoardTask,
  type TimeEntry,
} from "~/lib/today-board";

const LOAD_TIMEOUT_MS = 10_000;

export const taskSpheresQuery = queryOptions({
  queryKey: ["task-spheres"] as const,
  queryFn: ({ signal }) =>
    listTaskSphereLinks({
      signal: AbortSignal.any([signal, AbortSignal.timeout(LOAD_TIMEOUT_MS)]),
    }),
  staleTime: RELOAD_MS,
  refetchOnWindowFocus: true,
  retry: false,
});

export const dayTimeQuery = (day: Day) =>
  queryOptions({
    queryKey: ["day-time", day] as const,
    queryFn: ({ signal }) =>
      listDayTimeEntries({
        data: { day },
        signal: AbortSignal.any([signal, AbortSignal.timeout(LOAD_TIMEOUT_MS)]),
      }),
    staleTime: RELOAD_MS,
    refetchOnWindowFocus: true,
    retry: false,
  });

export type TodayBoardView = {
  tasks: BoardTask[];
  habits: BoardHabit[];
  habitMarks: HabitMarkRecord[];
  habitMarksById: Map<string, HabitMarkRecord>;
  projects: Map<string, BoardProject>;
  spheres: BoardSphere[];
  timeEntries: TimeEntry[];
  minutesByTask: Map<string, number>;
  loading: boolean;
  error: unknown;
};

/** Board data for the selected day: tasks, habits, projects, spheres, minutes. */
export function useTodayBoard(day: Day): TodayBoardView {
  const tasksQ = useCollection("tasks");
  const habitsQ = useCollection("habits");
  const marksQ = useCollection("habitMarks");
  const projectsQ = useCollection("projects");
  const spheresQ = useCollection("spheres");
  const linksQ = useQuery(taskSpheresQuery);
  const timeQ = useQuery(dayTimeQuery(day));

  return useMemo(() => {
    const spheresByTask = new Map<string, string[]>();
    for (const row of linksQ.data ?? []) {
      const list = spheresByTask.get(row.taskId) ?? [];
      list.push(row.sphereId);
      spheresByTask.set(row.taskId, list);
    }

    const tasks: BoardTask[] = (tasksQ.data ?? []).map((t) => ({
      itemKind: "task" as const,
      id: t.id,
      title: t.title,
      note: t.note,
      date: t.date,
      dayPart: t.dayPart,
      status: t.status,
      order: t.order,
      orderS: t.orderS,
      orderP: t.orderP,
      orderN: t.orderN,
      nowDay: t.nowDay,
      projectId: t.projectId,
      deletedAt: t.deletedAt,
      createdAt: t.createdAt,
      doneAt: t.doneAt,
      sphereIds: spheresByTask.get(t.id) ?? [],
      repeat: t.repeat,
      repeatDone: t.repeatDone,
      repeatSkip: t.repeatSkip,
      carriedCount: t.carriedCount,
    }));

    const markRows: HabitMarkRecord[] = (marksQ.data ?? []).map((m) => ({
      id: m.id,
      habitId: m.habitId,
      day: m.day,
      value: m.value,
      slip: m.slip,
      deletedAt: m.deletedAt,
      createdAt: m.createdAt,
      updatedAt: m.updatedAt,
    }));
    const habitMarksById = new Map(markRows.map((m) => [m.id, m]));

    const habits: BoardHabit[] = liveHabits(habitsQ.data ?? [])
      .filter((h) => habitOnDay(h, day, markRows))
      .map((h) => ({
        itemKind: "habit" as const,
        id: h.id,
        title: h.title,
        habitKind: h.kind,
        dir: h.dir,
        goal: h.goal,
        unit: h.unit ?? "",
        step: h.step ?? null,
        weekdays: h.weekdays ?? [0, 1, 2, 3, 4, 5, 6],
        dayPart: h.dayPart || "any",
        color: h.color,
        icon: h.icon ?? null,
        order: h.order ?? null,
        orderS: h.orderS ?? null,
        orderP: h.orderP ?? null,
        orderN: h.orderN ?? null,
        nowDay: h.nowDay ?? null,
        projectId: h.projectId ?? null,
        archived: !!h.archived,
        startDate: h.startDate ?? null,
        endDate: h.endDate ?? null,
        deletedAt: h.deletedAt ?? null,
        createdAt: h.createdAt ?? new Date(0),
        updatedAt: h.updatedAt ?? null,
        sphereIds: h.sphereIds ?? [],
      }));

    const projects = new Map<string, BoardProject>(
      (projectsQ.data ?? []).map((p) => [
        p.id,
        {
          id: p.id,
          title: p.title,
          status: p.status,
          deletedAt: p.deletedAt,
          icon: p.icon,
          order: p.order,
        },
      ]),
    );

    const spheres: BoardSphere[] = (spheresQ.data ?? []).map((s) => ({
      id: s.id,
      title: s.title,
      color: s.color,
      icon: s.icon,
      order: s.order,
      deletedAt: s.deletedAt,
      archived: s.archived,
    }));

    const timeEntries = timeQ.data ?? [];
    const minutesByTask = new Map<string, number>();
    for (const e of timeEntries) {
      if (!e.deletedAt && e.minutes > 0) minutesByTask.set(e.taskId, e.minutes);
    }

    const loading =
      tasksQ.isLoading ||
      habitsQ.isLoading ||
      marksQ.isLoading ||
      projectsQ.isLoading ||
      spheresQ.isLoading ||
      linksQ.isLoading ||
      timeQ.isLoading;
    const error =
      tasksQ.error ||
      habitsQ.error ||
      marksQ.error ||
      projectsQ.error ||
      spheresQ.error ||
      linksQ.error ||
      timeQ.error;

    return {
      tasks,
      habits,
      habitMarks: markRows,
      habitMarksById,
      projects,
      spheres,
      timeEntries,
      minutesByTask,
      loading,
      error,
    };
  }, [
    day,
    tasksQ.data,
    tasksQ.isLoading,
    tasksQ.error,
    habitsQ.data,
    habitsQ.isLoading,
    habitsQ.error,
    marksQ.data,
    marksQ.isLoading,
    marksQ.error,
    projectsQ.data,
    projectsQ.isLoading,
    projectsQ.error,
    spheresQ.data,
    spheresQ.isLoading,
    spheresQ.error,
    linksQ.data,
    linksQ.isLoading,
    linksQ.error,
    timeQ.data,
    timeQ.isLoading,
    timeQ.error,
  ]);
}

/** Completion toggle, "−15м" / "+15м" adjustments, habit marks, and drag-and-drop persistence. */
export function useTodayActions(day: Day) {
  const qc = useQueryClient();
  const tasks = useRecords("tasks");
  const habits = useRecords("habits");
  const habitMarks = useRecords("habitMarks");
  const cloud = useCloud(["tasks", "habits", "habitMarks", "projects", "spheres"]);
  const timeKey = dayTimeQuery(day).queryKey;
  const tasksKey = collectionQuery("tasks").queryKey;
  const habitsKey = collectionQuery("habits").queryKey;
  const marksKey = collectionQuery("habitMarks").queryKey;

  const spentM = useMutation({
    mutationFn: (input: { taskId: string; minutes: number }) =>
      setTaskSpent({ data: { taskId: input.taskId, day, minutes: input.minutes } }),
    onMutate: async (input) => {
      await qc.cancelQueries({ queryKey: timeKey });
      const prev = qc.getQueryData<TimeEntry[]>(timeKey);
      const next = (prev ?? []).filter((e) => e.taskId !== input.taskId);
      if (input.minutes > 0) {
        next.push({
          taskId: input.taskId,
          day,
          minutes: input.minutes,
          deletedAt: null,
        });
      }
      qc.setQueryData(timeKey, next);
      return { prev };
    },
    onError: (e, _input, ctx) => {
      if (ctx?.prev) qc.setQueryData(timeKey, ctx.prev);
      toast(`Could not save: time (code: ${errorCode(e)})`);
    },
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: timeKey });
    },
  });

  const toggleDone = (task: BoardTask) => {
    // Repeating occurrence (#84): toggles only this day, including retroactively.
    if (task.repeat && task.repeatDay && task.repeatStart) {
      const repeatDone = toggleDay(task.repeatDone, task.repeatDay);
      const series = { date: task.repeatStart, repeat: task.repeat, repeatDone };
      const over = seriesOver(series, today());
      tasks.save({
        id: task.id,
        repeatDone,
        status: over ? "done" : "open",
        doneAt: over ? new Date() : null,
      });
      return;
    }
    // Repeating series in "Завершено" (Done, #334): reopen without modifying past history.
    if (task.repeat) {
      const reopened = reopenedSeries(task, today());
      if (!reopened) {
        toast("This series has already ended");
        return;
      }
      tasks.save({ id: task.id, ...reopened, status: "open", doneAt: null });
      return;
    }
    const done = task.status !== "done";
    tasks.save({
      id: task.id,
      status: done ? "done" : "open",
      doneAt: done ? new Date() : null,
    });
  };

  const adjustSpent = (taskId: string, current: number, delta: number) => {
    if (!cloud.ok) {
      toast(`Cloud is offline (${cloud.reason}) — not saving`);
      return;
    }
    const next = Math.max(0, Math.min(24 * 60, current + delta));
    if (next === current) return;
    spentM.mutate({ taskId, minutes: next });
  };

  /** Persist drag-and-drop reorder: updates item orders in target group plus group patch (matches endTaskDrag). */
  const applyDrop = (input: {
    mode: GroupMode;
    taskId: string;
    fromKey: string | null;
    toKey: string;
    orderedIds: string[];
    boardItems: BoardItem[];
  }) => {
    if (!cloud.ok) {
      toast(`Cloud is offline (${cloud.reason}) — not saving`);
      return;
    }
    const ok = ORDER_KEY[input.mode];
    const moved = input.boardItems.find((t) => t.id === input.taskId);
    if (!moved) return;
    const patch = dropPatch(input.mode, input.toKey, input.fromKey, moved, day);
    const movedIsHabit = isBoardHabit(moved);

    for (let i = 0; i < input.orderedIds.length; i++) {
      const id = input.orderedIds[i]!;
      const t = input.boardItems.find((x) => x.id === id);
      if (!t) continue;
      const isMoved = id === input.taskId;
      const fields = {
        id,
        [ok]: i + 1,
        ...(isMoved && patch.dayPart !== undefined
          ? { dayPart: patch.dayPart as Row<"tasks">["dayPart"] }
          : {}),
        ...(isMoved && "nowDay" in patch ? { nowDay: patch.nowDay ?? null } : {}),
        ...(isMoved && "projectId" in patch ? { projectId: patch.projectId ?? null } : {}),
        ...(isMoved && isBoardHabit(t) && patch.sphereIds ? { sphereIds: patch.sphereIds } : {}),
      };
      if (isBoardHabit(t)) habits.save(fields);
      else tasks.save(fields);
    }

    if (patch.sphereIds && !movedIsHabit) {
      void setTaskSphereLinks({ data: { taskId: input.taskId, sphereIds: patch.sphereIds } }).then(
        () => {
          void qc.invalidateQueries({ queryKey: taskSpheresQuery.queryKey });
        },
        (e: unknown) => {
          toast(`Could not save: spheres (code: ${errorCode(e)})`);
          void qc.invalidateQueries({ queryKey: taskSpheresQuery.queryKey });
          void qc.invalidateQueries({ queryKey: tasksKey });
        },
      );
      qc.setQueryData(
        taskSpheresQuery.queryKey,
        (prev: { taskId: string; sphereId: string; position: number }[] | undefined) => {
          const rest = (prev ?? []).filter((l) => l.taskId !== input.taskId);
          return [
            ...rest,
            ...patch.sphereIds!.map((sphereId, position) => ({
              taskId: input.taskId,
              sphereId,
              position,
            })),
          ];
        },
      );
    } else if (patch.sphereIds && movedIsHabit) {
      void qc.invalidateQueries({ queryKey: habitsKey });
    }
  };

  const setMark = (habitId: string, markDay: Day, patch: { value: number; slip: boolean }) => {
    if (!cloud.ok) {
      toast(`Cloud is offline (${cloud.reason}) — not saving`);
      return false;
    }
    const id = habitMarkId(habitId, markDay);
    const cur = (qc.getQueryData<Row<"habitMarks">[]>(marksKey) ?? []).find((m) => m.id === id);
    habitMarks.save({
      id,
      habitId,
      day: markDay,
      value: patch.value,
      slip: patch.slip,
      ...(cur ? {} : {}),
    });
    return true;
  };

  /** Quick tap on habit mark. `markDay` overrides target day (e.g. habit page month cell, 11.4). */
  const tapHabit = (
    habit: BoardHabit,
    marks: ReadonlyMap<string, HabitMarkRecord>,
    markDay: Day = day,
  ) => {
    if (!cloud.ok) {
      toast(`Cloud is offline (${cloud.reason}) — not saving`);
      return { openMark: false };
    }
    const h = {
      id: habit.id,
      kind: habit.habitKind,
      dir: habit.dir,
      goal: habit.goal,
      step: habit.step,
    };
    if (habit.dir === "quit" && habit.habitKind === "yesno") {
      const slip = !!marks.get(habitMarkId(habit.id, markDay))?.slip;
      setMark(habit.id, markDay, { value: slip ? 0 : 1, slip: !slip });
      return { openMark: false };
    }
    if (habit.habitKind === "yesno") {
      const v = marks.get(habitMarkId(habit.id, markDay))?.value ?? 0;
      setMark(habit.id, markDay, { value: v ? 0 : habit.goal || 1, slip: false });
      return { openMark: false };
    }
    const step =
      habit.step && habit.step > 0
        ? habit.step
        : habit.habitKind === "time"
          ? 15
          : habit.habitKind === "count"
            ? 1
            : 0;
    if (!step) return { openMark: true };
    const cur = marks.get(habitMarkId(habit.id, markDay))?.value ?? 0;
    setMark(habit.id, markDay, markPatch(h, Math.max(0, Math.round((cur + step) * 1000) / 1000)));
    return { openMark: false };
  };

  const minusHabit = (
    habit: BoardHabit,
    step: number,
    marks: ReadonlyMap<string, HabitMarkRecord>,
  ) => {
    const cur = marks.get(habitMarkId(habit.id, day))?.value ?? 0;
    setMark(
      habit.id,
      day,
      markPatch(
        { dir: habit.dir, goal: habit.goal },
        Math.max(0, Math.round((cur - step) * 1000) / 1000),
      ),
    );
  };

  return { toggleDone, adjustSpent, applyDrop, setMark, tapHabit, minusHabit, cloud };
}
