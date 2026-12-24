// Movement of the summary panel on Today, Projects and Spheres: how long it travels, where it
// settles and which finger movements belong to it. Position is progress from 0 (list) to 1 (summary).
// Pure functions; components/shell/pulldown.tsx moves the panel. Numbers: docs/design-reference.md, Motion.

export type PulldownScreen = "today" | "projects" | "spheres";

type Travel = {
  /** Full travel in ms */
  open: number;
  close: number;
  /** Deceleration on closing; opening is always cubic */
  soft: number;
  /** Shortest travel: with it the time shrinks with the distance */
  least?: number;
  /** Speed in px/ms that decides the direction by itself, and how old the last movement may be */
  flick: number;
  stale: number;
  /** Movement below this is a tap */
  slop: number;
};

const TODAY = { soft: 3.3, least: 120, flick: 0.38, stale: 77, slop: 3 };
const LISTS = { soft: 2.7, flick: 0.35, stale: Infinity, slop: 5 };

export function travelOf(screen: PulldownScreen, atlas = false): Travel {
  if (screen === "today")
    return atlas ? { open: 360, close: 330, ...TODAY } : { open: 370, close: 340, ...TODAY };
  return screen === "projects"
    ? { open: 300, close: 320, ...LISTS }
    : { open: 320, close: 340, ...LISTS };
}

export const clamp = (n: number, min = 0, max = 1) => Math.max(min, Math.min(max, n));

/** Time and easing from one position to another. */
export function settling(t: Travel, from: number, goal: 0 | 1) {
  const full = goal > from ? t.open : t.close;
  const power = goal > from ? 3 : t.soft;
  const ms = t.least ? Math.round(t.least + Math.abs(goal - from) * (full - t.least)) : full;
  return { ms, at: (u: number) => from + (goal - from) * (1 - (1 - clamp(u)) ** power) };
}

/** Where the panel goes after the finger is lifted; speed in px/ms, age of the last movement in ms. */
export function releaseGoal(t: Travel, progress: number, speed: number, age: number): 0 | 1 {
  if (Math.abs(speed) > t.flick && age < t.stale) return speed > 0 ? 1 : 0;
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
  slop = 6,
): "wait" | "pull" | "pass" {
  if (Math.abs(dx) <= slop && Math.abs(dy) <= slop) return "wait";
  if (Math.abs(dx) > Math.abs(dy)) return "pass";
  if (start.open) return "pull";
  return dy > 0 && (start.zone || start.atTop) ? "pull" : "pass";
}
