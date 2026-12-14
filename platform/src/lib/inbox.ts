// "Входящие" (Inbox) and "Когда-нибудь" (Someday) are derived views, never stored (#123, #195).
// Based on isInbox / isSomeday / inboxGroups in app/js/nav.js.
import { timeOf } from "./dates";
import { isInactiveTask, type BoardProject } from "./today-board";

export const IB_SORTS = [
  ["new", "Последние внесённые"],
  ["old", "Сначала первые"],
  ["date", "По дате"],
  ["sphere", "По сфере"],
  ["project", "По проекту"],
] as const;

export type IbSort = (typeof IB_SORTS)[number][0];

export const IB_SORT_KEY = "lifeapp.ibSort";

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

export type InboxSphere = {
  id: string;
  title: string;
  color: string;
  order?: number | null;
  deletedAt: Date | string | null;
  archived?: boolean | null;
};

export type InboxProject = BoardProject & {
  title: string;
  order?: number | null;
};

/** Active spheres for Inbox exclusion check: non-deleted only (matches prototype). */
export function hasLiveSphere(
  task: Pick<InboxTask, "sphereIds">,
  spheres: ReadonlyMap<string, Pick<InboxSphere, "deletedAt">>,
): boolean {
  return task.sphereIds.some((id) => {
    const sp = spheres.get(id);
    return !!sp && !sp.deletedAt;
  });
}

/** No project and no active sphere → belongs in Inbox. */
export function isInboxTask(
  task: Pick<InboxTask, "deletedAt" | "status" | "projectId" | "sphereIds">,
  spheres: ReadonlyMap<string, Pick<InboxSphere, "deletedAt">>,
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

/** Items shown in the Inbox sheet: inbox ∪ someday (a task may match both). */
export function inInboxSheet(
  task: InboxTask,
  spheres: ReadonlyMap<string, Pick<InboxSphere, "deletedAt">>,
  projects: ReadonlyMap<string, BoardProject>,
): boolean {
  return isInboxTask(task, spheres) || isSomedayTask(task, projects);
}

export function readIbSort(raw: string | null | undefined): IbSort {
  return IB_SORTS.some(([k]) => k === raw) ? (raw as IbSort) : "new";
}

const newest = (a: InboxTask, b: InboxTask) => timeOf(b.createdAt) - timeOf(a.createdAt);

export type InboxGroup = { title?: string; items: InboxTask[] };

/** Inbox groups ordered by the selected sort mode. */
export function inboxGroups(
  items: InboxTask[],
  sort: IbSort,
  spheres: readonly InboxSphere[],
  projects: readonly InboxProject[],
): InboxGroup[] {
  const list = items.slice();
  if (sort === "old") return [{ items: list.sort((a, b) => newest(b, a)) }];
  if (sort === "date") {
    return [
      {
        items: list.sort(
          (a, b) =>
            Number(!a.date) - Number(!b.date) ||
            String(a.date || "").localeCompare(String(b.date || "")) ||
            newest(a, b),
        ),
      },
    ];
  }
  if (sort === "new") return [{ items: list.sort(newest) }];

  const bySphere = sort === "sphere";
  const live = bySphere
    ? spheres
        .filter((s) => !s.deletedAt && !s.archived)
        .slice()
        .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
    : projects
        .filter((p) => !p.deletedAt)
        .slice()
        .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));

  const of = (t: InboxTask) => {
    if (bySphere) {
      const id = t.sphereIds.find((sid) => {
        const sp = spheres.find((s) => s.id === sid);
        return sp && !sp.deletedAt && !sp.archived;
      });
      return id ? live.find((r) => r.id === id) : undefined;
    }
    return t.projectId ? live.find((r) => r.id === t.projectId) : undefined;
  };

  list.sort(newest);
  return [
    ...live.map((r) => ({
      title: r.title.trim() || "Без названия",
      items: list.filter((t) => of(t)?.id === r.id),
    })),
    {
      title: bySphere ? "Без сферы" : "Без проекта",
      items: list.filter((t) => !of(t)),
    },
  ].filter((g) => g.items.length);
}
