// Inbox and Someday are derived views, never stored (#123, #195). The Inbox sheet (#655) lists open
// tasks without a project that have no date or no sphere, today's catch first.
import { addDays, type Day, dayOf, timeOf } from "./dates";
import { dayMonth } from "./format";
import { isInactiveTask, type BoardProject } from "./today-board";

export type InboxTask = {
  id: string;
  title: string;
  note: string;
  date: string | null;
  dayPart: string;
  status: string;
  order: number | null;
  projectId: string | null;
  deletedAt: Date | string | null;
  createdAt: Date | string;
  sphereIds: string[];
};

export type InboxSphere = { deletedAt: Date | string | null };

/** Active spheres for Inbox exclusion check: non-deleted only (matches prototype). */
export function hasLiveSphere(
  task: Pick<InboxTask, "sphereIds">,
  spheres: ReadonlyMap<string, InboxSphere>,
): boolean {
  return task.sphereIds.some((id) => {
    const sp = spheres.get(id);
    return !!sp && !sp.deletedAt;
  });
}

/** No project and no active sphere → belongs in Inbox. */
export function isInboxTask(
  task: Pick<InboxTask, "deletedAt" | "status" | "projectId" | "sphereIds">,
  spheres: ReadonlyMap<string, InboxSphere>,
): boolean {
  return (
    !task.deletedAt && task.status === "open" && !task.projectId && !hasLiveSphere(task, spheres)
  );
}

/** No date and not in an inactive project → belongs in Someday. */
export function isSomedayTask(
  task: Pick<InboxTask, "deletedAt" | "status" | "date" | "projectId">,
  projects: ReadonlyMap<string, BoardProject>,
): boolean {
  return !task.deletedAt && task.status === "open" && !task.date && !isInactiveTask(task, projects);
}

/** Row of the Inbox sheet: an open task without a project that has no date or no sphere. */
export function inInboxSheet(
  task: Pick<InboxTask, "deletedAt" | "status" | "projectId" | "date" | "sphereIds">,
  spheres: ReadonlyMap<string, InboxSphere>,
): boolean {
  if (task.deletedAt || task.status !== "open" || task.projectId) return false;
  return !task.date || !hasLiveSphere(task, spheres);
}

/** Tasks captured today and the rest, the newest first in both. */
export function inboxGroups<T extends Pick<InboxTask, "createdAt">>(
  items: readonly T[],
  now: Day,
): { added: T[]; earlier: T[] } {
  const sorted = [...items].sort((a, b) => timeOf(b.createdAt) - timeOf(a.createdAt));
  const isNew = (t: T) => dayOf(t.createdAt) === now;
  return { added: sorted.filter(isNew), earlier: sorted.filter((t) => !isNew(t)) };
}

/** Date at the right edge of a row: "Today", "Tomorrow", "25 Dec". */
export function inboxDate(date: Day, now: Day): string {
  if (date === now) return "Today";
  return date === addDays(now, 1) ? "Tomorrow" : dayMonth(date);
}
