// Проекты: статусы, живой список, цвет обложки, кольцо дедлайна — app/js/projects.js.
import type { UiIconName } from "~/components/icons/paths";
import type { ProjectRow, ProjectStatus, Row } from "~/data/collections";
import { type Day, addDays, diffDays, today } from "~/lib/dates";
import { MONTHS, daysLeft, plural } from "~/lib/format";

export const PROJECT_STATUSES = {
  active: { t: "В процессе", icon: "statusActive" as UiIconName },
  frozen: { t: "Заморожен", icon: "statusFrozen" as UiIconName },
  done: { t: "Завершён", icon: "statusDone" as UiIconName },
  cancelled: { t: "Отменён", icon: "statusCancelled" as UiIconName },
} as const satisfies Record<ProjectStatus, { t: string; icon: UiIconName }>;

export const STATUS_SECTIONS: readonly { key: ProjectStatus; name: string }[] = [
  { key: "frozen", name: "Заморожены" },
  { key: "done", name: "Завершены" },
  { key: "cancelled", name: "Отменены" },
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

/** Живые проекты: не удалены, по порядку. */
export function liveProjects(list: ProjectRow[] | undefined): ProjectRow[] {
  return (list ?? []).filter((p) => !p.deletedAt).sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
}

export function projectYear(p: { year?: number | null }, cy = currentYear()): number {
  return p.year || cy;
}

export function currentYear(now: Date | number = Date.now()): number {
  return Number(today(now).slice(0, 4));
}

/** Обложка: data URL или covers/…. */
export function okCover(c: unknown): c is string {
  return (
    typeof c === "string" &&
    (/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(c) ||
      /^covers\/[a-z0-9-]+\.jpg$/.test(c))
  );
}

/** Приглушить насыщенность: подмешать серый той же яркости (mute в прототипе). */
export function mute(hex: string, k: number): string {
  const n = parseInt(hex.slice(1), 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  const y = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  const f = (c: number) => Math.round(c + (y - c) * k);
  return "#" + [f(r), f(g), f(b)].map((v) => v.toString(16).padStart(2, "0")).join("");
}

/** Осветлить цвет (lighten в app/js/spheres.js). */
export function lighten(hex: string, k: number): string {
  const n = parseInt(hex.slice(1), 16);
  const f = (c: number) => Math.round(c + (255 - c) * k);
  return `rgb(${f((n >> 16) & 255)},${f((n >> 8) & 255)},${f(n & 255)})`;
}

/** Пастельный градиент сферы, когда обложки нет. */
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

/** Прогресс года под месяцами: прошедшие годы — 1, будущие — 0, текущий — доля дней. */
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

/** Кольцо дедлайна: дни и доля заполнения от создания до дедлайна. */
export function deadlineRing(
  p: { deadline: Day | null; createdAt: Date | string | null; status?: ProjectStatus | null },
  nowDay: Day = today(),
): { n: number; frac: number; label: string; late: boolean } | null {
  if (!p.deadline || p.status === "done" || p.status === "cancelled") return null;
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
    label: daysLeft(p.deadline, nowDay),
  };
}

export function deadlineDaysWord(n: number): string {
  return plural(Math.abs(n), ["день", "дня", "дней"]);
}

/** Дедлайн по умолчанию — через 30 дней (как plusDays(today, 30) в прототипе). */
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

/** Пока дел нет в слое данных — пустые счётчики (-- на карточке). */
export function emptyStats(): ProjectStats {
  return { min: 0, done: 0 };
}
