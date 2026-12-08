// Данные экрана «Сегодня» (П5.4): связи дело↔сфера и минуты за день.
// time_entries — составной ключ, поэтому запись минут — отдельная функция, не коллекция.
import { createMiddleware, createServerFn } from "@tanstack/react-start";
import { and, asc, eq, isNull } from "drizzle-orm";
import { z } from "zod";
import { appDb } from "~/db/client";
import { taskSpheres, timeEntries } from "~/db/schema";
import { isDay } from "~/lib/dates";
import type { TimeEntry } from "~/lib/today-board";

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
