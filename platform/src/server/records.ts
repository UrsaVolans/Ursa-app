// Чтение и запись записей в Postgres — только на сервере.
// Как в прототипе (app/js/store.js, put): перед записью сверяем «изменено».
// Если на сервере запись новее той, что видел экран, — не затираем, отдаём свежую.
import { asc, eq, inArray } from "drizzle-orm";
import type { PgTable } from "drizzle-orm/pg-core";
import { appDb } from "~/db/client";
import { type CollName, type ProjectRow, type Row, collections } from "~/data/collections";
import { projectSpheres, projects } from "~/db/schema";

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

type Db = {
  select: ReturnType<typeof appDb>["select"];
  delete: ReturnType<typeof appDb>["delete"];
  insert: ReturnType<typeof appDb>["insert"];
};

async function sphereIdsByProject(tx: Db, projectIds: string[]): Promise<Map<string, string[]>> {
  const map = new Map<string, string[]>();
  if (!projectIds.length) return map;
  const rows = await tx
    .select()
    .from(projectSpheres)
    .where(inArray(projectSpheres.projectId, projectIds))
    .orderBy(asc(projectSpheres.position));
  for (const r of rows) {
    const list = map.get(r.projectId) ?? [];
    list.push(r.sphereId);
    map.set(r.projectId, list);
  }
  return map;
}

function withSpheres(row: typeof projects.$inferSelect, ids: Map<string, string[]>): ProjectRow {
  return { ...row, sphereIds: ids.get(row.id) ?? [] };
}

async function replaceProjectSpheres(tx: Db, projectId: string, sphereIds: string[]) {
  await tx.delete(projectSpheres).where(eq(projectSpheres.projectId, projectId));
  if (!sphereIds.length) return;
  await tx
    .insert(projectSpheres)
    .values(sphereIds.map((sphereId, position) => ({ projectId, sphereId, position })));
}

export async function listRecords<C extends CollName>(coll: C): Promise<Row<C>[]> {
  if (coll === "projects") {
    const db = appDb();
    const rows = await db.select().from(projects).orderBy(asc(projects.id));
    const ids = await sphereIdsByProject(
      db,
      rows.map((r) => r.id),
    );
    return rows.map((r) => withSpheres(r, ids)) as Row<C>[];
  }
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
  if (coll === "projects") {
    const { sphereIds, ...rest } = draft as { id: string; sphereIds?: string[] } & Record<
      string,
      unknown
    >;
    const spheres = Array.isArray(sphereIds) ? sphereIds : undefined;
    return appDb().transaction(async (tx) => {
      const [current] = await tx
        .select()
        .from(projects)
        .where(eq(projects.id, draft.id))
        .for("update");
      if (current && isNewer(current.updatedAt, knownUpdatedAt)) {
        const ids = await sphereIdsByProject(tx, [current.id]);
        return { ok: false, code: "conflict", record: withSpheres(current, ids) as Row<C> };
      }
      const [saved] = await tx
        .insert(projects)
        .values({ ...rest, createdAt: now, updatedAt: now } as typeof projects.$inferInsert)
        .onConflictDoUpdate({
          target: projects.id,
          set: { ...rest, updatedAt: now } as Partial<typeof projects.$inferInsert>,
        })
        .returning();
      if (spheres) await replaceProjectSpheres(tx, saved!.id, spheres);
      const ids = await sphereIdsByProject(tx, [saved!.id]);
      return { ok: true, record: withSpheres(saved!, ids) as Row<C> };
    });
  }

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
  if (coll === "projects") {
    return appDb().transaction(async (tx) => {
      const [current] = await tx.select().from(projects).where(eq(projects.id, id)).for("update");
      if (!current) return { ok: false, code: "not_found" };
      if (isNewer(current.updatedAt, knownUpdatedAt)) {
        const ids = await sphereIdsByProject(tx, [current.id]);
        return { ok: false, code: "conflict", record: withSpheres(current, ids) as Row<C> };
      }
      const [saved] = await tx
        .update(projects)
        .set({ deletedAt: now, updatedAt: now })
        .where(eq(projects.id, id))
        .returning();
      const ids = await sphereIdsByProject(tx, [saved!.id]);
      return { ok: true, record: withSpheres(saved!, ids) as Row<C> };
    });
  }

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
