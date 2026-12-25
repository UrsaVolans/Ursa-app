// Living layers of the Frosted Light landscape (#558), each on its own canvas and rhythm:
// SkyAurora — slow ribbons behind the shore; SkyLife — plants (a rare breeze, and the nearest stem
// leaning with the panel) and small lights (twinkling stars, water shimmer; fireflies and motes only
// above the glass). Slow frames, no work while hidden or covered, one still frame with reduced motion.
// The maths is in lib/sky-scene.ts, the colors in tokens.css (--life-*).
import { useEffect, useRef, type CSSProperties, type RefObject } from "react";
import { MOVING_LIGHT_EVENT } from "~/lib/skin";
import {
  GUST_S,
  type Plant,
  SCENES,
  type Scene,
  type Stem,
  auroraAt,
  breeze,
  nextGust,
  seeded,
  stemStep,
} from "~/lib/sky-scene";

export type SceneName = keyof typeof SCENES;
type Ctx = CanvasRenderingContext2D;
/** Part of the picture a canvas covers, in art units, and pixels per unit */
type Box = { x: number; y: number; w: number; h: number; scale: number };

const AURORA: Box = { x: 0, y: -160, w: 390, h: 500, scale: 1 / 3 };
const PLANTS: Box = { x: 190, y: 160, w: 200, h: 440, scale: 2 };
const LIGHTS: Box = { x: 0, y: -160, w: 390, h: 640, scale: 2 };
const AURORA_MS = 80;
const LIFE_MS = 48;
const STEM_MS = 16;
const IDLE_MS = 600;
const TURN = Math.PI * 2;
const { sin, cos, exp } = Math;
const clamp = (n: number) => Math.max(0, Math.min(1, n));

const place = (b: Box, scene: Scene) =>
  ({
    "--bx": b.x,
    "--by": b.y - scene.water,
    "--bw": b.w,
    "--bh": b.h,
  }) as CSSProperties;

function context(el: HTMLCanvasElement, b: Box): Ctx | null {
  el.width = Math.round(b.w * b.scale);
  el.height = Math.round(b.h * b.scale);
  const c = el.getContext("2d");
  c?.setTransform(b.scale, 0, 0, b.scale, -b.x * b.scale, -b.y * b.scale);
  return c;
}
const clear = (c: Ctx, b: Box) => c.clearRect(b.x, b.y, b.w, b.h);

/** A sheet, a menu or the calendar lies over the scene */
const covered = () =>
  !!document.querySelector(
    '[data-slot="sheet"], [data-slot="cal"], [role="menu"], [role="alertdialog"]',
  );

/** Runs draw at its own slow pace; draw returns the wait before the next frame. */
function useSlowFrames(
  ref: RefObject<HTMLCanvasElement | null>,
  setup: (el: HTMLCanvasElement) => ((t: number, dt: number, still: boolean) => number) | null,
) {
  useEffect(() => {
    const el = ref.current;
    const draw = el && setup(el);
    if (!draw) return;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)");
    const isStill = () => reduce.matches || document.documentElement.dataset.cloud === "off";
    let timer = 0;
    let raf = 0;
    let last = 0;
    const frame = (ms: number) => {
      const dt = last ? Math.min(0.08, (ms - last) / 1000) : 0;
      let wait = IDLE_MS;
      const still = isStill();
      // Not displayed in Atlas and with reduced transparency
      if (el.getClientRects().length && !(last && covered())) {
        last = ms;
        wait = draw(still ? 0 : ms / 1000, dt, still);
        el.dataset.ready = "";
        if (still) return;
      }
      timer = window.setTimeout(() => (raf = requestAnimationFrame(frame)), wait);
    };
    const start = () => {
      clearTimeout(timer);
      cancelAnimationFrame(raf);
      if (!document.hidden) raf = requestAnimationFrame(frame);
    };
    start();
    document.addEventListener("visibilitychange", start);
    reduce.addEventListener("change", start);
    window.addEventListener(MOVING_LIGHT_EVENT, start);
    return () => {
      clearTimeout(timer);
      cancelAnimationFrame(raf);
      document.removeEventListener("visibilitychange", start);
      reduce.removeEventListener("change", start);
      window.removeEventListener(MOVING_LIGHT_EVENT, start);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the scene never changes within a screen
  }, []);
}

const token = (name: string) =>
  getComputedStyle(document.documentElement).getPropertyValue(name).trim() || "transparent";

export function SkyAurora({ screen }: { screen: SceneName }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const scene: Scene = SCENES[screen];
  useSlowFrames(ref, (el) => {
    const c = context(el, AURORA);
    if (!c) return null;
    const tall = scene.aurora.tall;
    const top = tall * 0.763;
    // One vertical strip of each ribbon, drawn once and then only placed
    const strips = (["sea", "dusk"] as const).map((name) => {
      const strip = document.createElement("canvas");
      strip.width = 1;
      strip.height = 128;
      const s = strip.getContext("2d")!;
      const l = s.createLinearGradient(0, 0, 0, 128);
      l.addColorStop(0, "transparent");
      l.addColorStop(0.52, token(`--life-aurora-${name}-1`));
      l.addColorStop(0.76, token(`--life-aurora-${name}-2`));
      l.addColorStop(0.82, token(`--life-aurora-${name}-3`));
      l.addColorStop(1, "transparent");
      s.fillStyle = l;
      s.fillRect(0, 0, 1, 128);
      return strip;
    });
    return (t) => {
      c.globalAlpha = 1;
      c.globalCompositeOperation = "source-over";
      clear(c, AURORA);
      c.globalCompositeOperation = "lighter";
      for (const ribbon of [0, 1] as const) {
        for (let x = 0; x < 390; x += 3) {
          const a = auroraAt(scene.aurora, x, t, ribbon);
          c.globalAlpha = a.light;
          c.drawImage(strips[ribbon]!, x, a.y - top, 3, tall);
        }
      }
      return AURORA_MS;
    };
  });
  return <canvas ref={ref} data-slot="sky-aurora" style={place(AURORA, scene)} />;
}

function stalk(c: Ctx, p: Plant, color: string, bend: number, seed: number) {
  const rand = seeded(seed);
  const k = p.size;
  c.save();
  c.translate(p.x, p.y);
  c.rotate(-0.3);
  c.strokeStyle = c.fillStyle = color;
  c.lineWidth = 0.85;
  c.beginPath();
  c.moveTo(0, p.h);
  c.bezierCurveTo(-9, p.h * 0.66, -10 + bend * 0.42, p.h * 0.32, bend, 0);
  c.stroke();
  c.translate(bend, 0);
  c.rotate((bend * 1.65) / p.h);
  for (let j = 0; j < 13; j++) {
    const x = (j - 6) * 4 * k;
    const y = (-11 - rand() * 19) * k + Math.abs(x) * 0.32;
    c.lineWidth = 0.6;
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(x, y);
    c.stroke();
    c.lineWidth = 0.4;
    for (let i = 0; i < 6; i++) {
      const u = x + (rand() * 10 - 5) * k;
      const v = y - rand() * 7 * k;
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(u, v);
      c.stroke();
      c.beginPath();
      c.arc(u, v, (rand() * 1.5 + 0.45) * k, 0, TURN);
      c.fill();
    }
  }
  c.restore();
}

function dot(c: Ctx, x: number, y: number, r: number) {
  c.beginPath();
  c.arc(x, y, r, 0, TURN);
  c.fill();
}

function lights(scene: Scene) {
  const rand = seeded(23);
  const stars = Array.from({ length: 48 }, () => ({
    x: rand() * 390,
    y: scene.water - 60 - rand() * (scene.water + 90),
    r: (rand() ** 3 + 0.35) * 0.9,
    phase: rand() * TURN,
  }));
  const flies = Array.from({ length: 14 }, (_, i) => ({
    x: 322 + rand() * 54,
    y: 288 + rand() * 86,
    r: 0.3 + rand() * 0.62,
    phase: i * 2.4,
    pace: 1.12 + 0.05 * (i % 6),
  }));
  const motes = Array.from({ length: 150 }, () => {
    const x = 262 + rand() * 128;
    const y = 200 + rand() * 200;
    const off = ((x - 330 + (y - 294) * 0.45) / 48) ** 2 + ((y - 294) / 102) ** 2;
    return { x, y, r: rand() * 0.86, a: exp(-off) };
  }).filter((m) => m.a > 0.08);
  const color = {
    star: token("--life-star"),
    path: token("--life-path"),
    glow: token("--life-firefly-glow"),
    fly: token("--life-firefly"),
    mote: token("--life-mote"),
  };
  /** open — how far the panel is pulled down, glass — its top edge; both in art units */
  return (c: Ctx, t: number, open: number, glass: number) => {
    c.globalAlpha = 1;
    clear(c, LIGHTS);
    c.fillStyle = color.star;
    for (const s of stars) {
      c.globalAlpha = 0.5 + 0.42 * sin(t * 0.68 + s.phase);
      dot(c, s.x, s.y, s.r);
    }
    c.strokeStyle = color.path;
    c.lineWidth = 0.7;
    for (let i = 0; i < 50; i++) {
      const y = scene.water + 7 + i * 1.65;
      const x = scene.path.x + scene.path.spread * sin(i * 57);
      c.globalAlpha = (1 - i / 62) * (0.75 + 0.25 * sin(t * 0.8 + i * 1.7));
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + 14 + 8 * sin(i + t * 0.8), y);
      c.stroke();
    }
    const seen = clamp(open / 80);
    if (!scene.motes || !seen) return;
    c.save();
    c.beginPath();
    c.rect(0, LIGHTS.y, 390, glass - LIGHTS.y);
    c.clip();
    const pulse = 0.5 + 0.36 * sin(0.56 * t + 0.6) + 0.14 * sin(0.98 * t - 0.2);
    c.fillStyle = color.mote;
    for (const m of motes) {
      c.globalAlpha = 0.6 * (0.22 + 0.78 * pulse) * seen * m.a;
      dot(c, m.x + 1.6 * sin(0.21 * t + m.y), m.y, m.r);
    }
    for (const f of flies) {
      const light = 0.5 + 0.5 * sin(t * f.pace + f.phase);
      const x = f.x + 3.8 * sin(0.69 * t + f.phase);
      const y = f.y + 5 * cos(0.53 * t + f.phase);
      c.globalAlpha = (0.16 + 0.84 * light) * seen;
      if (f.r > 0.57) {
        const r = 4.4 * light + 0.6;
        const halo = c.createRadialGradient(x, y, 0, x, y, r);
        halo.addColorStop(0, color.glow);
        halo.addColorStop(1, "transparent");
        c.fillStyle = halo;
        dot(c, x, y, r);
      }
      c.fillStyle = color.fly;
      dot(c, x, y, f.r * (0.75 + 0.72 * light));
    }
    c.restore();
  };
}

/**
 * The stems of Today once more, for the glass of the panel (Pulldown `glass`). The glass blurs the lake
 * so much that the stems disappear; here their soft silhouettes come back. SkyLife copies them.
 */
export function GlassPlants() {
  return <canvas data-slot="glass-plants" style={place(PLANTS, SCENES.today)} />;
}

function copyPlants(from: HTMLCanvasElement, to: HTMLCanvasElement) {
  if (to.width !== from.width) to.width = from.width;
  if (to.height !== from.height) to.height = from.height;
  const c = to.getContext("2d");
  c?.clearRect(0, 0, to.width, to.height);
  c?.drawImage(from, 0, 0);
  to.dataset.ready = "";
}

export function SkyLife({ screen }: { screen: SceneName }) {
  const lightsRef = useRef<HTMLCanvasElement>(null);
  const plantsRef = useRef<HTMLCanvasElement>(null);
  const scene: Scene = SCENES[screen];
  useSlowFrames(lightsRef, (el) => {
    const lc = context(el, LIGHTS);
    const plantsEl = plantsRef.current;
    const pc = plantsEl && context(plantsEl, PLANTS);
    if (!lc || !pc) return null;
    const drawLights = lights(scene);
    const tint = {
      near: token("--life-plant-near"),
      far: token("--life-plant-far"),
      front: token("--life-plant-front"),
    };
    let stem: Stem = { bend: 0, push: 0 };
    let gustAt = 0;
    let rest = Infinity;
    let prev: number | null = null;
    let drawn = "";
    let glassEl: HTMLCanvasElement | null = null;
    let copied = false;
    return (t, dt, still) => {
      // Panel position without the page scroll: scrolling a list must not move the plants
      const panel = document.querySelector('[data-slot="panel"]');
      const unit = el.getBoundingClientRect().width / 390 || 1;
      const seenTop = panel ? panel.getBoundingClientRect().top : innerHeight;
      const top = (seenTop + scrollY) / unit;
      rest = Math.min(rest, top);
      const moved = prev === null || still ? 0 : top - prev;
      prev = top;
      stem = stemStep(stem, moved, dt);
      gustAt ||= t + 3.5;
      if (t > gustAt + GUST_S) gustAt = nextGust(t);
      const age = still ? -1 : t - gustAt;

      const bends = scene.plants.map((p) =>
        p.tint === "front" ? stem.bend : p.sway * breeze(age, p.delay),
      );
      const pose = bends.map((b) => b.toFixed(2)).join();
      if (pose !== drawn) {
        drawn = pose;
        plantsEl.dataset.ready = "";
        clear(pc, PLANTS);
        scene.plants.forEach((p, i) => stalk(pc, p, tint[p.tint], bends[i]!, 101 + i * 977));
        copied = false;
      }
      if (!glassEl?.isConnected) {
        glassEl = document.querySelector('[data-slot="glass-plants"]');
        copied = false;
      }
      if (glassEl && !copied) {
        copied = true;
        copyPlants(plantsEl, glassEl);
      }
      const glass = (seenTop - el.getBoundingClientRect().top) / unit + LIGHTS.y;
      drawLights(lc, t, still ? 0 : top - rest, glass);
      return moved || stem.bend || stem.push ? STEM_MS : LIFE_MS;
    };
  });
  return (
    <>
      <canvas ref={plantsRef} data-slot="sky-plants" style={place(PLANTS, scene)} />
      <canvas ref={lightsRef} data-slot="sky-lights" style={place(LIGHTS, scene)} />
    </>
  );
}
