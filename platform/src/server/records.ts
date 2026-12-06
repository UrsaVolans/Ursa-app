// Чтение и запись записей в Postgres — только на сервере.
// Как в прототипе (app/js/store.js, put): перед записью сверяем «изменено».
// Если на сервере запись новее той, что видел экран, — не затираем, отдаём свежую.
import { asc, eq } from "drizzle-orm";
import type { PgTable } from "drizzle-orm/pg-core";
import { appDb } from "~/db/client";
import { type CollName, type Row, collections } from "~/data/collections";

export type SaveResult<C extends CollName> =
  | { ok: true; record: Row<C> }
  | { ok: false; code: "conflict"; record: Row<C> }
  | { ok: false; code: "not_found" };

/** Запись на сервере новее той, что видел экран? Экран не видел её вовсе — тоже «новее». */
export function isNewer(server: Date, known: Date | null): boolean {
  return !known || server.getTime() > known.getTime();
}

// У всех коллекций одинаковые общие поля (id, createdAt, updatedAt, deletedAt) —
// дальше работаем с таблицей как с «любой таблицей с этими полями».
type Common = { id: string; createdAt: Date; updatedAt: Date; deletedAt: Date | null };
function tableOf(coll: CollName) {
  const table = collections[coll].table;
  return table as unknown as PgTable & {
    id: typeof table.id;
    updatedAt: typeof table.updatedAt;
  };
}

export async function listRecords<C extends CollName>(coll: C): Promise<Row<C>[]> {
  const table = tableOf(coll);
  const rows = await appDb().select().from(table).orderBy(asc(table.id));
  return rows as Row<C>[];
}

/** Записать одну запись (новую или правку). draft уже проверен Zod. */
export async function saveRecord<C extends CollName>(
  coll: C,
  draft: { id: string } & Record<string, unknown>,
  knownUpdatedAt: Date | null,
  now = new Date(),
): Promise<SaveResult<C>> {
  const table = tableOf(coll);
  return appDb().transaction(async (tx) => {
    const [current] = (await tx
      .select()
      .from(table)
      .where(eq(table.id, draft.id))
      .for("update")) as Common[];
    if (current && isNewer(current.updatedAt, knownUpdatedAt)) {
      return { ok: false, code: "conflict", record: current as Row<C> };
    }
    const [saved] = await tx
      .insert(table)
      .values({ ...draft, createdAt: now, updatedAt: now })
      .onConflictDoUpdate({ target: table.id, set: { ...draft, updatedAt: now } })
      .returning();
    return { ok: true, record: saved as Row<C> };
  });
}

/** Удалить — только пометкой «удалено», запись остаётся в базе. */
export async function removeRecord<C extends CollName>(
  coll: C,
  id: string,
  knownUpdatedAt: Date | null,
  now = new Date(),
): Promise<SaveResult<C>> {
  const table = tableOf(coll);
  return appDb().transaction(async (tx) => {
    const [current] = (await tx
      .select()
      .from(table)
      .where(eq(table.id, id))
      .for("update")) as Common[];
    if (!current) return { ok: false, code: "not_found" };
    if (isNewer(current.updatedAt, knownUpdatedAt)) {
      return { ok: false, code: "conflict", record: current as Row<C> };
    }
    const [saved] = await tx
      .update(table)
      .set({ deletedAt: now, updatedAt: now })
      .where(eq(table.id, id))
      .returning();
    return { ok: true, record: saved as Row<C> };
  });
}
