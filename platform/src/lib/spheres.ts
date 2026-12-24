// Classic spheres and palette — matches prototype (COLORS, SEED, ICONS).
// Stored color values are #RRGGBB (matching prototype and seed); picker palette matches --sphere-1…10.

import type { SpherePictogramName } from "~/components/icons/paths";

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

/** The areas of First run, in the order of its chips. */
export const CLASSIC_SPHERES = [
  { title: "Health", icon: "pulse", color: "#2FB8A6" },
  { title: "Home", icon: "house", color: "#F08A3C" },
  { title: "Family & friends", icon: "family", color: "#F2B730" },
  { title: "Partner", icon: "rings", color: "#F06CA8" },
  { title: "Career", icon: "briefcase", color: "#4C8DF0" },
  { title: "Finance", icon: "coins", color: "#8B6CF0" },
  { title: "Creativity & rest", icon: "fourRays", color: "#3CC4E8" },
  { title: "Personal growth", icon: "seedling", color: "#4CC38A" },
] as const satisfies ReadonlyArray<{
  title: string;
  icon: SpherePictogramName;
  color: SphereColor;
}>;

/** Icon of a sphere that was not chosen from the areas. */
export const SPHERE_DEFAULT_ICON: SpherePictogramName = "fourRays";

export type SphereArea = { title: string; icon: SpherePictogramName; color: string; on: boolean };

export const firstRunAreas = (): SphereArea[] =>
  CLASSIC_SPHERES.map((area) => ({ ...area, on: false }));

/** An own area joins the chips as chosen; a name already there is only chosen, not added twice. */
export function addOwnArea(areas: readonly SphereArea[], name: string): SphereArea[] {
  const title = name.trim();
  if (!title) return [...areas];
  const same = (a: SphereArea) => a.title.toLowerCase() === title.toLowerCase();
  if (areas.some(same)) return areas.map((a) => (same(a) ? { ...a, on: true } : a));
  const used = new Set(areas.map((a) => a.color));
  const color =
    SPHERE_COLORS.find((c) => !used.has(c)) ?? SPHERE_COLORS[areas.length % SPHERE_COLORS.length]!;
  return [...areas, { title, icon: SPHERE_DEFAULT_ICON, color, on: true }];
}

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

/**
 * "Move up" (-1) and "Move down" (1): the sphere trades places with its live neighbor. The list is
 * renumbered, so equal or missing `order` values cannot stand in the way; only changed rows return.
 */
export function movedOrder<T extends LiveSphere>(
  list: T[] | undefined,
  id: string,
  delta: -1 | 1,
): { id: string; order: number }[] {
  const live = liveSpheres(list);
  const i = live.findIndex((s) => s.id === id);
  const other = live[i + delta];
  if (i < 0 || !other) return [];
  const next = [...live];
  next[i + delta] = live[i]!;
  next[i] = other;
  return next.flatMap((s, n) => (s.order === n + 1 ? [] : [{ id: s.id, order: n + 1 }]));
}

/** The place after the last live sphere. */
export const lastSphereOrder = (list: LiveSphere[] | undefined): number =>
  Math.max(0, ...liveSpheres(list).map((s) => s.order ?? 0)) + 1;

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
