// Projects pull-down (#465): toward goals vs routine, nearest deadline, awaiting attention,
// and the selected-year summary. Pure functions — the screen passes live records in.
import type { ProjectStatus } from "~/data/collections";
import { addDays, type Day, dayOf, diffDays, timeOf } from "./dates";
import { projectInYear, statusOf } from "./projects";

/** Active project with no logged activity for more than this many days is awaiting attention. */
export const ATTENTION_QUIET_DAYS = 14;

export type DashWindow = 7 | 30;

export type DashStatus = ProjectStatus;

export type DashProject = {
  id: string;
  title: string;
  year?: number | null;
  years?: readonly number[] | null;
  deadline?: Day | null;
  status?: ProjectStatus | null;
  nextTaskId?: string | null;
  createdAt?: Date | string | null;
  deletedAt?: Date | string | null;
};

export type DashTask = {
  id: string;
  projectId?: string | null;
  status: string;
  doneAt?: Date | string | null;
  deletedAt?: Date | string | null;
};

export type DashMilestone = {
  id: string;
  projectId: string;
  title?: string;
  order?: number | null;
  achieved?: Day | null;
  createdAt?: Date | string | null;
  deletedAt?: Date | string | null;
};

export type DashEntry = {
  taskId: string;
  day: Day;
  minutes: number;
  deletedAt?: Date | string | null;
};

export type DashNote = {
  projectId: string;
  date: Day;
  deletedAt?: Date | string | null;
};

export type DashInput = {
  projects: readonly DashProject[];
  tasks: readonly DashTask[];
  milestones: readonly DashMilestone[];
  entries: readonly DashEntry[];
  notes: readonly DashNote[];
  /** All-time minutes by task, for hours invested in the selected year. */
  minutesByTask: ReadonlyMap<string, number>;
  today: Day;
  currentYear: number;
  selectedYear: number;
  window: DashWindow;
};

export type NearestDeadline = {
  projectId: string;
  title: string;
  deadline: Day;
  /** Days from today until the deadline. 0 means due today. */
  daysUntil: number;
  achieved: number;
  total: number;
};

export type LatestMilestone = {
  projectId: string;
  projectTitle: string;
  milestoneTitle: string;
  achieved: Day;
};

export type AwaitingProject = {
  id: string;
  title: string;
  missingNext: boolean;
  /** Days since the latest activity. Null when the project has no dated activity at all. */
  quietFor: number | null;
};

export type YearSummary = {
  year: number;
  minutes: number;
  counts: Record<DashStatus, number>;
};

export type ProjectsDash = {
  goalsMinutes: number;
  routineMinutes: number;
  nearest: NearestDeadline | null;
  latestMilestone: LatestMilestone | null;
  awaiting: AwaitingProject[];
  year: YearSummary;
};

const STATUSES: readonly DashStatus[] = ["active", "frozen", "done", "closed", "cancelled"];

function dayOrNull(moment: Date | string | null | undefined): Day | null {
  if (!moment) return null;
  try {
    const day = dayOf(moment);
    return day;
  } catch {
    return null;
  }
}

function liveProjects(projects: readonly DashProject[]): DashProject[] {
  return projects.filter((p) => !p.deletedAt);
}

function isActive(p: DashProject): boolean {
  return statusOf(p) === "active";
}

function tasksOf(projectId: string, tasks: readonly DashTask[]): DashTask[] {
  return tasks.filter((t) => !t.deletedAt && t.projectId === projectId);
}

export function hasOpenNext(project: DashProject, tasks: readonly DashTask[]): boolean {
  if (!project.nextTaskId) return false;
  return tasks.some(
    (t) =>
      t.id === project.nextTaskId &&
      t.projectId === project.id &&
      !t.deletedAt &&
      t.status === "open",
  );
}

function milestonesOf(projectId: string, rows: readonly DashMilestone[]): DashMilestone[] {
  return rows
    .filter((m) => !m.deletedAt && m.projectId === projectId)
    .slice()
    .sort(
      (a, b) =>
        (a.order ?? 0) - (b.order ?? 0) ||
        timeOf(a.createdAt) - timeOf(b.createdAt) ||
        a.id.localeCompare(b.id),
    );
}

/** Latest day of real activity, not after today. Creation counts, so a new project is not quiet. */
export function lastActivity(
  project: DashProject,
  tasks: readonly DashTask[],
  entries: readonly DashEntry[],
  notes: readonly DashNote[],
  milestones: readonly DashMilestone[],
  today: Day,
): Day | null {
  const own = tasksOf(project.id, tasks);
  const ids = new Set(own.map((t) => t.id));
  const days: (Day | null)[] = [dayOrNull(project.createdAt)];
  for (const t of own) {
    if (t.status === "done") days.push(dayOrNull(t.doneAt));
  }
  for (const e of entries) {
    if (!e.deletedAt && e.minutes > 0 && ids.has(e.taskId)) days.push(e.day);
  }
  for (const n of notes) {
    if (!n.deletedAt && n.projectId === project.id) days.push(n.date);
  }
  for (const m of milestonesOf(project.id, milestones)) days.push(m.achieved ?? null);
  let best: Day | null = null;
  for (const d of days) {
    if (!d || d > today) continue;
    if (!best || d > best) best = d;
  }
  return best;
}

function quietFor(project: DashProject, input: DashInput): number | null {
  const last = lastActivity(
    project,
    input.tasks,
    input.entries,
    input.notes,
    input.milestones,
    input.today,
  );
  return last ? diffDays(last, input.today) : null;
}

export function isQuiet(days: number | null): boolean {
  return days == null || days > ATTENTION_QUIET_DAYS;
}

function emptyCounts(): Record<DashStatus, number> {
  return { active: 0, frozen: 0, done: 0, closed: 0, cancelled: 0 };
}

/** Minutes on project tasks versus tasks with no project, inside the window ending today. */
export function goalsVsRoutine(
  tasks: readonly DashTask[],
  entries: readonly DashEntry[],
  today: Day,
  window: DashWindow,
): { goalsMinutes: number; routineMinutes: number } {
  const start = addDays(today, -(window - 1));
  const byId = new Map(tasks.filter((t) => !t.deletedAt).map((t) => [t.id, t]));
  let goalsMinutes = 0;
  let routineMinutes = 0;
  for (const e of entries) {
    if (e.deletedAt || e.minutes <= 0 || e.day < start || e.day > today) continue;
    const task = byId.get(e.taskId);
    if (!task) continue;
    if (task.projectId) goalsMinutes += e.minutes;
    else routineMinutes += e.minutes;
  }
  return { goalsMinutes, routineMinutes };
}

export function projectsDash(input: DashInput): ProjectsDash {
  const { goalsMinutes, routineMinutes } = goalsVsRoutine(
    input.tasks,
    input.entries,
    input.today,
    input.window,
  );
  const active = liveProjects(input.projects).filter(isActive);

  let nearest: NearestDeadline | null = null;
  for (const p of active) {
    if (!p.deadline || p.deadline < input.today) continue;
    const daysUntil = diffDays(input.today, p.deadline);
    const tiedLater =
      nearest != null &&
      daysUntil === nearest.daysUntil &&
      p.title.localeCompare(nearest.title) >= 0;
    if (nearest && (daysUntil > nearest.daysUntil || tiedLater)) continue;
    const stages = milestonesOf(p.id, input.milestones);
    nearest = {
      projectId: p.id,
      title: p.title,
      deadline: p.deadline,
      daysUntil,
      achieved: stages.filter((m) => m.achieved && m.achieved <= input.today).length,
      total: stages.length,
    };
  }

  const live = liveProjects(input.projects);
  const projectById = new Map(live.map((p) => [p.id, p]));
  let latestMilestone: LatestMilestone | null = null;
  for (const m of input.milestones) {
    if (m.deletedAt || !m.achieved || m.achieved > input.today) continue;
    const proj = projectById.get(m.projectId);
    if (!proj) continue;
    const tiedEarlier =
      latestMilestone != null &&
      m.achieved === latestMilestone.achieved &&
      proj.title.localeCompare(latestMilestone.projectTitle) >= 0;
    if (latestMilestone && (m.achieved < latestMilestone.achieved || tiedEarlier)) continue;
    latestMilestone = {
      projectId: proj.id,
      projectTitle: proj.title || "Untitled",
      milestoneTitle: m.title?.trim() || "Milestone",
      achieved: m.achieved,
    };
  }

  const awaiting = active
    .map((p) => {
      const missingNext = !hasOpenNext(p, input.tasks);
      const since = quietFor(p, input);
      return { id: p.id, title: p.title, missingNext, quietFor: since, quiet: isQuiet(since) };
    })
    .filter((p) => p.missingNext || p.quiet)
    .sort((a, b) => a.title.localeCompare(b.title))
    .map(({ quiet: _quiet, ...rest }) => rest);

  const inYear = live.filter((p) => projectInYear(p, input.selectedYear, input.currentYear));
  const yearIds = new Set(inYear.map((p) => p.id));
  const counts = emptyCounts();
  for (const p of inYear) {
    const status = statusOf(p);
    if (STATUSES.includes(status)) counts[status] += 1;
  }
  let minutes = 0;
  for (const t of input.tasks) {
    if (t.deletedAt || !t.projectId || !yearIds.has(t.projectId)) continue;
    minutes += input.minutesByTask.get(t.id) ?? 0;
  }
  const year: YearSummary = { year: input.selectedYear, minutes, counts };

  return { goalsMinutes, routineMinutes, nearest, latestMilestone, awaiting, year };
}

/** Share of tracked time that went toward goals, in whole percent; null when nothing was tracked (#540). */
export function goalsShare(goals: number, routine: number): number | null {
  const total = goals + routine;
  if (total <= 0) return null;
  return Math.round((goals / total) * 100);
}

/** Why projects wait: "1 no next step · 1 quiet >14 d". A project may count in both. */
export function awaitingReasons(rows: readonly AwaitingProject[]): string {
  const missing = rows.filter((p) => p.missingNext).length;
  const quiet = rows.filter((p) => isQuiet(p.quietFor)).length;
  return [
    missing ? `${missing} no next step` : "",
    quiet ? `${quiet} quiet >${ATTENTION_QUIET_DAYS} d` : "",
  ]
    .filter(Boolean)
    .join(" · ");
}

/** "4 active · 1 frozen · 2 done": statuses present in the year, in list order. */
export function yearCounts(counts: Record<DashStatus, number>): string {
  return STATUSES.filter((status) => counts[status] > 0)
    .map((status) => `${counts[status]} ${status}`)
    .join(" · ");
}

/** Year strip heading adapted for past and future years (study 174 A). */
export function yearLabel(selectedYear: number, currentYear: number): string {
  if (selectedYear < currentYear) return `${selectedYear} in review`;
  if (selectedYear > currentYear) return `${selectedYear} plan`;
  return String(selectedYear);
}

/** One bead per project of the year, in the same order as the counts. */
export function yearBeads(counts: Record<DashStatus, number>): DashStatus[] {
  return STATUSES.flatMap((status) => Array.from({ length: counts[status] }, () => status));
}
