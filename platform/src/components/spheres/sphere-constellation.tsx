// Stars constellation (#444): open silhouette, pearl cores, and one animation frame for morphs.
// Wave 1 (#543): both themes get every layer; CSS (styles/spheres-skin.css) shows the engraved
// chart (rings, ticks, straight threads) in Celestial Atlas and the light veil (smooth curves)
// in Frosted Light.
import { useEffect, useId, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import {
  QUIET_RADIUS_RATIO,
  STAR_CENTER,
  STAR_RADIUS,
  starCurves,
  starPoints,
  type StarPoint,
  type WheelRow,
} from "~/lib/sphere-wheel";

const ENTRANCE_MS = 1550;
const MORPH_MS = 1200;
const VIEW = { x: -56, y: -28, w: 312, h: 256 };
const DUST: ReadonlyArray<readonly [number, number]> = [
  [-18, 36],
  [46, -6],
  [188, 24],
  [214, 78],
  [16, 158],
  [196, 168],
  [124, 6],
  [78, 186],
];

type DrawnStar = StarPoint & { reveal: number };

/** 36 ornamental ticks on the outer ring of the Atlas chart: every third one is longer. */
const TICKS = Array.from({ length: 36 }, (_, i) => {
  const a = (i * Math.PI) / 18;
  const inner = STAR_RADIUS - (i % 3 === 0 ? 5 : 2.5);
  const c = Math.cos(a);
  const s = Math.sin(a);
  return `M${(STAR_CENTER + inner * c).toFixed(2)} ${(STAR_CENTER + inner * s).toFixed(2)}L${(STAR_CENTER + STAR_RADIUS * c).toFixed(2)} ${(STAR_CENTER + STAR_RADIUS * s).toFixed(2)}`;
}).join("");

function easeOutQuint(t: number): number {
  return 1 - (1 - t) ** 5;
}

function atQuiet(point: StarPoint): StarPoint {
  const r = STAR_RADIUS * QUIET_RADIUS_RATIO;
  return {
    ...point,
    r,
    x: STAR_CENTER + r * Math.cos(point.a),
    y: STAR_CENTER + r * Math.sin(point.a),
  };
}

function clustered(points: readonly StarPoint[]): boolean {
  const limit = STAR_RADIUS * (QUIET_RADIUS_RATIO + 0.02);
  return points.length > 0 && points.every((point) => point.r <= limit);
}

function clonePoints(points: readonly StarPoint[]): StarPoint[] {
  return points.map((point) => ({ ...point }));
}

function subscribeReduced(onChange: () => void): () => void {
  const media = window.matchMedia("(prefers-reduced-motion: reduce)");
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
}

function useReducedMotion(): boolean {
  return useSyncExternalStore(
    subscribeReduced,
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    () => false,
  );
}

function useConstellationMotion(
  targets: readonly StarPoint[],
  ghosts: readonly StarPoint[],
  reduced: boolean,
) {
  const targetsRef = useRef(targets);
  const ghostsRef = useRef(ghosts);
  const fromStars = useRef<StarPoint[] | null>(null);
  const fromGhosts = useRef<StarPoint[] | null>(null);
  const seen = useRef(false);
  const key = [
    targets.map((point) => `${point.id}:${point.r.toFixed(2)}`).join("|"),
    ghosts.map((point) => `${point.id}:${point.r.toFixed(2)}`).join("|"),
  ].join("#");
  const [frame, setFrame] = useState<{ stars: DrawnStar[]; ghosts: StarPoint[] }>(() => ({
    stars: targets.map((point) => ({ ...atQuiet(point), reveal: 0 })),
    ghosts: ghosts.map(atQuiet),
  }));
  const latest = useRef(frame);
  const [settled, setSettled] = useState(false);

  useLayoutEffect(() => {
    targetsRef.current = targets;
    ghostsRef.current = ghosts;
    latest.current = frame;
  });

  useEffect(() => {
    const to = targetsRef.current;
    const toGhost = ghostsRef.current;
    const mediaReduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced || mediaReduce || to.length === 0) {
      const stars = to.map((point) => ({ ...point, reveal: 1 }));
      const nextGhosts = clonePoints(toGhost);
      fromStars.current = clonePoints(to);
      fromGhosts.current = nextGhosts;
      seen.current = true;
      latest.current = { stars, ghosts: nextGhosts };
      setFrame(latest.current);
      setSettled(true);
      return;
    }
    setSettled(false);
    const entrance = !seen.current;
    seen.current = true;
    const origin = entrance ? to.map(atQuiet) : (fromStars.current ?? to.map(atQuiet));
    const originGhost = entrance
      ? toGhost.map(atQuiet)
      : (fromGhosts.current ?? toGhost.map(atQuiet));
    const dur = entrance || (clustered(origin) && !clustered(to)) ? ENTRANCE_MS : MORPH_MS;
    const t0 = performance.now();
    let raf = 0;
    let cancelled = false;
    const step = (now: number) => {
      if (cancelled) return;
      const t = Math.min(1, (now - t0) / dur);
      const eased = easeOutQuint(t);
      const stars: DrawnStar[] = to.map((point, index) => {
        const delay = entrance ? Math.min(0.34, index * 0.055) : 0;
        const span = entrance ? 0.66 : 1;
        const local = Math.min(1, Math.max(0, (t - delay) / span));
        const e = easeOutQuint(local);
        const start = origin.find((item) => item.id === point.id) ?? atQuiet(point);
        return {
          ...point,
          r: start.r + (point.r - start.r) * e,
          x: start.x + (point.x - start.x) * e,
          y: start.y + (point.y - start.y) * e,
          size: start.size + (point.size - start.size) * e,
          reveal: e,
        };
      });
      const nextGhosts = toGhost.map((point) => {
        const start = originGhost.find((item) => item.id === point.id) ?? atQuiet(point);
        return {
          ...point,
          r: start.r + (point.r - start.r) * eased,
          x: start.x + (point.x - start.x) * eased,
          y: start.y + (point.y - start.y) * eased,
        };
      });
      latest.current = { stars, ghosts: nextGhosts };
      if (t < 1) {
        setFrame(latest.current);
        raf = requestAnimationFrame(step);
      } else {
        const stars = to.map((point) => ({ ...point, reveal: 1 }));
        const ghosts = clonePoints(toGhost);
        fromStars.current = clonePoints(to);
        fromGhosts.current = ghosts;
        latest.current = { stars, ghosts };
        setFrame(latest.current);
        setSettled(true);
      }
    };
    raf = requestAnimationFrame(step);
    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
      fromStars.current = clonePoints(latest.current.stars);
      fromGhosts.current = clonePoints(latest.current.ghosts);
    };
  }, [key, reduced]);

  return { ...frame, settled };
}

function labelAnchor(angle: number): "start" | "middle" | "end" {
  const c = Math.cos(angle);
  if (Math.abs(c) < 0.3) return "middle";
  return c > 0 ? "start" : "end";
}

export function Constellation({
  rows,
  previous,
  totalDays,
  sel,
  onPick,
}: {
  rows: readonly WheelRow[];
  previous: readonly WheelRow[];
  totalDays: number;
  sel: string | null;
  onPick: (id: string) => void;
}) {
  const reduced = useReducedMotion();
  const rawId = useId().replace(/:/g, "");
  const targets = starPoints(rows);
  const ghostTargets = starPoints(previous);
  const { stars, ghosts, settled } = useConstellationMotion(targets, ghostTargets, reduced);
  const threads = starCurves(stars);
  const ghostCurve = starCurves(ghosts)
    .map((curve, index) => (index === 0 ? curve.d : curve.d.replace(/^M[^A-Z]*/, "")))
    .join("");
  const revealOf = new Map(stars.map((star) => [star.id, star.reveal]));
  const colorOf = new Map(rows.map((row) => [row.id, row.color]));
  const titleOf = new Map(rows.map((row) => [row.id, row.title]));
  const daysOf = new Map(rows.map((row) => [row.id, row.days]));
  const picked = stars.find((star) => star.id === sel) ?? null;
  const pickedColor = picked ? colorOf.get(picked.id) : undefined;
  const showGhost = ghosts.some((ghost) => {
    const current = stars.find((star) => star.id === ghost.id);
    return !current || Math.abs(current.r - ghost.r) > 1;
  });
  const wash =
    picked && pickedColor && !reduced
      ? {
          left: `${((picked.x - VIEW.x) / VIEW.w) * 100}%`,
          top: `${((picked.y - VIEW.y) / VIEW.h) * 100}%`,
          background: pickedColor,
        }
      : null;

  return (
    <div
      data-slot="stars"
      className={sel ? "has" : undefined}
      data-settled={settled ? "" : undefined}
    >
      {wash ? <div data-slot="star-wash" style={wash} /> : null}
      <svg
        viewBox={`${VIEW.x} ${VIEW.y} ${VIEW.w} ${VIEW.h}`}
        role="group"
        aria-label="Sphere constellation"
      >
        <g data-slot="star-sky" aria-hidden="true">
          {DUST.map(([x, y], index) => (
            <circle
              key={index}
              data-slot="star-dust"
              cx={x}
              cy={y}
              r={index % 2 === 0 ? 0.7 : 0.45}
              style={{
                animationDuration: `${7 + (index % 5)}s`,
                animationDelay: `${index * 0.35}s`,
              }}
            />
          ))}
          <g data-slot="star-shoot">
            <line x1="28" y1="16" x2="52" y2="27" />
          </g>
        </g>
        {[0.25, 0.5, 0.75, 1].map((fraction) => (
          <circle
            key={fraction}
            data-slot="star-ring"
            data-outer={fraction === 1 ? "" : undefined}
            data-mid={fraction === 0.5 ? "" : undefined}
            cx={STAR_CENTER}
            cy={STAR_CENTER}
            r={STAR_RADIUS * fraction}
          />
        ))}
        <path data-slot="star-ticks" d={TICKS} />
        {stars.map((star) => {
          const ax = STAR_CENTER + STAR_RADIUS * Math.cos(star.a);
          const ay = STAR_CENTER + STAR_RADIUS * Math.sin(star.a);
          return (
            <line
              key={`g${star.id}`}
              data-slot="star-guide"
              x1={STAR_CENTER}
              y1={STAR_CENTER}
              x2={ax}
              y2={ay}
            />
          );
        })}
        {showGhost && ghosts.length >= 2 ? (
          <>
            <polygon
              data-slot="star-ghost"
              points={ghosts
                .map((ghost) => `${ghost.x.toFixed(1)},${ghost.y.toFixed(1)}`)
                .join(" ")}
            />
            <path data-slot="star-ghost-curve" d={ghostCurve} />
          </>
        ) : null}
        <defs>
          {threads.map((thread) => (
            <linearGradient
              key={thread.id}
              id={`${rawId}-${thread.id}`}
              gradientUnits="userSpaceOnUse"
              x1={thread.x1}
              y1={thread.y1}
              x2={thread.x2}
              y2={thread.y2}
            >
              <stop offset="0%" stopColor={colorOf.get(thread.from) ?? "currentColor"} />
              <stop offset="100%" stopColor={colorOf.get(thread.to) ?? "currentColor"} />
            </linearGradient>
          ))}
        </defs>
        {threads.map((thread) => {
          const len = Math.hypot(thread.x2 - thread.x1, thread.y2 - thread.y1);
          const reveal = Math.min(revealOf.get(thread.from) ?? 1, revealOf.get(thread.to) ?? 1);
          const quiet = sel != null && sel !== thread.from && sel !== thread.to;
          const dash = { strokeDasharray: len, strokeDashoffset: len * (1 - reveal) };
          // Curves reveal by their normalised length, whatever their real one
          const curveDash = { strokeDasharray: 1, strokeDashoffset: 1 - reveal };
          const stroke = `url(#${rawId}-${thread.id})`;
          const line = { x1: thread.x1, y1: thread.y1, x2: thread.x2, y2: thread.y2 };
          return (
            <g key={thread.id} data-slot="star-thread" data-quiet={quiet ? "" : undefined}>
              <line data-slot="star-thread-glow" {...line} stroke={stroke} style={dash} />
              <line data-slot="star-thread-line" {...line} stroke={stroke} style={dash} />
              <path
                data-slot="star-veil"
                d={thread.d}
                pathLength={1}
                stroke={stroke}
                style={curveDash}
              />
              <path
                data-slot="star-veil-inner"
                d={thread.d}
                pathLength={1}
                stroke={stroke}
                style={curveDash}
              />
              <path
                data-slot="star-curve"
                d={thread.d}
                pathLength={1}
                stroke={stroke}
                style={curveDash}
              />
            </g>
          );
        })}
        {picked ? (
          <g data-slot="star-focus" aria-hidden="true" style={{ ["--c" as string]: pickedColor }}>
            <line
              data-slot="star-filament"
              x1={STAR_CENTER}
              y1={STAR_CENTER}
              x2={picked.x}
              y2={picked.y}
            />
            <circle key={picked.id} data-slot="star-ripple" cx={picked.x} cy={picked.y} r={18} />
            <circle data-slot="star-sel" cx={picked.x} cy={picked.y} r={9} />
          </g>
        ) : null}
        {stars.map((star, index) => {
          const on = star.id === sel;
          const color = colorOf.get(star.id) ?? "currentColor";
          const title = titleOf.get(star.id) ?? "Sphere";
          const days = daysOf.get(star.id) ?? 0;
          const ax = STAR_CENTER + STAR_RADIUS * Math.cos(star.a);
          const ay = STAR_CENTER + STAR_RADIUS * Math.sin(star.a);
          const lx = STAR_CENTER + (STAR_RADIUS + 12) * Math.cos(star.a);
          const ly =
            STAR_CENTER +
            (STAR_RADIUS + 12) * Math.sin(star.a) +
            (Math.sin(star.a) > 0.5 ? 8 : Math.sin(star.a) < -0.5 ? -4 : 2);
          const spike = star.size * star.reveal;
          return (
            <g
              key={star.id}
              data-slot="star"
              data-on={on ? "" : undefined}
              style={{ ["--c" as string]: color, ["--reveal" as string]: star.reveal }}
              role="button"
              tabIndex={0}
              aria-label={`${title}: ${days} of ${totalDays} days`}
              aria-pressed={on}
              onClick={() => onPick(star.id)}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  onPick(star.id);
                }
              }}
            >
              <circle data-slot="star-anchor" cx={ax} cy={ay} r={2.15} />
              <radialGradient id={`${rawId}-halo-${star.id}`} cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor={color} stopOpacity="0.7" />
                <stop offset="46%" stopColor={color} stopOpacity="0.34" />
                <stop offset="100%" stopColor={color} stopOpacity="0" />
              </radialGradient>
              <circle
                data-slot="star-halo"
                cx={star.x}
                cy={star.y}
                r={(4 + star.size * 0.85) * 1.4}
                fill={`url(#${rawId}-halo-${star.id})`}
                style={{
                  animationDuration: `${7 + (index % 5)}s`,
                  animationDelay: `${(index % 4) * 0.4}s`,
                }}
              />
              <line
                data-slot="star-spike"
                x1={star.x}
                y1={star.y - spike}
                x2={star.x}
                y2={star.y + spike}
                style={{ animationDuration: `${8 + (index % 4)}s` }}
              />
              <line
                data-slot="star-spike"
                x1={star.x - spike}
                y1={star.y}
                x2={star.x + spike}
                y2={star.y}
                style={{ animationDuration: `${10 + (index % 3)}s` }}
              />
              <circle data-slot="star-warm" cx={star.x} cy={star.y} r={3.1} />
              <circle data-slot="star-core" cx={star.x} cy={star.y} r={1.7} />
              <text data-slot="star-lb" x={lx} y={ly} textAnchor={labelAnchor(star.a)}>
                {title.split(/[ ,]/)[0]}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
