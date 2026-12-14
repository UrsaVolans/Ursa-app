// Task spheres are stored in a separate task_spheres table. Both screens and agents write to it (#177).
import { eq } from "drizzle-orm";
import { appDb } from "~/db/client";
import { taskSpheres } from "~/db/schema";

/** Replace a task's spheres completely (matching sphereIds in the prototype). */
export async function replaceTaskSpheres(taskId: string, sphereIds: readonly string[]) {
  await appDb().transaction(async (tx) => {
    await tx.delete(taskSpheres).where(eq(taskSpheres.taskId, taskId));
    const ids = [...new Set(sphereIds)];
    if (!ids.length) return;
    await tx
      .insert(taskSpheres)
      .values(ids.map((sphereId, position) => ({ taskId, sphereId, position })));
  });
}
