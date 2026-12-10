// Данные экрана «Сегодня» (П5.4): связи дело↔сфера и минуты за день.
// time_entries — составной ключ, поэтому запись минут — отдельная функция, не коллекция.
import { createMiddleware, createServerFn } from "@tanstack/react-start";
import { and, asc, eq, isNotNull, isNull } from "drizzle-orm";
import { z } from "zod";
import { appDb } from "~/db/client";
import { projectSpheres, tasks, taskSpheres, timeEntries } from "~/db/schema";
import { isDay } from "~/lib/dates";
import type { TimeEntry } from "~/lib/today-board";
import { recordId } from "~/data/collections";

const shortErrors = createMiddleware({ type: "function" }).server(async ({ next }) => {
  try {
    return await next();
  } catch (e) {
    if (e instanceof z.ZodError) throw new Error("invalid");
    console.error("today-data:", e);
    throw new Error("server_error");
  }
});

const dayInput = z
  .string()
  .refine(isDay, "Не день")
  .transform((d) => d);

export type TaskSphereLink = { taskId: string; sphereId: string; position: number };
export type ProjectSphereLink = { projectId: string; sphereId: string; position: number };

/** Все связи дел и сфер (порядок — position). */
export const listTaskSphereLinks = createServerFn({ method: "GET" })
  .middleware([shortErrors])
  .handler(async (): Promise<TaskSphereLink[]> => {
    const rows = await appDb()
      .select({
        taskId: taskSpheres.taskId,
        sphereId: taskSpheres.sphereId,
        position: taskSpheres.position,
      })
      .from(taskSpheres)
      .orderBy(asc(taskSpheres.position), asc(taskSpheres.taskId));
    return rows;
  });

/** Связи проектов и сфер — подписи в выборе проекта шторки дела. */
export const listProjectSphereLinks = createServerFn({ method: "GET" })
  .middleware([shortErrors])
  .handler(async (): Promise<ProjectSphereLink[]> => {
    return appDb()
      .select({
        projectId: projectSpheres.projectId,
        sphereId: projectSpheres.sphereId,
        position: projectSpheres.position,
      })
      .from(projectSpheres)
      .orderBy(asc(projectSpheres.position), asc(projectSpheres.projectId));
  });

/** Заменить сферы дела целиком (как sphereIds в прототипе). */
export const setTaskSphereLinks = createServerFn({ method: "POST" })
  .middleware([shortErrors])
  .validator(
    z
      .object({
        taskId: recordId,
        sphereIds: z.array(recordId).max(40),
      })
      .strict(),
  )
  .handler(async ({ data }) => {
    const db = appDb();
    await db.transaction(async (tx) => {
      await tx.delete(taskSpheres).where(eq(taskSpheres.taskId, data.taskId));
      const ids = [...new Set(data.sphereIds)];
      if (!ids.length) return;
      await tx.insert(taskSpheres).values(
        ids.map((sphereId, position) => ({
          taskId: data.taskId,
          sphereId,
          position,
        })),
      );
    });
    return { ok: true as const };
  });

/** Минуты за выбранный день (включая записи к уже удалённым делам — для #118). */
export const listDayTimeEntries = createServerFn({ method: "GET" })
  .middleware([shortErrors])
  .validator(z.object({ day: dayInput }).strict())
  .handler(async ({ data }): Promise<TimeEntry[]> => {
    const rows = await appDb()
      .select({
        taskId: timeEntries.taskId,
        day: timeEntries.day,
        minutes: timeEntries.minutes,
        deletedAt: timeEntries.deletedAt,
      })
      .from(timeEntries)
      .where(and(eq(timeEntries.day, data.day), isNull(timeEntries.deletedAt)));
    return rows;
  });

/** Минуты по делу в день: 0 — убрать запись. */
export const setTaskSpent = createServerFn({ method: "POST" })
  .middleware([shortErrors])
  .validator(
    z
      .object({
        taskId: z.string().min(1).max(120),
        day: dayInput,
        minutes: z
          .number()
          .int()
          .min(0)
          .max(24 * 60),
      })
      .strict(),
  )
  .handler(async ({ data }) => {
    const db = appDb();
    const now = new Date();
    const minutes = Math.round(data.minutes);
    if (minutes <= 0) {
      await db
        .update(timeEntries)
        .set({ deletedAt: now, updatedAt: now, minutes: 0 })
        .where(and(eq(timeEntries.taskId, data.taskId), eq(timeEntries.day, data.day)));
      return { ok: true as const, minutes: 0 };
    }
    await db
      .insert(timeEntries)
      .values({
        taskId: data.taskId,
        day: data.day,
        minutes,
        createdAt: now,
        updatedAt: now,
        deletedAt: null,
      })
      .onConflictDoUpdate({
        target: [timeEntries.taskId, timeEntries.day],
        set: { minutes, updatedAt: now, deletedAt: null },
      });
    return { ok: true as const, minutes };
  });

/** Сумма минут по делам за все дни: одного проекта (плашки «Затрачено» / «Завершено»)
 * или, без projectId, всех проектов сразу (числа на карточках списка). */
export const listProjectTimeMinutes = createServerFn({ method: "GET" })
  .middleware([shortErrors])
  .validator(z.object({ projectId: recordId.optional() }).strict())
  .handler(async ({ data }): Promise<{ taskId: string; minutes: number }[]> => {
    const rows = await appDb()
      .select({
        taskId: timeEntries.taskId,
        minutes: timeEntries.minutes,
      })
      .from(timeEntries)
      .innerJoin(tasks, eq(tasks.id, timeEntries.taskId))
      .where(
        and(
          data.projectId ? eq(tasks.projectId, data.projectId) : isNotNull(tasks.projectId),
          isNull(timeEntries.deletedAt),
          isNull(tasks.deletedAt),
        ),
      );
    const byTask = new Map<string, number>();
    for (const r of rows) {
      if (r.minutes > 0) byTask.set(r.taskId, (byTask.get(r.taskId) ?? 0) + r.minutes);
    }
    return [...byTask.entries()].map(([taskId, minutes]) => ({ taskId, minutes }));
  });
