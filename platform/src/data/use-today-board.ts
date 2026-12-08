// Экран «Сегодня» (П5.4): сборка доски из коллекций + минуты и сферы.
import { queryOptions, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo } from "react";
import { listDayTimeEntries, listTaskSphereLinks, setTaskSpent } from "~/data/today-data";
import { errorCode, RELOAD_MS, useCloud, useCollection, useRecords } from "~/data/use-data";
import { toast } from "~/components/ui/toast";
import type { Day } from "~/lib/dates";
import type { BoardProject, BoardSphere, BoardTask, TimeEntry } from "~/lib/today-board";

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
      projectId: t.projectId,
      deletedAt: t.deletedAt,
      createdAt: t.createdAt,
      sphereIds: spheresByTask.get(t.id) ?? [],
    }));

    const projects = new Map<string, BoardProject>(
      (projectsQ.data ?? []).map((p) => [
        p.id,
        { id: p.id, title: p.title, status: p.status, deletedAt: p.deletedAt },
      ]),
    );

    const spheres: BoardSphere[] = (spheresQ.data ?? []).map((s) => ({
      id: s.id,
      title: s.title,
      color: s.color,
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

/** Отметка «сделано» и −15м / +15м. */
export function useTodayActions(day: Day) {
  const qc = useQueryClient();
  const tasks = useRecords("tasks");
  const cloud = useCloud(["tasks", "projects", "spheres"]);
  const timeKey = dayTimeQuery(day).queryKey;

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

  return { toggleDone, adjustSpent, cloud };
}
