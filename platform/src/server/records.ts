// Reading and writing records in Postgres — server-only.
// As in the prototype: check updatedAt before writing.
// If the server record is newer than what the screen saw, do not overwrite and return the fresh copy.
import { asc, eq, inArray } from "drizzle-orm";
import type { PgTable } from "drizzle-orm/pg-core";
import { appDb } from "~/db/client";
import {
  type CollName,
  type HabitRow,
  type ProjectRow,
  type Row,
  collections,
} from "~/data/collections";
import { habitSpheres, habits, projectSpheres, projects, spheres } from "~/db/schema";

export type SaveResult<C extends CollName> =
  | { ok: true; record: Row<C> }
  | { ok: false; code: "conflict"; record: Row<C> }
  | { ok: false; code: "not_found" };

/** Is the server record newer than what the screen saw? If the screen never saw it, also treat as newer. */
export function isNewer(server: Date, known: Date | null): boolean {
  return !known || server.getTime() > known.getTime();
}

// All collections share common fields (id, createdAt, updatedAt, deletedAt) —
// from here we work with the table as "any table with these fields".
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

type SphereLinkKind = "projectId" | "habitId";

async function sphereIdsByParent(
  tx: Db,
  kind: SphereLinkKind,
  parentIds: string[],
): Promise<Map<string, string[]>> {
  const map = new Map<string, string[]>();
  if (!parentIds.length) return map;
  if (kind === "projectId") {
    const rows = await tx
      .select()
      .from(projectSpheres)
      .where(inArray(projectSpheres.projectId, parentIds))
      .orderBy(asc(projectSpheres.position));
    for (const r of rows) {
      const list = map.get(r.projectId) ?? [];
      list.push(r.sphereId);
      map.set(r.projectId, list);
    }
    return map;
  }
  const rows = await tx
    .select()
    .from(habitSpheres)
    .where(inArray(habitSpheres.habitId, parentIds))
    .orderBy(asc(habitSpheres.position));
  for (const r of rows) {
    const list = map.get(r.habitId) ?? [];
    list.push(r.sphereId);
    map.set(r.habitId, list);
  }
  return map;
}

function withProjectSpheres(
  row: typeof projects.$inferSelect,
  ids: Map<string, string[]>,
): ProjectRow {
  return { ...row, sphereIds: ids.get(row.id) ?? [] };
}

function withHabitSpheres(row: typeof habits.$inferSelect, ids: Map<string, string[]>): HabitRow {
  return { ...row, sphereIds: ids.get(row.id) ?? [] };
}

async function replaceProjectSpheres(tx: Db, projectId: string, sphereIds: string[]) {
  await tx.delete(projectSpheres).where(eq(projectSpheres.projectId, projectId));
  if (!sphereIds.length) return;
  await tx
    .insert(projectSpheres)
    .values(sphereIds.map((sphereId, position) => ({ projectId, sphereId, position })));
}

export async function replaceHabitSpheres(tx: Db, habitId: string, sphereIds: string[]) {
  await tx.delete(habitSpheres).where(eq(habitSpheres.habitId, habitId));
  if (!sphereIds.length) return;
  await tx
    .insert(habitSpheres)
    .values(sphereIds.map((sphereId, position) => ({ habitId, sphereId, position })));
}

export async function listRecords<C extends CollName>(coll: C): Promise<Row<C>[]> {
  if (coll === "projects") {
    const db = appDb();
    const rows = await db.select().from(projects).orderBy(asc(projects.id));
    const ids = await sphereIdsByParent(
      db,
      "projectId",
      rows.map((r) => r.id),
    );
    return rows.map((r) => withProjectSpheres(r, ids)) as Row<C>[];
  }
  if (coll === "habits") {
    const db = appDb();
    const rows = await db.select().from(habits).orderBy(asc(habits.id));
    const ids = await sphereIdsByParent(
      db,
      "habitId",
      rows.map((r) => r.id),
    );
    return rows.map((r) => withHabitSpheres(r, ids)) as Row<C>[];
  }
  const table = tableOf(coll);
  const rows = await appDb().select().from(table).orderBy(asc(table.id));
  return rows as Row<C>[];
}

/** Write a single record (new or edit). draft has already been validated by Zod. */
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
        const ids = await sphereIdsByParent(tx, "projectId", [current.id]);
        return { ok: false, code: "conflict", record: withProjectSpheres(current, ids) as Row<C> };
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
      const ids = await sphereIdsByParent(tx, "projectId", [saved!.id]);
      return { ok: true, record: withProjectSpheres(saved!, ids) as Row<C> };
    });
  }

  if (coll === "habits") {
    const { sphereIds, ...rest } = draft as { id: string; sphereIds?: string[] } & Record<
      string,
      unknown
    >;
    const spheres = Array.isArray(sphereIds) ? sphereIds : undefined;
    return appDb().transaction(async (tx) => {
      const [current] = await tx.select().from(habits).where(eq(habits.id, draft.id)).for("update");
      if (current && isNewer(current.updatedAt, knownUpdatedAt)) {
        const ids = await sphereIdsByParent(tx, "habitId", [current.id]);
        return { ok: false, code: "conflict", record: withHabitSpheres(current, ids) as Row<C> };
      }
      const [saved] = await tx
        .insert(habits)
        .values({ ...rest, createdAt: now, updatedAt: now } as typeof habits.$inferInsert)
        .onConflictDoUpdate({
          target: habits.id,
          set: { ...rest, updatedAt: now } as Partial<typeof habits.$inferInsert>,
        })
        .returning();
      if (spheres) await replaceHabitSpheres(tx, saved!.id, spheres);
      const ids = await sphereIdsByParent(tx, "habitId", [saved!.id]);
      return { ok: true, record: withHabitSpheres(saved!, ids) as Row<C> };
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
    // Diary (#158): record id is the day itself, so writing to a day whose entry was deleted restores it.
    const revive = coll === "diary" ? { deletedAt: null } : {};
    const [saved] = await tx
      .insert(table)
      .values({ ...draft, createdAt: now, updatedAt: now })
      .onConflictDoUpdate({ target: table.id, set: { ...draft, ...revive, updatedAt: now } })
      .returning();
    return { ok: true, record: saved as Row<C> };
  });
}

/** Delete by marking deletedAt only; the record remains in the database. */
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
        const ids = await sphereIdsByParent(tx, "projectId", [current.id]);
        return { ok: false, code: "conflict", record: withProjectSpheres(current, ids) as Row<C> };
      }
      const [saved] = await tx
        .update(projects)
        .set({ deletedAt: now, updatedAt: now })
        .where(eq(projects.id, id))
        .returning();
      const ids = await sphereIdsByParent(tx, "projectId", [saved!.id]);
      return { ok: true, record: withProjectSpheres(saved!, ids) as Row<C> };
    });
  }

  if (coll === "habits") {
    return appDb().transaction(async (tx) => {
      const [current] = await tx.select().from(habits).where(eq(habits.id, id)).for("update");
      if (!current) return { ok: false, code: "not_found" };
      if (isNewer(current.updatedAt, knownUpdatedAt)) {
        const ids = await sphereIdsByParent(tx, "habitId", [current.id]);
        return { ok: false, code: "conflict", record: withHabitSpheres(current, ids) as Row<C> };
      }
      const [saved] = await tx
        .update(habits)
        .set({ deletedAt: now, updatedAt: now })
        .where(eq(habits.id, id))
        .returning();
      const ids = await sphereIdsByParent(tx, "habitId", [saved!.id]);
      return { ok: true, record: withHabitSpheres(saved!, ids) as Row<C> };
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

/** Undo of a removal. A sphere keeps its links while it is removed, so clearing deletedAt is enough. */
export async function restoreSphere(
  id: string,
  knownUpdatedAt: Date | null,
  now = new Date(),
): Promise<SaveResult<"spheres">> {
  return appDb().transaction(async (tx) => {
    const [current] = await tx.select().from(spheres).where(eq(spheres.id, id)).for("update");
    if (!current) return { ok: false, code: "not_found" };
    if (isNewer(current.updatedAt, knownUpdatedAt)) {
      return { ok: false, code: "conflict", record: current };
    }
    const [saved] = await tx
      .update(spheres)
      .set({ deletedAt: null, updatedAt: now })
      .where(eq(spheres.id, id))
      .returning();
    return { ok: true, record: saved! };
  });
}
