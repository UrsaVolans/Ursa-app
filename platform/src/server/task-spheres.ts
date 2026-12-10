// Сферы дела — отдельная таблица task_spheres. Пишут и экраны, и агенты (#177).
import { eq } from "drizzle-orm";
import { appDb } from "~/db/client";
import { taskSpheres } from "~/db/schema";

/** Заменить сферы дела целиком (как sphereIds в прототипе). */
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
