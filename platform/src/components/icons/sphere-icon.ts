// The icon of a sphere (#553): the usual old keys are drawn as the sphere pictograms. For spheres
// only — icons of projects and habits never go through here, and stored data is not rewritten.
import type { PickIconName, SpherePictogramName } from "./paths";

export const SPHERE_ICON_ALIASES: Readonly<Record<string, SpherePictogramName>> = {
  leaf: "pulse",
  sprout: "seedling",
  home: "house",
  case: "briefcase",
  people: "family",
  heart: "rings",
  smile: "fourRays",
  moon: "crescent",
  coin: "coins",
  plane: "paperPlane",
};

/** Key to draw for the stored icon of a sphere; other keys stay as they are. */
export function sphereIcon(key: string | null | undefined): PickIconName {
  const alias = key && Object.hasOwn(SPHERE_ICON_ALIASES, key) ? SPHERE_ICON_ALIASES[key] : null;
  return alias ?? ((key || "star") as PickIconName);
}
