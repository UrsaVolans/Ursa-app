// Living layers of the Frosted Light landscape (#558): where the aurora hangs, when a breeze
// passes and how a stem answers the panel. Pure functions; components/shell/sky-life.tsx draws them.
// Lengths are art units (1/390 of the column), y counts from the top of the picture, time is in seconds.

export type Plant = {
  /** Flower head */
  x: number;
  y: number;
  /** Stem length */
  h: number;
  /** Depth: two far tones, the near one, and the stem in front of everything */
  tint: "far" | "mid" | "near" | "front";
  /** Start of its random numbers: a plant keeps its shape */
  seed: number;
  /** Head size against the largest one */
  size: number;
  /** How far a breeze moves the head, and how late it arrives */
  sway: number;
  delay: number;
};

export type Scene = {
  /** The waterline: the shore stands on it, the lake lies below */
  water: number;
  aurora: { x: number; y: number; wave: number; reach: number; power: number; tall: number };
  /** Middle of the light path on the lake and its half-width */
  path: { x: number; spread: number };
  plants: Plant[];
  /** Fireflies and warm motes live only over the dawn of Today */
  motes: boolean;
};

export const SCENES = {
  today: {
    water: 327,
    aurora: { x: 285, y: 128, wave: 50, reach: 112, power: 0.76, tall: 262 },
    path: { x: 240, spread: 62 },
    plants: [
      { x: 310, y: 297, h: 155, tint: "mid", seed: 1697945151, size: 1, sway: 4, delay: 0.32 },
      { x: 255, y: 336, h: 180, tint: "far", seed: 29039210, size: 1, sway: 6, delay: 0.68 },
      { x: 346, y: 246, h: 204, tint: "near", seed: 711279934, size: 1, sway: 7, delay: 0 },
      { x: 358, y: 352, h: 196, tint: "front", seed: 1600115715, size: 1, sway: 0, delay: 0 },
    ],
    motes: true,
  },
  projects: {
    water: 128,
    aurora: { x: 288, y: 58, wave: 22, reach: 130, power: 0.54, tall: 130 },
    path: { x: 206, spread: 16 },
    plants: [
      { x: 378, y: 306, h: 170, tint: "far", seed: 101, size: 0.65, sway: 4, delay: 0.32 },
      { x: 372, y: 356, h: 185, tint: "far", seed: 1078, size: 0.72, sway: 5, delay: 0 },
    ],
    motes: false,
  },
  spheres: {
    water: 114,
    aurora: { x: 270, y: 44, wave: 16, reach: 140, power: 0.44, tall: 105 },
    path: { x: 206, spread: 16 },
    plants: [
      { x: 378, y: 270, h: 250, tint: "far", seed: 101, size: 0.7, sway: 4, delay: 0.32 },
      { x: 372, y: 340, h: 240, tint: "front", seed: 1078, size: 0.8, sway: 0, delay: 0 },
    ],
    motes: false,
  },
  // The lake of Spheres moved up so that the horizon lies between the title and the tiles
  menu: {
    water: 80,
    aurora: { x: 270, y: 10, wave: 16, reach: 140, power: 0.44, tall: 105 },
    path: { x: 206, spread: 16 },
    plants: [
      { x: 378, y: 236, h: 250, tint: "far", seed: 101, size: 0.7, sway: 4, delay: 0.32 },
      { x: 372, y: 306, h: 240, tint: "front", seed: 1078, size: 0.8, sway: 0, delay: 0 },
    ],
    motes: false,
  },
} as const satisfies Record<string, Scene>;

/** Lower edge line of an aurora ribbon at x, and how bright it is there (0–1). */
export function auroraAt(a: Scene["aurora"], x: number, t: number, ribbon: 0 | 1) {
  const q = x * 0.017 + t * 0.09 + ribbon * 0.95;
  const m = Math.sin(q) + 0.42 * Math.sin(2 * q + t * 0.11);
  const y = a.y - a.wave * m + a.wave * 0.52 * (Math.sin(x * 0.032 + t * 0.12) + ribbon);
  const glow = Math.exp(-(((x - a.x) / a.reach) ** 2));
  const light = a.power * (0.16 + 0.84 * glow) * (0.74 + 0.03 * Math.sin(x * 0.08 + m * 2));
  return { y, light };
}

/** One breeze lasts this long, then the plants rest for 20–38 seconds. */
export const GUST_S = 9.4;
export const nextGust = (now: number, random = Math.random()) => now + 20 + random * 18;

/** How far a breeze of the given age pushes a plant: a slow lean, then a slight swing back. */
export function breeze(age: number, delay: number): number {
  if (age < 0 || age > GUST_S) return 0;
  const swell = (u: number, w: number) =>
    Math.abs(u) < w ? Math.cos((Math.PI * u) / (2 * w)) ** 2 : 0;
  const u = age - delay;
  return -swell(u - 2.45, u < 2.45 ? 2.45 : 3.85) + 0.09 * swell(u - 7, 1.65);
}

export type Stem = { bend: number; push: number };
const MAX_PUSH = 8;

/** The nearest stem leans with the moving panel and settles once it stops. */
export function stemStep(s: Stem, moved: number, dt: number): Stem {
  const push = Math.max(-MAX_PUSH, Math.min(MAX_PUSH, s.push + moved * 0.055));
  const bend = s.bend + (push - s.bend) * (1 - Math.exp(-dt / 0.13));
  const rest = push * Math.exp(-dt / 0.36);
  return Math.abs(bend) + Math.abs(rest) < 0.015 ? { bend: 0, push: 0 } : { bend, push: rest };
}

/** Repeatable random numbers: a plant or a star stays itself on every frame. */
export function seeded(seed: number) {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
}
