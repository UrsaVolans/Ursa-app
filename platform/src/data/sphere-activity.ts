// Sphere activity data on its screen (#5): daily task minutes over a range (time_entries is not
// a collection, so it has its own server function) and collections → BalanceData for lib/balance.ts.
import { queryOptions, useQuery } from "@tanstack/react-query";
import { createMiddleware, createServerFn } from "@tanstack/react-start";
import { and, eq, gte, isNull, lte, sql } from "drizzle-orm";
import { useMemo } from "react";
import { z } from "zod";
import { RELOAD_MS, useCollection } from "~/data/use-data";
import { taskSpheresQuery } from "~/data/use-today-board";
import { appDb } from "~/db/client";
import { tasks, taskSpheres, timeEntries } from "~/db/schema";
import { ACTIVE_MINUTES, type BalanceData } from "~/lib/balance";
import { type Day, isDay, today } from "~/lib/dates";
import type { TimeEntry } from "~/lib/today-board";

const LOAD_TIMEOUT_MS = 10_000;

const shortErrors = createMiddleware({ type: "function" }).server(async ({ next }) => {
  try {
    return await next();
  } catch (e) {
    if (e instanceof z.ZodError) throw new Error("invalid");
    console.error("sphere-activity:", e);
    throw new Error("server_error");
  }
});

const dayInput = z
  .string()
  .refine(isDay, "Не день")
  .transform((d) => d);

/** Task minutes for days from…to inclusive (excluding deleted entries). */
export const listTimeEntriesRange = createServerFn({ method: "GET" })
  .middleware([shortErrors])
  .validator(z.object({ from: dayInput, to: dayInput }).strict())
  .handler(async ({ data }): Promise<TimeEntry[]> => {
    return appDb()
      .select({
        taskId: timeEntries.taskId,
        day: timeEntries.day,
        minutes: timeEntries.minutes,
        segments: timeEntries.segments,
        deletedAt: timeEntries.deletedAt,
      })
      .from(timeEntries)
      .where(
        and(
          gte(timeEntries.day, data.from),
          lte(timeEntries.day, data.to),
          isNull(timeEntries.deletedAt),
        ),
      );
  });

/** First day with enough logged minutes on the tasks of a sphere to count as active by time alone. */
export const firstTimedDay = createServerFn({ method: "GET" })
  .middleware([shortErrors])
  .validator(z.object({ sphereId: z.string().max(100) }).strict())
  .handler(async ({ data }): Promise<Day | null> => {
    const [row] = await appDb()
      .select({ day: timeEntries.day })
      .from(timeEntries)
      .innerJoin(taskSpheres, eq(taskSpheres.taskId, timeEntries.taskId))
      .innerJoin(tasks, eq(tasks.id, timeEntries.taskId))
      .where(
        and(
          eq(taskSpheres.sphereId, data.sphereId),
          isNull(timeEntries.deletedAt),
          isNull(tasks.deletedAt),
        ),
      )
      .groupBy(timeEntries.day)
      .having(sql`sum(${timeEntries.minutes}) >= ${ACTIVE_MINUTES}`)
      .orderBy(timeEntries.day)
      .limit(1);
    return row?.day ?? null;
  });

export const firstTimedDayQuery = (sphereId: string) =>
  queryOptions({
    queryKey: ["time-first", sphereId] as const,
    queryFn: ({ signal }) =>
      firstTimedDay({
        data: { sphereId },
        signal: AbortSignal.any([signal, AbortSignal.timeout(LOAD_TIMEOUT_MS)]),
      }),
    staleTime: RELOAD_MS,
    refetchOnWindowFocus: true,
    retry: false,
  });

export const timeRangeQuery = (from: Day, to: Day) =>
  queryOptions({
    queryKey: ["time-range", from, to] as const,
    queryFn: ({ signal }) =>
      listTimeEntriesRange({
        data: { from, to },
        signal: AbortSignal.any([signal, AbortSignal.timeout(LOAD_TIMEOUT_MS)]),
      }),
    staleTime: RELOAD_MS,
    refetchOnWindowFocus: true,
    retry: false,
  });

/** Inputs for balance math across days from…to: tasks with spheres, minutes, habits, marks. */
export function useBalanceData(from: Day, to: Day): BalanceData {
  const tasksQ = useCollection("tasks");
  const habitsQ = useCollection("habits");
  const marksQ = useCollection("habitMarks");
  const spheresQ = useCollection("spheres");
  const linksQ = useQuery(taskSpheresQuery);
  const timeQ = useQuery(timeRangeQuery(from, to));
  const nowDay = today();

  return useMemo(() => {
    const spheresByTask = new Map<string, string[]>();
    for (const l of linksQ.data ?? []) {
      const list = spheresByTask.get(l.taskId) ?? [];
      list.push(l.sphereId);
      spheresByTask.set(l.taskId, list);
    }
    return {
      tasks: (tasksQ.data ?? []).map((t) => ({
        id: t.id,
        status: t.status,
        date: t.date,
        doneAt: t.doneAt,
        deletedAt: t.deletedAt,
        sphereIds: spheresByTask.get(t.id) ?? [],
        repeat: t.repeat,
        repeatDone: t.repeatDone,
      })),
      timeEntries: timeQ.data ?? [],
      habits: habitsQ.data ?? [],
      habitMarks: (marksQ.data ?? []).map((m) => ({
        id: m.id,
        habitId: m.habitId,
        day: m.day,
        value: m.value,
        slip: m.slip,
        deletedAt: m.deletedAt,
      })),
      spheres: spheresQ.data ?? [],
      today: nowDay,
    };
  }, [tasksQ.data, habitsQ.data, marksQ.data, spheresQ.data, linksQ.data, timeQ.data, nowDay]);
}
