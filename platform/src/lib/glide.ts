// The one movement of everything that slides under a finger: the summary panels of Today, Projects and
// Spheres, the sheets and the menu of a sphere (#723). A spring without overshoot that starts with the
// speed of the finger, what counts as a flick, and how an end of the way resists.
// Pure functions in px and ms; components/shell/pulldown.tsx and components/ui/use-sheet-move.ts move
// things by them. Numbers: docs/design-reference.md, Motion.

export const clamp = (n: number, min = 0, max = 1) => Math.max(min, Math.min(max, n));

/** How fast the spring answers, in ms: any way looks finished after about 320 ms */
const RESPONSE = 300;
const RATE = (2 * Math.PI) / RESPONSE;
/** A strong throw shortens the movement, but not further than this */
const MAX_RATE = RATE * 3;
/** Longest movement; reached only when it starts away from its goal at a high speed */
const LONGEST = 900;

export type Glide = {
  /** Until the rest of the way is not seen */
  ms: number;
  /** Place after t ms, in px */
  at: (t: number) => number;
  /** Speed after t ms, in px/ms */
  speedAt: (t: number) => number;
};

/**
 * Movement from one place to another that goes on with the given speed (px/ms, downward positive).
 * `rest` is the part of the way, in px, that may be cut off at the end.
 */
export function glide(from: number, to: number, speed = 0, rest = 0.5): Glide {
  const way = from - to;
  // A throw faster than the spring can brake on this way makes the spring stiffer instead of passing the goal
  const rate = clamp(way ? -speed / way : 0, RATE, MAX_RATE);
  // Beyond the limit the speed is cut, so that the goal is still not passed
  const start = way && -speed / way > rate ? -rate * way : speed;
  const push = start + rate * way;
  const left = (t: number) => (way + push * t) * Math.exp(-rate * t);
  // Started away from its goal, it first comes to a stop and turns; otherwise the rest only shrinks
  let ms = start * way > 0 ? Math.min(LONGEST, Math.ceil(start / (rate * push))) : 0;
  while (ms < LONGEST && Math.abs(left(ms)) > rest) ms += 1;
  return {
    ms,
    at: (t) => (t >= ms ? to : to + left(Math.max(0, t))),
    speedAt: (t) =>
      t >= ms ? 0 : (start - rate * push * Math.max(0, t)) * Math.exp(-rate * Math.max(0, t)),
  };
}

/** The same movement as keyframes with even steps between them. Safari runs these outside the main thread,
 *  which it does not do for the `linear()` easing. */
export function glideFrames(g: Glide, frame: (place: number) => Keyframe): Keyframe[] {
  const steps = Math.max(1, Math.ceil(g.ms / 8));
  return Array.from({ length: steps + 1 }, (_, i) => frame(g.at((g.ms * i) / steps)));
}

/** Movement below this is still a tap */
export const SLOP = 6;
/** From this speed, in px/ms, the finger throws: the direction decides and not the place */
export const FLICK = 0.35;
/** The speed is that of the last moments; a finger that stood longer before it was lifted has none */
const FRESH = 77;

/** Follows the finger and knows its speed. The time is that of the touch (`event.timeStamp`): a busy page
 *  handles several of them at once. */
export function fingerSpeed() {
  const marks: { y: number; t: number }[] = [];
  return {
    move(y: number, t: number) {
      marks.push({ y, t });
      while (marks.length > 2 && t - marks[0]!.t > FRESH) marks.shift();
    },
    at(now: number) {
      const first = marks[0];
      const last = marks[marks.length - 1];
      if (!first || !last || last.t === first.t || now - last.t > FRESH) return 0;
      return (last.y - first.y) / (last.t - first.t);
    },
  };
}
export type Finger = ReturnType<typeof fingerSpeed>;

const ROOM = 32;
/** A pull past the end of the way: the further, the harder, and never more than `room` px. */
export const stretch = (over: number, room = ROOM) =>
  over <= 0 ? 0 : room * (1 - 1 / ((over * 0.5) / room + 1));
