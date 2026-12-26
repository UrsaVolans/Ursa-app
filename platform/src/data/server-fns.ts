// Data-layer server functions: called like regular functions on screen while TanStack Start
// turns them into RPC requests. Every input is validated with Zod.
import { createMiddleware, createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { COLL_NAMES, collections, recordId } from "~/data/collections";
import { isDay } from "~/lib/dates";
import { listRecords, removeRecord, restoreSphere, saveRecord } from "~/server/records";
import { splitTaskSeries } from "~/server/task-series";
import { turnBack, turnInto } from "~/server/turn-into";

const coll = z.enum(COLL_NAMES);
const dayInput = z.string().refine(isDay, "Not a day");

// Only short error codes cross the wire (matching prototype: "invalid", "server_error").
// Full details (DB query errors, etc.) go to server logs only.
const shortErrors = createMiddleware({ type: "function" }).server(async ({ next }) => {
  try {
    return await next();
  } catch (e) {
    if (e instanceof z.ZodError) throw new Error("invalid");
    console.error("Слой данных:", e);
    throw new Error("server_error");
  }
});

export const listCollection = createServerFn({ method: "GET" })
  .middleware([shortErrors])
  .validator(z.object({ coll }).strict())
  .handler(({ data }) => listRecords(data.coll));

const saveInput = z
  .object({ coll, record: z.unknown(), knownUpdatedAt: z.date().nullable() })
  .strict()
  // Fields are validated by the collection's Zod schema; unknown or invalid values are rejected.
  .transform((input, ctx) => {
    const parsed = collections[input.coll].record.safeParse(input.record);
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        ctx.addIssue({ ...issue, path: ["record", ...issue.path] } as z.core.$ZodRawIssue);
      }
      return z.NEVER;
    }
    return { ...input, record: parsed.data };
  });

export const saveRecordFn = createServerFn({ method: "POST" })
  .middleware([shortErrors])
  .validator(saveInput)
  .handler(({ data }) => saveRecord(data.coll, data.record, data.knownUpdatedAt));

export const removeRecordFn = createServerFn({ method: "POST" })
  .middleware([shortErrors])
  .validator(z.object({ coll, id: recordId, knownUpdatedAt: z.date().nullable() }).strict())
  .handler(({ data }) => removeRecord(data.coll, data.id, data.knownUpdatedAt));

export const restoreSphereFn = createServerFn({ method: "POST" })
  .middleware([shortErrors])
  .validator(z.object({ id: recordId, knownUpdatedAt: z.date().nullable() }).strict())
  .handler(({ data }) => restoreSphere(data.id, data.knownUpdatedAt));

/** Split a repeating task series inside a single transaction (#336): close old, create future. */
export const splitTaskSeriesFn = createServerFn({ method: "POST" })
  .middleware([shortErrors])
  .validator(
    z
      .object({
        old: collections.tasks.record,
        oldKnownUpdatedAt: z.date().nullable(),
        next: collections.tasks.record,
        nextSphereIds: z.array(recordId).max(40),
        // Days whose logged minutes move to the new task; `to: null` = every later day (#619).
        moveTime: z.object({ from: dayInput, to: dayInput.nullable() }).strict(),
      })
      .strict(),
  )
  .handler(({ data }) =>
    splitTaskSeries(data.old, data.oldKnownUpdatedAt, data.next, data.nextSphereIds, data.moveTime),
  );

const entryRef = z
  .object({
    coll: z.enum(["tasks", "habits", "dayLogs", "ideas"]),
    id: recordId,
    knownUpdatedAt: z.date().nullable(),
  })
  .strict();
const entryRecord = z.discriminatedUnion("coll", [
  z.object({ coll: z.literal("tasks"), record: collections.tasks.record }),
  z.object({ coll: z.literal("habits"), record: collections.habits.record }),
  z.object({ coll: z.literal("dayLogs"), record: collections.dayLogs.record }),
  z.object({ coll: z.literal("ideas"), record: collections.ideas.record }),
]);

/** Turn a task, a habit, a day note or an idea into another kind (#694, #625): make the new one, leave the old. */
export const turnIntoFn = createServerFn({ method: "POST" })
  .middleware([shortErrors])
  .validator(
    z
      .object({ from: entryRef, made: entryRecord, taskSphereIds: z.array(recordId).max(40) })
      .strict(),
  )
  .handler(({ data }) => turnInto(data.from, data.made, data.taskSphereIds));

/** "Undo" of turnIntoFn. */
export const turnBackFn = createServerFn({ method: "POST" })
  .middleware([shortErrors])
  .validator(
    z
      .object({ made: entryRef, back: entryRecord, backKnownUpdatedAt: z.date().nullable() })
      .strict(),
  )
  .handler(({ data }) =>
    turnBack(data.made, { ...data.back, knownUpdatedAt: data.backKnownUpdatedAt }),
  );
