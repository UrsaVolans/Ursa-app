// Classic spheres and palette — matches prototype (COLORS, SEED, ICONS).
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

/** Color of a project that belongs to no sphere */
export const FALLBACK_COLOR: SphereColor = SPHERE_COLORS[3];

export const CLASSIC_SPHERES = [
  { title: "Family & friends", icon: "people", includes: "close ties, friends, staying in touch" },
  { title: "Partner", icon: "heart", includes: "relationship, time together" },
  { title: "Career", icon: "case", includes: "work, job search, work-related study" },
  { title: "Finance", icon: "coin", includes: "money, budget, savings" },
  { title: "Health", icon: "leaf", includes: "body, sleep, food, movement" },
  { title: "Home", icon: "home", includes: "household, comfort, order" },
  { title: "Leisure & creativity", icon: "smile", includes: "hobbies, creativity, play" },
  { title: "Personal growth", icon: "sprout", includes: "growth, learning, awareness" },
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

export type SphereContextProject = {
  id: string;
  title: string;
  status?: string | null;
  order?: number | null;
  deletedAt?: Date | null;
  sphereIds?: string[] | null;
};

/** Second line of a sphere row (#546): personal context (`includes`), or up to two active projects, or empty. */
export function sphereContextLine(
  sphere: { id: string; includes?: string | null },
  projects: readonly SphereContextProject[] | undefined,
): string {
  const inc = sphere.includes?.trim();
  if (inc) return inc;
  const active = (projects ?? [])
    .filter(
      (p) =>
        !p.deletedAt &&
        (!p.status || p.status === "active") &&
        (p.sphereIds ?? []).includes(sphere.id) &&
        p.title.trim().length > 0,
    )
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
    .slice(0, 2)
    .map((p) => p.title.trim());
  return active.join(" · ");
}

/** Next unused color from palette, matching nextColor() in prototype. */
export function nextSphereColor(list: LiveSphere[]): string {
  const used = new Set(liveSpheres(list).map((s) => s.color));
  return (
    SPHERE_COLORS.find((c) => !used.has(c)) ??
    SPHERE_COLORS[liveSpheres(list).length % SPHERE_COLORS.length]!
  );
}
