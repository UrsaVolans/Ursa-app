// Серверные функции слоя данных: экран зовёт их как обычные функции,
// TanStack Start превращает вызов в запрос к серверу. Каждый вход проверяет Zod.
import { createMiddleware, createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { COLL_NAMES, collections, recordId } from "~/data/collections";
import { listRecords, removeRecord, saveRecord } from "~/server/records";
import { splitTaskSeries } from "~/server/task-series";

const coll = z.enum(COLL_NAMES);

// Наружу — только короткий код ошибки, как в прототипе («invalid», «server_error»).
// Подробности (текст запроса к базе и т. п.) — только в лог сервера.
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
  // Поля записи проверяет схема своей коллекции: лишние и неверные — отказ.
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

/** Деление серии дела с повтором одной транзакцией (#336): старое закрыть, будущее создать. */
export const splitTaskSeriesFn = createServerFn({ method: "POST" })
  .middleware([shortErrors])
  .validator(
    z
      .object({
        old: collections.tasks.record,
        oldKnownUpdatedAt: z.date().nullable(),
        next: collections.tasks.record,
        nextSphereIds: z.array(recordId).max(40),
      })
      .strict(),
  )
  .handler(({ data }) =>
    splitTaskSeries(data.old, data.oldKnownUpdatedAt, data.next, data.nextSphereIds),
  );
