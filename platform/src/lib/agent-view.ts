// What an agent sees via /mcp (#177). Uses the same visibility rules as the screens
// so the agent and app stay consistent. Images (covers, photos) are omitted.
import type { HabitRow, ProjectRow, Row } from "~/data/collections";
import { type Day, today } from "./dates";
import {
  habitDone,
  habitOnDay,
  habitPlanOn,
  habitValue,
  liveHabits,
  type HabitMarkRecord,
} from "./habits";
import { isInboxTask, isSomedayTask } from "./inbox";
import { liveProjects, projectStats, projectTaskBuckets, projectYear, statusOf } from "./projects";
import { latestRatingOverall } from "./sphere-feeling";
import { repeatLabel } from "./repeat";
import { isNow, PART_KEYS, PARTS, tasksForDay } from "./today-board";

export type AgentData = {
  tasks: Row<"tasks">[];
  habits: HabitRow[];
  habitMarks: Row<"habitMarks">[];
  projects: ProjectRow[];
  spheres: Row<"spheres">[];
  sphereRatings?: Row<"sphereRatings">[];
  milestones: Row<"milestones">[];
  notes: Row<"projectNotes">[];
  diary?: Row<"diary">[];
  taskSpheres: { taskId: string; sphereId: string; position: number }[];
  timeEntries: { taskId: string; day: string; minutes: number; deletedAt: Date | null }[];
};

export const SEARCH_LIMIT = 100;
const PROJECT_LIST_LIMIT = 50;

type Task = Row<"tasks"> & { sphereIds: string[]; repeatStart?: string };

function index(data: AgentData) {
  const spheres = new Map(data.spheres.map((s) => [s.id, s]));
  const projects = new Map(data.projects.map((p) => [p.id, p]));

  const sphereIds = new Map<string, string[]>();
  for (const l of data.taskSpheres.slice().sort((a, b) => a.position - b.position)) {
    sphereIds.set(l.taskId, [...(sphereIds.get(l.taskId) ?? []), l.sphereId]);
  }
  const tasks: Task[] = data.tasks.map((t) => ({ ...t, sphereIds: sphereIds.get(t.id) ?? [] }));

  const minutes = new Map<string, number>();
  for (const e of data.timeEntries) {
    if (!e.deletedAt) minutes.set(e.taskId, (minutes.get(e.taskId) ?? 0) + e.minutes);
  }

  const sphereTitles = (ids: readonly string[]) => {
    const titles = ids.flatMap((id) => {
      const s = spheres.get(id);
      return s && !s.deletedAt ? [s.title] : [];
    });
    return titles.length ? titles : undefined;
  };
  const projectTitle = (id: string | null) => {
    const p = id ? projects.get(id) : undefined;
    return p && !p.deletedAt ? p.title : undefined;
  };

  const task = (t: Task) => ({
    id: t.id,
    title: t.title,
    note: t.note || undefined,
    date: t.date ?? undefined,
    part: partName(t.dayPart),
    time: t.time ?? undefined,
    status: t.status,
    now: isNow(t) || undefined,
    project: projectTitle(t.projectId),
    spheres: sphereTitles(t.sphereIds),
    minutesSpent: minutes.get(t.id) || undefined,
    timesMoved: t.carriedCount || undefined,
    // Repeat (#84): e.g. "Каждый день · 21 раз". In get_day, this status reflects that specific day.
    repeat: t.repeat ? repeatLabel(t.repeat, t.repeatStart ?? t.date) : undefined,
    // Present only for archived tasks (#272): deletion timestamp.
    archivedAt: t.deletedAt ? new Date(t.deletedAt).toISOString() : undefined,
  });

  return { spheres, projects, tasks, minutes, task, sphereTitles, projectTitle };
}

function partName(key: string): string {
  const i = (PART_KEYS as readonly string[]).indexOf(key);
  return PARTS[i < 0 ? PARTS.length - 1 : i]!;
}

const partRank = (key: string) => {
  const i = (PART_KEYS as readonly string[]).indexOf(key);
  return i < 0 ? PART_KEYS.length : i;
};

/** Single task view as seen by the agent — used to return the updated state after a mutation.
 * Archived tasks require archived: true (used by archive_task). */
export function taskView(data: AgentData, id: string, { archived = false } = {}) {
  const ix = index(data);
  const found = ix.tasks.find((t) => t.id === id && !!t.deletedAt === archived);
  return found ? ix.task(found) : null;
}

/** Tasks and habits for a single day — matches the Today screen. */
export function dayView(data: AgentData, day: Day, nowDay: Day = today()) {
  const ix = index(data);
  const tasks = (tasksForDay(ix.tasks, ix.projects, day) as Task[]).sort(
    (a, b) => partRank(a.dayPart) - partRank(b.dayPart) || (a.order ?? 1000) - (b.order ?? 1000),
  );
  const marks: HabitMarkRecord[] = data.habitMarks;
  const habits = (liveHabits(data.habits) as HabitRow[])
    .filter((h) => habitOnDay(h, day, marks))
    .map((h) => habitPlanOn(h, day))
    .map((h) => ({
      id: h.id,
      title: h.title,
      part: partName(h.dayPart),
      // The goal is reached; a limit counts as kept when its day is over
      done: habitDone(h, day, marks, nowDay),
      ...(h.kind === "yesno"
        ? {}
        : {
            value: habitValue(marks, h.id, day),
            goal: h.goal,
            // The goal is the most for the day, not the least
            atMost: h.dir === "quit" || undefined,
            unit: h.kind === "time" ? "min" : h.unit || undefined,
          }),
      project: ix.projectTitle(h.projectId),
      spheres: ix.sphereTitles(h.sphereIds),
    }));
  const dayEntry = (data.diary ?? []).find((d) => !d.deletedAt && d.day === day);
  return {
    day,
    isToday: day === nowDay,
    hasPhoto: dayEntry?.photoId ? true : undefined,
    mood: dayEntry?.moodLabel ?? undefined,
    energy: dayEntry?.energy ?? undefined,
    tasks: tasks.map(ix.task),
    habits,
  };
}

/** "Входящие" (Inbox) and "Когда-нибудь" (Someday) — matches the app sheet. */
export function inboxView(data: AgentData) {
  const ix = index(data);
  return {
    inbox: ix.tasks.filter((t) => isInboxTask(t, ix.spheres)).map(ix.task),
    someday: ix.tasks.filter((t) => isSomedayTask(t, ix.projects)).map(ix.task),
  };
}

export type TaskSearch = {
  query?: string;
  from?: Day;
  to?: Day;
  status?: "open" | "done" | "cancelled";
  /** true — search only inside the archive (#272). */
  archived?: boolean;
};

const stamp = (d: Date | string | null) => (d ? new Date(d).getTime() : 0);

/** Task search by text query, date range, and status. Without status, excludes cancelled.
 * Archive is queried separately via archived: true, ordered most recently deleted first. */
export function searchTasks(data: AgentData, search: TaskSearch) {
  const ix = index(data);
  const q = search.query?.trim().toLowerCase();
  const archived = search.archived === true;
  const found = ix.tasks
    .filter(
      (t) =>
        !!t.deletedAt === archived &&
        (search.status ? t.status === search.status : t.status !== "cancelled") &&
        (!search.from || (!!t.date && t.date >= search.from)) &&
        (!search.to || (!!t.date && t.date <= search.to)) &&
        (!q || `${t.title}\n${t.note}`.toLowerCase().includes(q)),
    )
    .sort((a, b) =>
      archived
        ? stamp(b.deletedAt) - stamp(a.deletedAt)
        : String(b.date ?? "").localeCompare(String(a.date ?? "")),
    );
  return { total: found.length, tasks: found.slice(0, SEARCH_LIMIT).map(ix.task) };
}

function projectSummary(ix: ReturnType<typeof index>, p: ProjectRow) {
  const stats = projectStats(p.id, ix.tasks, ix.minutes);
  return {
    id: p.id,
    title: p.title,
    status: statusOf(p),
    year: projectYear(p),
    years: p.years && p.years.length > 1 ? p.years : undefined,
    starred: p.starred || undefined,
    deadline: p.deadline ?? undefined,
    spheres: ix.sphereTitles(p.sphereIds),
    openTasks: ix.tasks.filter((t) => !t.deletedAt && t.projectId === p.id && t.status === "open")
      .length,
    doneTasks: stats.done,
    minutesSpent: stats.min,
  };
}

export function projectsView(data: AgentData) {
  const ix = index(data);
  return { projects: liveProjects(data.projects).map((p) => projectSummary(ix, p)) };
}

/** Full single project: vision, tasks, milestones, notes. null if missing. */
export function projectView(data: AgentData, id: string) {
  const ix = index(data);
  const p = liveProjects(data.projects).find((x) => x.id === id);
  if (!p) return null;
  const buckets = projectTaskBuckets(
    p,
    ix.tasks.filter((t) => t.projectId === p.id),
  );
  return {
    ...projectSummary(ix, p),
    vision: p.vision || undefined,
    links: p.links.length ? p.links : undefined,
    nextStep: buckets.next ? ix.task(buckets.next) : undefined,
    planned: buckets.dated.map(ix.task),
    someday: buckets.someday.map(ix.task),
    recentlyDone: buckets.done.slice(0, PROJECT_LIST_LIMIT).map(ix.task),
    milestones: data.milestones
      .filter((m) => !m.deletedAt && m.projectId === p.id)
      .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
      .map((m) => ({
        title: m.title,
        achieved: m.achieved ?? undefined,
        current: (m.id === p.currentStageId && !m.achieved) || undefined,
      })),
    // The pinned note is always included, even when it is older than the latest ones.
    notes: data.notes
      .filter((n) => !n.deletedAt && n.projectId === p.id)
      .sort((a, b) => b.date.localeCompare(a.date))
      .filter((n, i) => i < PROJECT_LIST_LIMIT || n.id === p.pinnedNoteId)
      .map((n) => ({
        date: n.date,
        text: n.text,
        hasPhoto: !!n.photoId || undefined,
        pinned: n.id === p.pinnedNoteId || undefined,
      })),
    habits: liveHabits(data.habits)
      .filter((h) => h.projectId === p.id && !h.archived)
      .map((h) => h.title),
  };
}

export function spheresView(data: AgentData) {
  return {
    spheres: data.spheres
      .filter((s) => !s.deletedAt && !s.archived)
      .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
      .map((s) => {
        const latest = latestRatingOverall(data.sphereRatings, s.id);
        return {
          id: s.id,
          title: s.title,
          includes: s.includes || undefined,
          vision: s.vision || undefined,
          feeling: latest ? { value: latest.value, day: latest.day } : undefined,
        };
      }),
  };
}
