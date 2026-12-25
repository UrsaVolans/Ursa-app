// Today screen data (P5.4): task↔sphere links and daily minutes.
// time_entries uses a composite key, so saving minutes is a dedicated RPC rather than a collection.
import { createMiddleware, createServerFn } from "@tanstack/react-start";
import { and, asc, eq, isNotNull, isNull } from "drizzle-orm";
import { z } from "zod";
import { appDb } from "~/db/client";
import { tasks, taskSpheres, timeEntries } from "~/db/schema";
import { isDay } from "~/lib/dates";
import { cleanSegments, MAX_SEGMENTS, segmentsAfterEdit } from "~/lib/parallel-time";
import type { TimeEntry } from "~/lib/today-board";
import { recordId } from "~/data/collections";
import { replaceTaskSpheres } from "~/server/task-spheres";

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

/** All task-to-sphere links (ordered by position). */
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

/** Replace a task's spheres wholesale (matches sphereIds in prototype). */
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
    await replaceTaskSpheres(data.taskId, data.sphereIds);
    return { ok: true as const };
  });

/** Minutes logged on the selected day (including deleted tasks for #118). */
export const listDayTimeEntries = createServerFn({ method: "GET" })
  .middleware([shortErrors])
  .validator(z.object({ day: dayInput }).strict())
  .handler(async ({ data }): Promise<TimeEntry[]> => {
    const rows = await appDb()
      .select({
        taskId: timeEntries.taskId,
        day: timeEntries.day,
        minutes: timeEntries.minutes,
        segments: timeEntries.segments,
        deletedAt: timeEntries.deletedAt,
      })
      .from(timeEntries)
      .where(and(eq(timeEntries.day, data.day), isNull(timeEntries.deletedAt)));
    return rows;
  });

/**
 * Save minutes for one task on one day: 0 deletes the entry. The timer also sends its running
 * stretches (`segments`), which are added to the recorded ones; manual edits send minutes only.
 */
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
        segments: z
          .array(z.tuple([z.number().int().min(0), z.number().int().min(0)]))
          .max(MAX_SEGMENTS)
          .optional(),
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
        .set({ deletedAt: now, updatedAt: now, minutes: 0, segments: null })
        .where(and(eq(timeEntries.taskId, data.taskId), eq(timeEntries.day, data.day)));
      return { ok: true as const, minutes: 0 };
    }
    await db.transaction(async (tx) => {
      const [current] = await tx
        .select({ segments: timeEntries.segments })
        .from(timeEntries)
        .where(and(eq(timeEntries.taskId, data.taskId), eq(timeEntries.day, data.day)))
        .for("update");
      const kept = segmentsAfterEdit(current?.segments, minutes) ?? [];
      const segments = cleanSegments([...kept, ...(data.segments ?? [])]);
      await tx
        .insert(timeEntries)
        .values({
          taskId: data.taskId,
          day: data.day,
          minutes,
          segments,
          createdAt: now,
          updatedAt: now,
          deletedAt: null,
        })
        .onConflictDoUpdate({
          target: [timeEntries.taskId, timeEntries.day],
          set: { minutes, segments, updatedAt: now, deletedAt: null },
        });
    });
    return { ok: true as const, minutes };
  });

/** Sum of task minutes across all days: for one project ("Затрачено" / "Завершено" counters)
 * or, omitting projectId, all projects at once (counts on project cards). */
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

/** Minutes of the tasks of one project by day, for its history (#658). */
export const listProjectDayMinutes = createServerFn({ method: "GET" })
  .middleware([shortErrors])
  .validator(z.object({ projectId: recordId }).strict())
  .handler(async ({ data }): Promise<{ taskId: string; day: string; minutes: number }[]> => {
    const rows = await appDb()
      .select({
        taskId: timeEntries.taskId,
        day: timeEntries.day,
        minutes: timeEntries.minutes,
      })
      .from(timeEntries)
      .innerJoin(tasks, eq(tasks.id, timeEntries.taskId))
      .where(
        and(
          eq(tasks.projectId, data.projectId),
          isNull(timeEntries.deletedAt),
          isNull(tasks.deletedAt),
        ),
      );
    return rows.filter((r) => r.minutes > 0);
  });
