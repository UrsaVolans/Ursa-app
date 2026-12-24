// Projects pull-down (#465): toward goals vs routine, nearest deadline, awaiting attention,
// and the selected-year summary. Pure functions — the screen passes live records in.
import type { ProjectStatus } from "~/data/collections";
import { addDays, type Day, dayOf, diffDays, timeOf } from "./dates";
import { fmtHours, plural } from "./format";
import { projectAssignedYears, projectInYear, statusOf } from "./projects";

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
  /** Projects in progress that came to this board from an earlier year. */
  continued: number;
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

/** Days with real activity: a finished task, logged time, a note or a reached stage. May repeat. */
export function activityDays(
  project: DashProject,
  tasks: readonly DashTask[],
  entries: readonly DashEntry[],
  notes: readonly DashNote[],
  milestones: readonly DashMilestone[],
): Day[] {
  const own = tasksOf(project.id, tasks);
  const ids = new Set(own.map((t) => t.id));
  return [
    ...own.map((t) => (t.status === "done" ? dayOrNull(t.doneAt) : null)),
    ...entries.map((e) => (!e.deletedAt && e.minutes > 0 && ids.has(e.taskId) ? e.day : null)),
    ...notes.map((n) => (!n.deletedAt && n.projectId === project.id ? n.date : null)),
    ...milestonesOf(project.id, milestones).map((m) => m.achieved ?? null),
  ].filter((d) => d != null);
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
  let best: Day | null = null;
  const born = dayOrNull(project.createdAt);
  for (const d of [born, ...activityDays(project, tasks, entries, notes, milestones)]) {
    if (d && d <= today && (!best || d > best)) best = d;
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

  // A project planned for a year ahead waits for its year, not for attention
  const started = (p: DashProject) =>
    projectAssignedYears(p, input.currentYear)[0]! <= input.currentYear;
  const awaiting = active
    .filter(started)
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
  const continued = inYear.filter(
    (p) =>
      isActive(p) && projectAssignedYears(p, input.currentYear).some((y) => y < input.selectedYear),
  ).length;
  const year: YearSummary = { year: input.selectedYear, minutes, counts, continued };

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

/** Hours of a whole year: from ten hours on minutes say nothing, "142 h". */
const yearHours = (minutes: number) =>
  minutes >= 600 ? `${Math.round(minutes / 60)} h` : fmtHours(minutes);

export type YearBead = "active" | "frozen" | "done";

/**
 * The year in one line with a bead per project: "142 h · 4 active · 1 frozen · 2 done". A past year starts
 * with what was completed, a year ahead tells what is planned. Archived projects are left out.
 */
export function yearLine(y: YearSummary, currentYear: number): { text: string; beads: YearBead[] } {
  const { active, frozen, done } = y.counts;
  if (y.year > currentYear) {
    const planned = active + frozen - y.continued;
    return {
      text: `${planned} planned · ${y.continued ? `${y.continued} continued` : "0 active yet"}`,
      beads: [
        ...Array<YearBead>(y.continued).fill("active"),
        ...Array<YearBead>(planned).fill("frozen"),
      ],
    };
  }
  const past = y.year < currentYear;
  const parts: [YearBead, number, string][] = past
    ? [
        ["done", done, "completed"],
        ["frozen", frozen, "frozen"],
        ["active", active, "active"],
      ]
    : [
        ["active", active, "active"],
        ["frozen", frozen, "frozen"],
        ["done", done, "done"],
      ];
  const shown = parts.filter(([, n]) => n);
  if (!shown.length) return { text: "no projects yet", beads: [] };
  return {
    text: [yearHours(y.minutes), ...shown.map(([, n, word]) => `${n} ${word}`)].join(" · "),
    beads: shown.flatMap(([bead, n]) => Array<YearBead>(n).fill(bead)),
  };
}

/** Words of the summary on a past year or a year ahead; null on this year. */
export function yearReview(
  y: YearSummary,
  currentYear: number,
): { title: string; lead: string; sub: string } | null {
  if (y.year === currentYear) return null;
  if (y.year < currentYear) {
    const n = y.counts.done;
    const count = n ? `${n} ${plural(n, ["project", "projects", "projects"])}` : "No projects";
    return {
      title: `Year summary · ${y.year}`,
      lead: `${count} completed · ${yearHours(y.minutes)} total`,
      sub: n ? "Completed shelf is expanded below for review." : "",
    };
  }
  const all = y.counts.active + y.counts.frozen;
  const ideas = all - y.continued;
  const count = ideas ? `${ideas} ${plural(ideas, ["idea", "ideas", "ideas"])}` : "Nothing";
  return {
    title: `Planned horizon · ${y.year}`,
    lead: `${count} sketched for ${y.year} · ${y.continued ? `${y.continued} continued` : "nothing active yet"}`,
    sub: all ? "Open any planned project below to set its first step." : "",
  };
}
