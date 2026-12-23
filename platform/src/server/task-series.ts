// Splitting a recurring task series (#84, #336): the old task is closed, and the future becomes a new task.
// All in one transaction: if the new record fails to write (network, database), the old one stays intact,
// and future occurrences are not lost.
import { and, eq, gte, lte } from "drizzle-orm";
import type { Draft, Row } from "~/data/collections";
import { appDb } from "~/db/client";
import { taskSpheres, tasks, timeEntries } from "~/db/schema";
import type { Day } from "~/lib/dates";
import { isNewer } from "./records";

export type SplitResult =
  | { ok: true; old: Row<"tasks">; next: Row<"tasks"> }
  | { ok: false; code: "conflict"; record: Row<"tasks"> }
  | { ok: false; code: "not_found" };

export async function splitTaskSeries(
  old: Draft<"tasks">,
  oldKnownUpdatedAt: Date | null,
  next: Draft<"tasks">,
  nextSphereIds: readonly string[],
  moveTime: { from: Day; to: Day | null },
  now = new Date(),
): Promise<SplitResult> {
  return appDb().transaction(async (tx) => {
    const [current] = await tx.select().from(tasks).where(eq(tasks.id, old.id)).for("update");
    if (!current) return { ok: false, code: "not_found" };
    if (isNewer(current.updatedAt, oldKnownUpdatedAt)) {
      return { ok: false, code: "conflict", record: current };
    }
    const [savedOld] = await tx
      .update(tasks)
      .set({ ...old, updatedAt: now })
      .where(eq(tasks.id, old.id))
      .returning();
    const [savedNext] = await tx
      .insert(tasks)
      .values({ ...next, createdAt: now, updatedAt: now })
      .returning();
    const ids = [...new Set(nextSphereIds)];
    if (ids.length) {
      await tx
        .insert(taskSpheres)
        .values(ids.map((sphereId, position) => ({ taskId: savedNext!.id, sphereId, position })));
    }
    // Logged minutes follow the occurrences they belong to.
    await tx
      .update(timeEntries)
      .set({ taskId: savedNext!.id, updatedAt: now })
      .where(
        and(
          eq(timeEntries.taskId, old.id),
          gte(timeEntries.day, moveTime.from),
          moveTime.to ? lte(timeEntries.day, moveTime.to) : undefined,
        ),
      );
    return { ok: true, old: savedOld!, next: savedNext! };
  });
}
