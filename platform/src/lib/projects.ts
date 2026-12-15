// Projects: statuses, live list, cover tint, deadline ring — prototype
import type { UiIconName } from "~/components/icons/paths";
import type { ProjectRow, ProjectStatus, Row } from "~/data/collections";
import { type Day, addDays, dayOf, diffDays, timeOf, today } from "~/lib/dates";
import { MONTHS, dayLabelShort } from "~/lib/format";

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

export const STATUS_SECTIONS: readonly { key: ProjectStatus; name: string }[] = [
  { key: "frozen", name: "Frozen" },
  { key: "done", name: "Completed" },
  { key: "closed", name: "Closed" },
  { key: "cancelled", name: "Cancelled" },
];

export type ProjView = "big" | "grid";
export const VIEW_KEY = "lifeapp.projView";

export function readProjView(): ProjView {
  if (typeof localStorage === "undefined") return "big";
  return localStorage.getItem(VIEW_KEY) === "grid" ? "grid" : "big";
}

export function writeProjView(v: ProjView) {
  if (typeof localStorage === "undefined") return;
  localStorage.setItem(VIEW_KEY, v);
}

/** Live projects: non-deleted, ordered. */
export function liveProjects(list: ProjectRow[] | undefined): ProjectRow[] {
  return (list ?? []).filter((p) => !p.deletedAt).sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
}

export function projectYear(p: { year?: number | null }, cy = currentYear()): number {
  return p.year || cy;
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

/** Year progress bar under months: past years = 1, future = 0, current = day fraction. */
export function yearProgressFrac(projYear: number, now: Date | number = Date.now()): number {
  const cy = currentYear(now);
  if (projYear < cy) return 1;
  if (projYear > cy) return 0;
  const day = today(now);
  const y0 = Date.UTC(cy, 0, 1, 12);
  const y1 = Date.UTC(cy + 1, 0, 1, 12);
  const dayIdx = Math.round(
    (Date.UTC(cy, Number(day.slice(5, 7)) - 1, Number(day.slice(8, 10)), 12) - y0) / 864e5,
  );
  const yLen = Math.round((y1 - y0) / 864e5);
  return (dayIdx + 1) / yLen;
}

export function monthClass(
  monthIndex: number,
  projYear: number,
  now: Date | number = Date.now(),
): "cur" | "fut" | "" {
  const cy = currentYear(now);
  const curM = projYear === cy ? Number(today(now).slice(5, 7)) - 1 : -1;
  if (monthIndex === curM) return "cur";
  if (projYear > cy || (projYear === cy && monthIndex > curM)) return "fut";
  return "";
}

export function monthShort(i: number): string {
  return MONTHS[i]!.slice(0, 3).toLowerCase();
}

/** Deadline ring: remaining days and fill ratio from creation to deadline. */
export function deadlineRing(
  p: { deadline: Day | null; createdAt: Date | string | null; status?: ProjectStatus | null },
  nowDay: Day = today(),
): { n: number; frac: number; label: string; late: boolean } | null {
  if (!p.deadline || isEndedStatus(p.status)) return null;
  const n = diffDays(nowDay, p.deadline);
  const start =
    (typeof p.createdAt === "string" ? p.createdAt : (p.createdAt?.toISOString() ?? "")).slice(
      0,
      10,
    ) || nowDay;
  const total = Math.max(1, diffDays(start, p.deadline));
  const frac = Math.min(1, Math.max(0, 1 - n / total));
  return {
    n,
    frac,
    late: n < 0,
    label: deadlineRingAriaLabel(p.deadline, nowDay),
  };
}

export function deadlineDaysWord(n: number): string {
  return Math.abs(n) === 1 ? "day" : "days";
}

function deadlineRingAriaLabel(deadline: Day, nowDay: Day): string {
  const n = diffDays(nowDay, deadline);
  if (n === 0) return "Due today";
  if (n > 0) return `${n} ${n === 1 ? "day" : "days"} left`;
  const overdue = -n;
  return `${overdue} ${overdue === 1 ? "day" : "days"} overdue`;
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

export type ProjectCardTaskProgress = { done: number; total: number; remaining: number };

/** Card task progress: cancelled and deleted tasks are excluded. */
export function projectCardTaskProgress(
  projectId: string,
  tasks: readonly {
    projectId: string | null;
    status: string;
    deletedAt?: Date | string | null;
  }[],
): ProjectCardTaskProgress {
  const live = tasks.filter(
    (task) =>
      task.projectId === projectId &&
      !task.deletedAt &&
      (task.status === "open" || task.status === "done"),
  );
  const done = live.filter((task) => task.status === "done").length;
  return { done, total: live.length, remaining: live.length - done };
}

/** Short date on project card: "1 дек" (no period after abbreviated month). */
export function projectCardDateLabel(day: Day): string {
  return dayLabelShort(day).replace(/\.$/, "");
}

/** Project creation day in the app timezone. */
export function projectStartLabel(createdAt: Date | string | null): string {
  return createdAt ? projectCardDateLabel(dayOf(createdAt)) : "—";
}

/**
 * Deadline caption on the project screen:
 * "N days left" / "Due today" / "N days overdue".
 * Hidden for done, closed, and cancelled projects.
 */
export function projectDeadlineText(
  p: { deadline: Day | null; status?: ProjectStatus | null },
  nowDay: Day = today(),
): { text: string; late: boolean } | null {
  if (!p.deadline || isEndedStatus(p.status)) return null;
  const n = diffDays(nowDay, p.deadline);
  if (n === 0) return { text: "Due today", late: false };
  if (n > 0) return { text: `${n} ${n === 1 ? "day" : "days"} left`, late: false };
  const overdue = -n;
  return { text: `${overdue} ${overdue === 1 ? "day" : "days"} overdue`, late: true };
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
