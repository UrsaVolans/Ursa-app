// Классические сферы и палитра — один в один с app/js/spheres.js (COLORS, SEED, ICONS).
// Цвет в данных — #RRGGBB (как в прототипе и seed); палитра выбора совпадает с --sphere-1…10.

import type { SphereIconName } from "~/components/icons/paths";
import { SPHERE_ICONS } from "~/components/icons/paths";

export const SPHERE_COLORS = [
  "#F08A3C",
  "#4CC38A",
  "#3CC4E8",
  "#8B6CF0",
  "#F06CA8",
  "#F2B730",
  "#4C8DF0",
  "#F0605A",
  "#2FB8A6",
  "#9BCB3C",
] as const;

export type SphereColor = (typeof SPHERE_COLORS)[number];

export const CLASSIC_SPHERES = [
  { title: "Семья и друзья", icon: "people", includes: "близкие, друзья, общение" },
  { title: "Партнёр", icon: "heart", includes: "отношения, время вдвоём" },
  { title: "Карьера", icon: "case", includes: "работа, поиск работы, учёба для работы" },
  { title: "Финансы", icon: "coin", includes: "деньги, бюджет, накопления" },
  { title: "Здоровье", icon: "leaf", includes: "тело, сон, питание, движение" },
  { title: "Дом", icon: "home", includes: "быт, уют, порядок" },
  { title: "Досуг и творчество", icon: "smile", includes: "хобби, творчество, игры" },
  { title: "Личностный рост", icon: "sprout", includes: "развитие, обучение, осознанность" },
] as const satisfies ReadonlyArray<{
  title: string;
  icon: SphereIconName;
  includes: string;
}>;

/** Значки, которые можно выбрать в шторке сферы (Object.keys(ICONS) в прототипе). */
export const SPHERE_ICON_KEYS = Object.keys(SPHERE_ICONS) as SphereIconName[];

export type LiveSphere = {
  id: string;
  color: string;
  order?: number | null;
  deletedAt?: Date | null;
  archived?: boolean | null;
};

/** Живые сферы: не удалены и не в архиве, по порядку. */
export function liveSpheres<T extends LiveSphere>(list: T[] | undefined): T[] {
  return (list ?? [])
    .filter((s) => !s.deletedAt && !s.archived)
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
}

/** Соседние сферы для ‹ › на экране сферы (#5): по порядку живых, по краям — нет (без круга). */
export function sphereNeighbors<T extends LiveSphere>(
  list: T[] | undefined,
  id: string,
): { prev: T | null; next: T | null } {
  const live = liveSpheres(list);
  const i = live.findIndex((s) => s.id === id);
  if (i < 0) return { prev: null, next: null };
  return { prev: live[i - 1] ?? null, next: live[i + 1] ?? null };
}

/** Проекты сферы (#5): проект в нескольких сферах — в каждой из них. */
export function sphereProjects<T extends { sphereIds?: string[] | null }>(
  projects: T[] | undefined,
  sphereId: string,
): T[] {
  return (projects ?? []).filter((p) => (p.sphereIds ?? []).includes(sphereId));
}

/** Следующий свободный цвет из палитры, как nextColor() в прототипе. */
export function nextSphereColor(list: LiveSphere[]): string {
  const used = new Set(liveSpheres(list).map((s) => s.color));
  return (
    SPHERE_COLORS.find((c) => !used.has(c)) ??
    SPHERE_COLORS[liveSpheres(list).length % SPHERE_COLORS.length]!
  );
}
