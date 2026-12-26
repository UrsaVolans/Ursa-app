// Which finger movements belong to the summary panel of Today, Projects and Spheres and where the panel
// goes when it is let go. Position is progress from 0 (list) to 1 (summary). The movement itself is in
// lib/glide.ts, the same as that of the sheets. Pure functions; components/shell/pulldown.tsx moves the panel.
import { FLICK, SLOP } from "./glide";

export type PulldownScreen = "today" | "projects" | "spheres";

/** Where the panel goes after the finger is lifted: a flick decides by its direction, else the nearer end. */
export function releaseGoal(progress: number, speed: number): 0 | 1 {
  if (Math.abs(speed) > FLICK) return speed > 0 ? 1 : 0;
  return progress >= 0.5 ? 1 : 0;
}

/** State at touch start: summary open, list at the top, finger on the handle or the grouping row. */
export type PullStart = { open: boolean; atTop: boolean; zone: boolean };

/**
 * First pixels of a touch: "wait" while within the slop, "pull" moves the panel, "pass" leaves the
 * movement to the list or to a horizontal swipe. With the summary open any vertical movement is the
 * panel's; closed, only a pull down from the grouping row or from a list that stands at its top.
 */
export function pullClaim(
  dx: number,
  dy: number,
  start: PullStart,
  slop = SLOP,
): "wait" | "pull" | "pass" {
  if (Math.abs(dx) <= slop && Math.abs(dy) <= slop) return "wait";
  if (Math.abs(dx) > Math.abs(dy)) return "pass";
  if (start.open) return "pull";
  return dy > 0 && (start.zone || start.atTop) ? "pull" : "pass";
}
