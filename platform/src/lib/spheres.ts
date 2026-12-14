// Classic spheres and palette — matches app/js/spheres.js (COLORS, SEED, ICONS).
// Stored color values are #RRGGBB (matching prototype and seed); picker palette matches --sphere-1…10.

import type { SphereIconName } from "~/components/icons/paths";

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

export type LiveSphere = {
  id: string;
  color: string;
  order?: number | null;
  deletedAt?: Date | null;
  archived?: boolean | null;
};

/** Live spheres: non-deleted and non-archived, sorted by order. */
export function liveSpheres<T extends LiveSphere>(list: T[] | undefined): T[] {
  return (list ?? [])
    .filter((s) => !s.deletedAt && !s.archived)
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
}

/** Adjacent spheres for ‹ › navigation on sphere screen (#5): ordered live spheres without wrap-around. */
export function sphereNeighbors<T extends LiveSphere>(
  list: T[] | undefined,
  id: string,
): { prev: T | null; next: T | null } {
  const live = liveSpheres(list);
  const i = live.findIndex((s) => s.id === id);
  if (i < 0) return { prev: null, next: null };
  return { prev: live[i - 1] ?? null, next: live[i + 1] ?? null };
}

/** Projects of a sphere (#5): projects belonging to multiple spheres appear in each. */
export function sphereProjects<T extends { sphereIds?: string[] | null }>(
  projects: T[] | undefined,
  sphereId: string,
): T[] {
  return (projects ?? []).filter((p) => (p.sphereIds ?? []).includes(sphereId));
}

/** Next unused color from palette, matching nextColor() in prototype. */
export function nextSphereColor(list: LiveSphere[]): string {
  const used = new Set(liveSpheres(list).map((s) => s.color));
  return (
    SPHERE_COLORS.find((c) => !used.has(c)) ??
    SPHERE_COLORS[liveSpheres(list).length % SPHERE_COLORS.length]!
  );
}
