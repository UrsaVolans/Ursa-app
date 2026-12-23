// Projects: statuses, live list, cover tint, deadline ring — prototype
import type { UiIconName } from "~/components/icons/paths";
import type { ProjectRow, ProjectStatus, Row } from "~/data/collections";
import { type Day, addDays, diffDays, timeOf, today } from "~/lib/dates";
import { MONTHS, dayLabelShort } from "~/lib/format";
import {
  ATTENTION_QUIET_DAYS,
  type DashEntry,
  type DashMilestone,
  type DashNote,
  type DashProject,
  type DashTask,
  hasOpenNext,
  isQuiet,
  lastActivity,
} from "~/lib/projects-dash";

export const PROJECT_STATUSES = {
  active: { t: "In progress", icon: "statusActive" as UiIconName },
  frozen: { t: "Frozen", icon: "statusFrozen" as UiIconName },
  done: { t: "Completed", icon: "statusDone" as UiIconName },
  closed: { t: "Closed", icon: "statusClosed" as UiIconName },
  cancelled: { t: "Cancelled", icon: "statusCancelled" as UiIconName },
} as const satisfies Record<ProjectStatus, { t: string; icon: UiIconName }>;

/** Project is closed one way or another (done, closed #76, or cancelled): sets closedAt
 * and hides deadline. Frozen is excluded because the user returns to frozen projects. */
export function isEndedStatus(status: ProjectStatus | null | undefined): boolean {
  return status === "done" || status === "closed" || status === "cancelled";
}

export type ProjectShelfKey = "frozen" | "done" | "archive";

/** Collapsed shelves beneath active projects (study 164 B): Frozen, warm Completed, and Archive (Closed + Cancelled). */
export const PROJECT_SHELVES: readonly {
  key: ProjectShelfKey;
  name: string;
  statuses: readonly ProjectStatus[];
}[] = [
  { key: "frozen", name: "Frozen", statuses: ["frozen"] },
  { key: "done", name: "Completed", statuses: ["done"] },
  { key: "archive", name: "Archive", statuses: ["closed", "cancelled"] },
];

/** Live projects: non-deleted, ordered. */
export function liveProjects(list: ProjectRow[] | undefined): ProjectRow[] {
  return (list ?? []).filter((p) => !p.deletedAt).sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
}

export function projectYear(p: { year?: number | null }, cy = currentYear()): number {
  return p.year || cy;
}

/** All years a project belongs to (study 165 A): falls back to [projectYear(p, cy)] when unset. */
export function projectAssignedYears(
  p: { year?: number | null; years?: readonly number[] | null },
  cy = currentYear(),
): number[] {
  const base = projectYear(p, cy);
  const raw = p.years?.length ? p.years : [base];
  return [...new Set(raw)].sort((a, b) => a - b);
}

/** Whether a project appears on `year`'s board. */
export function projectInYear(
  p: { year?: number | null; years?: readonly number[] | null },
  year: number,
  cy = currentYear(),
): boolean {
  return projectAssignedYears(p, cy).includes(year);
}

/** Years in which a project is starred in Focus (falls back to primary year when starred). */
export function projectFocusYears(
  p: { year?: number | null; starred?: boolean | null; focusYears?: readonly number[] | null },
  cy = currentYear(),
): number[] {
  if (p.focusYears != null) return [...new Set(p.focusYears)].sort((a, b) => a - b);
  return p.starred ? [projectYear(p, cy)] : [];
}

/** Whether a project is starred in Focus on `year`'s board. */
export function projectInFocus(
  p: { year?: number | null; starred?: boolean | null; focusYears?: readonly number[] | null },
  year: number,
  cy = currentYear(),
): boolean {
  return projectFocusYears(p, cy).includes(year);
}

/** Patch toggling Focus for `year` without altering other years; keeps `starred` in sync. */
export function toggleProjectFocusPatch(
  p: { year?: number | null; starred?: boolean | null; focusYears?: readonly number[] | null },
  year: number,
  cy = currentYear(),
): { focusYears: number[]; starred: boolean } {
  const prev = projectFocusYears(p, cy);
  const next = prev.includes(year)
    ? prev.filter((y) => y !== year)
    : [...prev, year].sort((a, b) => a - b);
  return { focusYears: next, starred: next.length > 0 };
}

/** Patch continuing an earlier-year project into `year` without auto-starring Focus (study 165 A). */
export function continueProjectIntoYearPatch(
  p: {
    year?: number | null;
    years?: readonly number[] | null;
    starred?: boolean | null;
    focusYears?: readonly number[] | null;
  },
  year: number,
  cy = currentYear(),
): { years: number[]; focusYears: number[] } {
  const years = [...new Set([...projectAssignedYears(p, cy), year])].sort((a, b) => a - b);
  // Materialise existing focusYears so legacy `starred: true` stays on its original year only.
  const focusYears = projectFocusYears(p, cy);
  return { years, focusYears };
}

/** Board whose Focus the project screen toggles: this year's when the project is on it, else its latest. */
export function projectScreenYear(
  p: { year?: number | null; years?: readonly number[] | null },
  cy = currentYear(),
): number {
  return projectInYear(p, cy, cy) ? cy : projectLatestYear(p, cy);
}

/** Year edited in project settings: the latest board the project belongs to. */
export function projectLatestYear(
  p: { year?: number | null; years?: readonly number[] | null },
  cy = currentYear(),
): number {
  return projectAssignedYears(p, cy).at(-1)!;
}

/** Patch moving the latest board of a project to `year`; earlier years and their Focus stay. */
export function moveProjectYearPatch(
  p: {
    year?: number | null;
    years?: readonly number[] | null;
    starred?: boolean | null;
    focusYears?: readonly number[] | null;
  },
  year: number,
  cy = currentYear(),
): { year: number; years: number[]; focusYears: number[]; starred: boolean } | null {
  const from = projectLatestYear(p, cy);
  if (from === year) return null;
  const move = (list: readonly number[]) =>
    [...new Set(list.map((y) => (y === from ? year : y)))].sort((a, b) => a - b);
  const years = move(projectAssignedYears(p, cy));
  const focusYears = move(projectFocusYears(p, cy));
  return { year: years[0]!, years, focusYears, starred: focusYears.length > 0 };
}

/**
 * New `order` values after dragging `ids` (a visible subset of `all`, already in list order): the subset
 * is rearranged within the places it occupied, so projects outside it keep theirs. Only changes return.
 */
export function reorderWithin(
  all: readonly { id: string; order?: number | null }[],
  ids: readonly string[],
): { id: string; order: number }[] {
  const byId = new Map(all.map((p) => [p.id, p]));
  const queue = ids.flatMap((id) => byId.get(id) ?? []);
  const moved = new Set(queue.map((p) => p.id));
  return all
    .map((p) => (moved.has(p.id) ? queue.shift()! : p))
    .map((p, i) => ({ id: p.id, order: i + 1, was: p.order }))
    .filter((p) => p.order !== p.was)
    .map(({ id, order }) => ({ id, order }));
}

export type RolloverGroup<T> = {
  prevFocus: T[];
  prevOther: T[];
  earlier: T[];
};

/**
 * Projects eligible to continue into `targetYear` (study 165 A): active or frozen projects
 * present in an earlier year and not yet in `targetYear`. Previous year's Focus leads.
 */
export function rolloverCandidates<
  T extends {
    id: string;
    year?: number | null;
    years?: readonly number[] | null;
    status?: ProjectStatus | null;
    starred?: boolean | null;
    focusYears?: readonly number[] | null;
    deletedAt?: Date | string | null;
  },
>(projects: readonly T[], targetYear: number, cy = currentYear()): RolloverGroup<T> {
  const prevYear = targetYear - 1;
  const prevFocus: T[] = [];
  const prevOther: T[] = [];
  const earlier: T[] = [];

  for (const p of projects) {
    if (p.deletedAt) continue;
    const st = statusOf(p);
    if (st !== "active" && st !== "frozen") continue;
    const ys = projectAssignedYears(p, cy);
    if (ys.includes(targetYear)) continue;
    if (ys.includes(prevYear)) {
      if (projectInFocus(p, prevYear, cy)) prevFocus.push(p);
      else prevOther.push(p);
    } else if (ys.some((y) => y < prevYear)) {
      earlier.push(p);
    }
  }
  return { prevFocus, prevOther, earlier };
}

export function currentYear(now: Date | number = Date.now()): number {
  return Number(today(now).slice(0, 4));
}

/** Valid cover image: data URL or covers/ path. */
export function okCover(c: unknown): c is string {
  return (
    typeof c === "string" &&
    (/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(c) ||
      /^covers\/[a-z0-9-]+\.jpg$/.test(c))
  );
}

/** Mute saturation by blending toward equal-luminance gray (mute in prototype). */
export function mute(hex: string, k: number): string {
  const n = parseInt(hex.slice(1), 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  const y = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  const f = (c: number) => Math.round(c + (y - c) * k);
  return "#" + [f(r), f(g), f(b)].map((v) => v.toString(16).padStart(2, "0")).join("");
}

/** Lighten color (lighten in prototype). */
export function lighten(hex: string, k: number): string {
  const n = parseInt(hex.slice(1), 16);
  const f = (c: number) => Math.round(c + (255 - c) * k);
  return `rgb(${f((n >> 16) & 255)},${f((n >> 8) & 255)},${f(n & 255)})`;
}

/** Pastel sphere gradient fallback when a project has no cover image. */
export function pastelGradient(color: string): string {
  const m = mute(color, 0.2);
  return `radial-gradient(circle at 78% 22%,${lighten(m, 0.82)},${lighten(m, 0.66)} 55%,${lighten(m, 0.5)} 115%)`;
}

export function mainSphere(
  p: { sphereIds?: string[] | null },
  spheres: Row<"spheres">[],
): Row<"spheres"> | undefined {
  const id = (p.sphereIds ?? []).find((sid) => spheres.some((s) => s.id === sid && !s.deletedAt));
  return id ? spheres.find((s) => s.id === id) : undefined;
}

/** Years offered above the project list: this year with its neighbours, stretched without gaps
    to every year that has projects and to the selected one. */
export function projectYears(years: readonly number[], selected: number, cy: number): number[] {
  const from = Math.min(cy - 1, selected, ...years);
  const to = Math.max(cy + 1, selected, ...years);
  return Array.from({ length: to - from + 1 }, (_, i) => from + i);
}

/** Default deadline is 30 days ahead (matches plusDays(today, 30) in prototype). */
export function defaultDeadline(nowDay: Day = today()): Day {
  return addDays(nowDay, 30);
}

export function formatDeadlineChip(deadline: Day): string {
  const d = Number(deadline.slice(8, 10));
  const m = Number(deadline.slice(5, 7)) - 1;
  const y = Number(deadline.slice(0, 4));
  return `${d} ${MONTHS[m]!.slice(0, 3).toLowerCase()} ${y}`;
}

export function statusOf(p: { status?: ProjectStatus | null }): ProjectStatus {
  return p.status && p.status in PROJECT_STATUSES ? p.status : "active";
}

export type ProjectStats = { min: number; done: number };

export type ProjectStages = { achieved: number; total: number };

/** Count milestones for a project, counting only stages achieved up to today. */
export function projectStageCount(
  projectId: string,
  milestones: readonly DashMilestone[],
  nowDay: Day = today(),
): ProjectStages {
  let achieved = 0;
  let total = 0;
  for (const m of milestones) {
    if (m.deletedAt || m.projectId !== projectId) continue;
    total++;
    if (m.achieved && m.achieved <= nowDay) achieved++;
  }
  return { achieved, total };
}

function formatDueDate(deadline: Day): string {
  return dayLabelShort(deadline).replace(/\.$/, "");
}

export type FocusContext = {
  lead: string;
  highlight: { text: string; past: boolean } | null;
};

/** One line of context for a starred In focus card: stages and/or deadline, falling back to sphere. */
export function projectFocusContext(opts: {
  sphereTitle?: string | null;
  stages: ProjectStages;
  deadline?: Day | null;
  status?: ProjectStatus | null;
  nowDay?: Day;
}): FocusContext {
  const nowDay = opts.nowDay ?? today();
  const hasDeadline = !!opts.deadline && !isEndedStatus(opts.status);
  let highlight: { text: string; past: boolean } | null = null;
  if (hasDeadline && opts.deadline) {
    const n = diffDays(nowDay, opts.deadline);
    const date = formatDueDate(opts.deadline);
    if (n < 0) highlight = { text: `Was due ${date}`, past: true };
    else highlight = { text: n === 0 ? "Due today" : `Due ${date}`, past: false };
  }

  if (opts.stages.total > 0) {
    const stageStr = highlight
      ? `${opts.stages.achieved} of ${opts.stages.total}`
      : `${opts.stages.achieved} of ${opts.stages.total} ${opts.stages.total === 1 ? "stage" : "stages"}`;
    const lead = !highlight && opts.sphereTitle ? `${opts.sphereTitle} · ${stageStr}` : stageStr;
    return { lead, highlight };
  }

  return { lead: opts.sphereTitle ?? "", highlight };
}

/** Quiet second line under a project row title: sphere and stages. */
export function projectRowSub(
  sphereTitle: string | null | undefined,
  stages: ProjectStages,
): string {
  const parts: string[] = [];
  if (sphereTitle) parts.push(sphereTitle);
  if (stages.total > 0) {
    parts.push(`${stages.achieved} of ${stages.total} ${stages.total === 1 ? "stage" : "stages"}`);
  }
  return parts.join(" · ");
}

export type ProjectRowNotice = { text: string; tone: "warn" | "muted" };

/** The one thing worth noticing on the right of an active project row:
 * past deadline → No next step → Quiet N d → upcoming deadline → N d ago. */
export function projectRowNotice(opts: {
  project: DashProject;
  tasks: readonly DashTask[];
  entries: readonly DashEntry[];
  notes: readonly DashNote[];
  milestones: readonly DashMilestone[];
  nowDay?: Day;
}): ProjectRowNotice | null {
  if (statusOf(opts.project) !== "active") return null;
  const nowDay = opts.nowDay ?? today();

  if (opts.project.deadline) {
    const n = diffDays(nowDay, opts.project.deadline);
    if (n < 0) return { text: `Was due ${formatDueDate(opts.project.deadline)}`, tone: "muted" };
  }

  if (!hasOpenNext(opts.project, opts.tasks)) {
    return { text: "No next step", tone: "warn" };
  }

  const last = lastActivity(
    opts.project,
    opts.tasks,
    opts.entries,
    opts.notes,
    opts.milestones,
    nowDay,
  );
  const quietDays = last ? diffDays(last, nowDay) : null;
  if (isQuiet(quietDays)) {
    return {
      text: quietDays == null ? `Quiet >${ATTENTION_QUIET_DAYS} d` : `Quiet ${quietDays} d`,
      tone: "muted",
    };
  }

  if (opts.project.deadline) {
    const n = diffDays(nowDay, opts.project.deadline);
    return {
      text: n === 0 ? "Due today" : `Due ${formatDueDate(opts.project.deadline)}`,
      tone: n === 0 ? "warn" : "muted",
    };
  }

  if (quietDays != null) {
    return { text: quietDays === 0 ? "Today" : `${quietDays} d ago`, tone: "muted" };
  }

  return null;
}

/**
 * Deadline caption on the project screen:
 * "N days left" / "Due today" / "Was due 3 Dec" (no late state or warning color).
 * Hidden for done, closed, and cancelled projects.
 */
export function projectDeadlineText(
  p: { deadline: Day | null; status?: ProjectStatus | null },
  nowDay: Day = today(),
): { text: string } | null {
  if (!p.deadline || isEndedStatus(p.status)) return null;
  const n = diffDays(nowDay, p.deadline);
  if (n === 0) return { text: "Due today" };
  if (n > 0) return { text: `${n} ${n === 1 ? "day" : "days"} left` };
  return { text: `Was due ${formatDueDate(p.deadline)}` };
}

/** "Затрачено / Сделано" (Spent / Done) counters for a project (projStats in prototype). */
export function projectStats(
  projectId: string,
  tasks: readonly {
    id: string;
    projectId: string | null;
    status: string;
    deletedAt?: Date | string | null;
  }[],
  minutesByTask: ReadonlyMap<string, number>,
): ProjectStats {
  let min = 0;
  let done = 0;
  for (const t of tasks) {
    if (t.deletedAt || t.projectId !== projectId) continue;
    if (t.status === "done") done++;
    min += minutesByTask.get(t.id) ?? 0;
  }
  return { min, done };
}

export type ProjectTaskLike = {
  id: string;
  status: string;
  date: string | null;
  order: number | null;
  createdAt: Date | string;
  doneAt?: Date | string | null;
  deletedAt?: Date | string | null;
};

export type ProjectTaskBuckets<T extends ProjectTaskLike> = {
  next: T | null;
  dated: T[];
  someday: T[];
  done: T[];
};

/** Group project tasks into buckets: next step, dated, someday, done. */
export function projectTaskBuckets<T extends ProjectTaskLike>(
  project: { nextTaskId?: string | null },
  tasks: readonly T[],
): ProjectTaskBuckets<T> {
  const live = tasks.filter((t) => !t.deletedAt && t.status !== "cancelled");
  const open = live.filter((t) => t.status === "open");
  const done = live
    .filter((t) => t.status === "done")
    .slice()
    .sort((a, b) => timeOf(b.doneAt) - timeOf(a.doneAt));
  const next = (project.nextTaskId && open.find((t) => t.id === project.nextTaskId)) || null;
  const rest = open.filter((t) => t !== next);
  const dated = rest
    .filter((t) => t.date)
    .slice()
    .sort(
      (a, b) => String(a.date).localeCompare(String(b.date)) || (a.order || 0) - (b.order || 0),
    );
  const someday = rest
    .filter((t) => !t.date)
    .slice()
    .sort((a, b) => timeOf(a.createdAt) - timeOf(b.createdAt));
  return { next, dated, someday, done };
}

/** Tapping the active status button reverts status to open ("В процессе"). */
export function toggleProjectStatus(
  current: ProjectStatus,
  pressed: "done" | "frozen" | "closed" | "cancelled",
): ProjectStatus {
  return current === pressed ? "active" : pressed;
}

/** closedAt: set when project reaches a closed state (done, closed, cancelled), cleared
 * when reopened or frozen. Switching among closed states preserves the original timestamp. */
export function closedAtForStatus(
  status: ProjectStatus,
  previous?: { status?: ProjectStatus | null; closedAt?: Date | null },
): Date | null {
  if (isEndedStatus(status)) {
    if (previous?.closedAt && isEndedStatus(previous.status)) {
      return previous.closedAt;
    }
    return new Date();
  }
  return null;
}

/** Minutes across completed tasks only (for "Завершено · 15м" caption). */
export function doneMinutes(
  doneIds: readonly string[],
  minutesByTask: ReadonlyMap<string, number>,
): number {
  let sum = 0;
  for (const id of doneIds) sum += minutesByTask.get(id) ?? 0;
  return sum;
}
