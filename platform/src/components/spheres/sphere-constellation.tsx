// Stars constellation (#444, #568): a fixed direction per sphere, distance = active days, and one
// animation frame for morphs. Both Wave 1 themes get every layer; CSS (styles/spheres-skin.css) shows
// the engraved chart (rings, ticks, straight outline) in Celestial Atlas and the light veil (smooth
// curve) in Frosted Light.
import { useEffect, useId, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { warmGlow } from "~/lib/sphere-feeling";
import {
  activeDaysLabel,
  chartUnit,
  QUIET_RADIUS_RATIO,
  STAR_CENTER,
  STAR_RADIUS,
  starAt,
  starOutline,
  starPoints,
  starVeil,
  type StarPoint,
  type WheelRow,
} from "~/lib/sphere-wheel";

const ENTRANCE_MS = 1550;
const MORPH_MS = 1200;
const VIEW = "-75 -46 350 292";
const LABEL_R = STAR_RADIUS + 26;
const HIT_MAX = 22;

type DrawnStar = StarPoint & { reveal: number };

/** 36 ornamental ticks on the outer ring of the Atlas chart: every third one is longer. */
function ticks(major: boolean): string {
  return Array.from({ length: 36 }, (_, i) => {
    if ((i % 3 === 0) !== major) return "";
    const p = starAt("", (i * Math.PI) / 18, STAR_RADIUS - 2);
    const q = starAt("", (i * Math.PI) / 18, STAR_RADIUS + (major ? 5 : 2.5));
    return `M${p.x.toFixed(2)} ${p.y.toFixed(2)}L${q.x.toFixed(2)} ${q.y.toFixed(2)}`;
  }).join("");
}
const TICKS_MAJOR = ticks(true);
const TICKS_MINOR = ticks(false);

/** Four-point spark with concave sides. */
function sparkPath(x: number, y: number, r: number): string {
  const q = `Q${x} ${y}`;
  return `M${x} ${y - r}${q} ${x + r} ${y}${q} ${x} ${y + r}${q} ${x - r} ${y}${q} ${x} ${y - r}Z`;
}

function easeOutQuint(t: number): number {
  return 1 - (1 - t) ** 5;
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

const atQuiet = (p: StarPoint) => starAt(p.id, p.a, STAR_RADIUS * QUIET_RADIUS_RATIO);

/** Stars drift out from the quiet centre on opening and glide when the period changes. */
function useConstellationMotion(targets: readonly StarPoint[], reduced: boolean) {
  const key = targets.map((p) => `${p.id}:${p.a.toFixed(3)}:${p.r.toFixed(2)}`).join("|");
  const [stars, setStars] = useState<DrawnStar[]>(() =>
    targets.map((p) => ({ ...atQuiet(p), reveal: 0 })),
  );
  const [settled, setSettled] = useState(false);
  const targetsRef = useRef(targets);
  const drawn = useRef(stars);
  const seen = useRef(false);

  useLayoutEffect(() => {
    targetsRef.current = targets;
  });

  useEffect(() => {
    const to = targetsRef.current;
    const show = (next: DrawnStar[]) => {
      drawn.current = next;
      setStars(next);
    };
    const finish = () => {
      show(to.map((p) => ({ ...p, reveal: 1 })));
      setSettled(true);
    };
    const entrance = !seen.current;
    if (reduced || to.length === 0) {
      seen.current = true;
      finish();
      return;
    }
    setSettled(false);
    const from = drawn.current;
    const dur = entrance ? ENTRANCE_MS : MORPH_MS;
    const t0 = performance.now();
    let raf = 0;
    const step = (now: number) => {
      seen.current = true;
      const t = Math.min(1, (now - t0) / dur);
      if (t >= 1) {
        finish();
        return;
      }
      show(
        to.map((p, i) => {
          const delay = entrance ? Math.min(0.34, i * 0.055) : 0;
          const e = easeOutQuint(Math.min(1, Math.max(0, (t - delay) / (entrance ? 0.66 : 1))));
          const start = from.find((s) => s.id === p.id) ?? { ...atQuiet(p), reveal: 0 };
          return {
            ...starAt(p.id, p.a, start.r + (p.r - start.r) * e),
            reveal: start.reveal + (1 - start.reveal) * e,
          };
        }),
      );
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [key, reduced]);

  return { stars, settled };
}

/** Touch areas never overlap: half the way to the nearest star, so quiet ones stay pickable. */
function hitRadius(star: StarPoint, all: readonly StarPoint[]): number {
  const near = all.map((o) =>
    o.id === star.id ? Infinity : Math.hypot(o.x - star.x, o.y - star.y),
  );
  return chartUnit(Math.min(HIT_MAX, ...near.map((d) => d / 2)));
}

function labelAt(a: number): { x: number; y: number } {
  const c = Math.cos(a);
  const s = Math.sin(a);
  return {
    x: chartUnit(STAR_CENTER + c * (LABEL_R + (Math.abs(c) > 0.5 ? 14 : 0))),
    y: chartUnit(STAR_CENTER + s * LABEL_R + (s > 0.5 ? 5 : s < -0.5 ? -2 : 4)),
  };
}

export function Constellation({
  rows,
  totalDays,
  sel,
  feelings,
  onPick,
}: {
  rows: readonly WheelRow[];
  totalDays: number;
  sel: string;
  feelings?: ReadonlyMap<string, number>;
  onPick: (id: string) => void;
}) {
  const reduced = useReducedMotion();
  const uid = useId().replace(/:/g, "");
  const { stars, settled } = useConstellationMotion(starPoints(rows, totalDays), reduced);
  const rowOf = new Map(rows.map((row) => [row.id, row]));
  const veil = starVeil(stars);
  // Expanded +12 px ambient mist membrane (study 222-spheres-rethought.html)
  const outerVeil = starVeil(stars.map((s) => starAt(s.id, s.a, s.r + 12)));
  const shape = { opacity: Math.min(1, ...stars.map((s) => s.reveal)) };

  return (
    <div data-slot="stars" data-settled={settled ? "" : undefined}>
      <svg viewBox={VIEW} role="group" aria-label="Sphere constellation">
        <defs>
          <filter id={`${uid}-glow`} x="-40%" y="-40%" width="180%" height="180%">
            <feGaussianBlur stdDeviation="2.6" result="b" />
            <feMerge>
              <feMergeNode in="b" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
          <filter id={`${uid}-blur`} x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation="9" />
          </filter>
          <radialGradient id={`${uid}-disc`}>
            <stop data-slot="disc-stop" offset="0%" />
            <stop data-slot="disc-stop" offset="58%" stopOpacity="0.45" />
            <stop data-slot="disc-stop" offset="100%" stopOpacity="0" />
          </radialGradient>
          <radialGradient id={`${uid}-fill`} cx="44%" cy="38%" r="68%">
            <stop data-slot="veil-stop" data-n="1" offset="0%" />
            <stop data-slot="veil-stop" data-n="2" offset="56%" />
            <stop data-slot="veil-stop" data-n="3" offset="100%" />
          </radialGradient>
          <radialGradient id={`${uid}-halo`}>
            <stop data-slot="halo-stop" offset="0%" />
            <stop data-slot="halo-stop" data-n="2" offset="55%" />
            <stop data-slot="halo-stop" offset="100%" stopOpacity="0" />
          </radialGradient>
          <radialGradient id={`${uid}-warm`}>
            <stop data-slot="warm-stop" offset="0%" />
            <stop data-slot="warm-stop" data-n="2" offset="48%" />
            <stop data-slot="warm-stop" offset="100%" stopOpacity="0" />
          </radialGradient>
        </defs>
        <g aria-hidden="true">
          <circle
            data-slot="star-disc"
            cx={STAR_CENTER}
            cy={STAR_CENTER}
            r={STAR_RADIUS + 18}
            fill={`url(#${uid}-disc)`}
          />
          {[34, 66, STAR_RADIUS].map((r) => (
            <circle
              key={r}
              data-slot="star-ring"
              data-outer={r === STAR_RADIUS ? "" : undefined}
              data-mid={r === 66 ? "" : undefined}
              cx={STAR_CENTER}
              cy={STAR_CENTER}
              r={r}
            />
          ))}
          <path data-slot="star-ticks" d={TICKS_MINOR} />
          <path data-slot="star-ticks" data-major="" d={TICKS_MAJOR} />
          {stars.map((star) => {
            const end = starAt(star.id, star.a, STAR_RADIUS);
            return (
              <line
                key={star.id}
                data-slot="star-guide"
                x1={STAR_CENTER}
                y1={STAR_CENTER}
                x2={end.x}
                y2={end.y}
              />
            );
          })}
          <g style={shape}>
            <path data-slot="star-outline" d={starOutline(stars)} />
            <path data-slot="star-veil" d={outerVeil} filter={`url(#${uid}-blur)`} />
            <path
              data-slot="star-curve"
              d={veil}
              fill={`url(#${uid}-fill)`}
              filter={`url(#${uid}-glow)`}
            />
          </g>
          <circle data-slot="star-pole" cx={STAR_CENTER} cy={STAR_CENTER} r={2.2} />
        </g>
        {stars.map((star, index) => {
          const row = rowOf.get(star.id);
          if (!row) return null;
          const on = star.id === sel;
          const label = labelAt(star.a);
          const feeling = feelings?.get(star.id);
          const warm = feeling != null ? warmGlow(feeling) : null;
          return (
            <g
              key={star.id}
              data-slot="star"
              data-on={on ? "" : undefined}
              data-quiet={row.active.length === 0 ? "" : undefined}
              data-rated={feeling != null ? "" : undefined}
              data-zero={feeling === 0 ? "" : undefined}
              style={{ ["--c" as string]: row.color, ["--reveal" as string]: star.reveal }}
              role="button"
              tabIndex={0}
              aria-label={
                feeling != null
                  ? `${row.title}: ${activeDaysLabel(row.active.length)}, felt ${feeling} of 10`
                  : `${row.title}: ${activeDaysLabel(row.active.length)}`
              }
              aria-pressed={on}
              onClick={() => onPick(star.id)}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  onPick(star.id);
                }
              }}
            >
              <circle data-slot="star-hit" cx={star.x} cy={star.y} r={hitRadius(star, stars)} />
              {feeling === 0 ? (
                <circle data-slot="star-warm" data-zero="" cx={star.x} cy={star.y} r={10.5} />
              ) : warm ? (
                <circle
                  data-slot="star-warm"
                  cx={star.x}
                  cy={star.y}
                  r={warm.r}
                  fill={`url(#${uid}-warm)`}
                  style={{ opacity: warm.opacity }}
                />
              ) : null}
              <circle
                data-slot="star-halo"
                cx={star.x}
                cy={star.y}
                r={15}
                fill={`url(#${uid}-halo)`}
                style={{
                  animationDuration: `${7 + (index % 5)}s`,
                  animationDelay: `${(index % 4) * 0.4}s`,
                }}
              />
              {on ? (
                <circle
                  data-slot="star-sel"
                  cx={star.x}
                  cy={star.y}
                  r={15.5}
                  filter={`url(#${uid}-glow)`}
                />
              ) : null}
              <path
                data-slot="star-spark"
                d={sparkPath(star.x, star.y, on ? 7.6 : 5.8)}
                filter={`url(#${uid}-glow)`}
              />
              <circle data-slot="star-core" cx={star.x} cy={star.y} r={2.2} />
              <text data-slot="star-lb" x={label.x} y={label.y} textAnchor="middle">
                {row.title.split(/[ ,]/)[0]}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
