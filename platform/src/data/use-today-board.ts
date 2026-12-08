// Экран «Сегодня» (П5.4): сборка доски из коллекций + минуты и сферы.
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
import type { Day } from "~/lib/dates";
import { ORDER_KEY, type GroupMode } from "~/lib/group-mode";
import {
  dropPatch,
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
  projects: Map<string, BoardProject>;
  spheres: BoardSphere[];
  timeEntries: TimeEntry[];
  minutesByTask: Map<string, number>;
  loading: boolean;
  error: unknown;
};

/** Доска выбранного дня: дела (со сферами), проекты, сферы, минуты. */
export function useTodayBoard(day: Day): TodayBoardView {
  const tasksQ = useCollection("tasks");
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
      sphereIds: spheresByTask.get(t.id) ?? [],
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
      projectsQ.isLoading ||
      spheresQ.isLoading ||
      linksQ.isLoading ||
      timeQ.isLoading;
    const error = tasksQ.error || projectsQ.error || spheresQ.error || linksQ.error || timeQ.error;

    return { tasks, projects, spheres, timeEntries, minutesByTask, loading, error };
  }, [
    tasksQ.data,
    tasksQ.isLoading,
    tasksQ.error,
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

/** Отметка «сделано», −15м / +15м, сохранение после перетаскивания. */
export function useTodayActions(day: Day) {
  const qc = useQueryClient();
  const tasks = useRecords("tasks");
  const cloud = useCloud(["tasks", "projects", "spheres"]);
  const timeKey = dayTimeQuery(day).queryKey;
  const tasksKey = collectionQuery("tasks").queryKey;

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
      toast(`Не получилось сохранить: время (код: ${errorCode(e)})`);
    },
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: timeKey });
    },
  });

  const toggleDone = (task: BoardTask) => {
    const done = task.status !== "done";
    tasks.save({
      id: task.id,
      status: done ? "done" : "open",
      doneAt: done ? new Date() : null,
    });
  };

  const adjustSpent = (taskId: string, current: number, delta: number) => {
    if (!cloud.ok) {
      toast(`Облако не на связи (${cloud.reason}) — ничего не сохраняю`);
      return;
    }
    const next = Math.max(0, Math.min(24 * 60, current + delta));
    if (next === current) return;
    spentM.mutate({ taskId, minutes: next });
  };

  /** После отпускания перетаскивания: порядок в блоке + patch группы (как endTaskDrag). */
  const applyDrop = (input: {
    mode: GroupMode;
    taskId: string;
    fromKey: string | null;
    toKey: string;
    orderedIds: string[];
    boardTasks: BoardTask[];
  }) => {
    if (!cloud.ok) {
      toast(`Облако не на связи (${cloud.reason}) — ничего не сохраняю`);
      return;
    }
    const ok = ORDER_KEY[input.mode];
    const moved = input.boardTasks.find((t) => t.id === input.taskId);
    if (!moved) return;
    const patch = dropPatch(input.mode, input.toKey, input.fromKey, moved, day);

    for (let i = 0; i < input.orderedIds.length; i++) {
      const id = input.orderedIds[i]!;
      const t = input.boardTasks.find((x) => x.id === id);
      if (!t) continue;
      const isMoved = id === input.taskId;
      tasks.save({
        id,
        [ok]: i + 1,
        ...(isMoved && patch.dayPart !== undefined
          ? { dayPart: patch.dayPart as Row<"tasks">["dayPart"] }
          : {}),
        ...(isMoved && "nowDay" in patch ? { nowDay: patch.nowDay ?? null } : {}),
        ...(isMoved && "projectId" in patch ? { projectId: patch.projectId ?? null } : {}),
      });
    }

    if (patch.sphereIds) {
      void setTaskSphereLinks({ data: { taskId: input.taskId, sphereIds: patch.sphereIds } }).then(
        () => {
          void qc.invalidateQueries({ queryKey: taskSpheresQuery.queryKey });
        },
        (e: unknown) => {
          toast(`Не получилось сохранить: сферы (код: ${errorCode(e)})`);
          void qc.invalidateQueries({ queryKey: taskSpheresQuery.queryKey });
          void qc.invalidateQueries({ queryKey: tasksKey });
        },
      );
      // Optimistic: обновить кэш связей, чтобы UI сразу показал новую группу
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
    }
  };

  return { toggleDone, adjustSpent, applyDrop, cloud };
}
