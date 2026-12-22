// Everything needed by /mcp tools (#177) in a single read pass. Read-only select queries.
import { appDb } from "~/db/client";
import { taskSpheres, timeEntries } from "~/db/schema";
import type { AgentData } from "~/lib/agent-view";
import { listRecords } from "~/server/records";

export async function loadAgentData(): Promise<AgentData> {
  const db = appDb();
  const [
    tasks,
    habits,
    habitMarks,
    projects,
    spheres,
    sphereRatings,
    milestones,
    notes,
    diary,
    links,
    times,
  ] = await Promise.all([
    listRecords("tasks"),
    listRecords("habits"),
    listRecords("habitMarks"),
    listRecords("projects"),
    listRecords("spheres"),
    listRecords("sphereRatings"),
    listRecords("milestones"),
    listRecords("projectNotes"),
    listRecords("diary"),
    db.select().from(taskSpheres),
    db.select().from(timeEntries),
  ]);
  return {
    tasks,
    habits,
    habitMarks,
    projects,
    spheres,
    sphereRatings,
    milestones,
    notes,
    diary,
    taskSpheres: links,
    timeEntries: times,
  };
}
