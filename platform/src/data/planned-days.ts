// Future days with open tasks for the day strip (P5.3 / #67) and month calendar (#110).
// Full task layer lives in P5.4; this only fetches planned days for dots.
import { queryOptions } from "@tanstack/react-query";
import { createMiddleware, createServerFn } from "@tanstack/react-start";
import { and, eq, gt, isNull } from "drizzle-orm";
import { z } from "zod";
import { appDb } from "~/db/client";
import { projects, tasks } from "~/db/schema";
import { type Day, isDay, today } from "~/lib/dates";
import { plannedDays } from "~/lib/day-plan";

const shortErrors = createMiddleware({ type: "function" }).server(async ({ next }) => {
  try {
    return await next();
  } catch (e) {
    if (e instanceof z.ZodError) throw new Error("invalid");
    console.error("planned-days:", e);
    throw new Error("server_error");
  }
});

/** List of day strings (YYYY-MM-DD) that need an indicator dot. */
export const listPlannedDays = createServerFn({ method: "GET" })
  .middleware([shortErrors])
  .handler(async (): Promise<Day[]> => {
    const day = today();
    const db = appDb();
    const openTasks = await db
      .select({
        deletedAt: tasks.deletedAt,
        status: tasks.status,
        date: tasks.date,
        projectId: tasks.projectId,
        repeat: tasks.repeat,
      })
      .from(tasks)
      .where(and(isNull(tasks.deletedAt), eq(tasks.status, "open"), gt(tasks.date, day)));
    const projectRows = await db
      .select({ id: projects.id, deletedAt: projects.deletedAt, status: projects.status })
      .from(projects);
    return [...plannedDays(openTasks, projectRows, day)].filter(isDay).sort();
  });

/** Single shared query for day strip and calendar dots: refreshes at most every 15s. */
export const plannedDaysQuery = queryOptions({
  queryKey: ["planned-days"],
  queryFn: () => listPlannedDays(),
  staleTime: 15_000,
  refetchOnWindowFocus: true,
  retry: false,
});
