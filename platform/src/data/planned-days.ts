// Будущие дни с открытыми делами для полосы дней (П5.3 / #67) и календаря месяца (#110).
// Полный слой задач — в П5.4; здесь только чтение для точек.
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

/** Список дней (строки YYYY-MM-DD), над которыми нужна точка. */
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

/** Один запрос точек на полосу дней и календарь: перечитываем не чаще раза в 15 секунд. */
export const plannedDaysQuery = queryOptions({
  queryKey: ["planned-days"],
  queryFn: () => listPlannedDays(),
  staleTime: 15_000,
  refetchOnWindowFocus: true,
  retry: false,
});
