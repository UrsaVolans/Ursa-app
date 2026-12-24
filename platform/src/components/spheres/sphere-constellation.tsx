// The map of Spheres (docs/design-reference.md, "Stars summary"): every sphere keeps its own direction,
// the distance from the centre is the number of active days, the warm glow is the feeling. Both themes
// lie in one drawing with the same stars: a light veil in Frosted Light, a star chart in Celestial
// Atlas; the other one is hidden by [data-theme-name]. Colors: styles/spheres-skin.css.
import {
  type CSSProperties,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { warmGlow } from "~/lib/sphere-feeling";
import {
  activeDaysLabel,
  chartUnit,
  STAR_CENTER,
  STAR_RADIUS,
  starAt,
  starOutline,
  starPoints,
  starVeil,
  type StarPoint,
  type WheelRow,
} from "~/lib/sphere-wheel";

const GLIDE_MS = 320;
const VIEW = "-75 -46 350 292";
const LABEL_R = STAR_RADIUS + 26;
const HIT_MAX = 24;
const C = STAR_CENTER;

/** 36 ticks on the outer ring of the chart, every third one longer. */
function ticks(major: boolean): string {
  return Array.from({ length: 36 }, (_, i) => {
    if ((i % 3 === 0) !== major) return "";
    const p = starAt("", (i * Math.PI) / 18, STAR_RADIUS - 2);
    const q = starAt("", (i * Math.PI) / 18, STAR_RADIUS + (major ? 5 : 2.5));
    return `M${p.x} ${p.y}L${q.x} ${q.y}`;
  }).join("");
}
const TICKS_MAJOR = ticks(true);
const TICKS_MINOR = ticks(false);

/** Star of four rays with concave sides. */
function sparkPath(x: number, y: number, r: number): string {
  const q = `Q${x} ${y}`;
  return `M${x} ${y - r}${q} ${x + r} ${y}${q} ${x} ${y + r}${q} ${x - r} ${y}${q} ${x} ${y - r}Z`;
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

/** Stars glide to their new places when the period changes. */
function useGlide(targets: readonly StarPoint[], reduced: boolean) {
  const key = targets.map((p) => `${p.id}:${p.a.toFixed(3)}:${p.r.toFixed(2)}`).join("|");
  const [stars, setStars] = useState(targets);
  const [settled, setSettled] = useState(false);
  const targetsRef = useRef(targets);
  const drawn = useRef(targets);

  useLayoutEffect(() => {
    targetsRef.current = targets;
  });

  useEffect(() => {
    const to = targetsRef.current;
    const from = drawn.current;
    const show = (next: readonly StarPoint[]) => {
      drawn.current = next;
      setStars(next);
    };
    const still = to.every((p) => from.some((s) => s.id === p.id && Math.abs(s.r - p.r) < 0.01));
    if (reduced || still) {
      show(to);
      setSettled(true);
      return;
    }
    setSettled(false);
    const start = performance.now();
    let raf = 0;
    const step = (now: number) => {
      const u = Math.min(1, Math.max(0, now - start) / GLIDE_MS);
      const e = 1 - (1 - u) ** 3;
      show(
        to.map((p) => {
          const was = from.find((s) => s.id === p.id)?.r ?? p.r;
          return starAt(p.id, p.a, was + (p.r - was) * e);
        }),
      );
      if (u < 1) raf = requestAnimationFrame(step);
      else setSettled(true);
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
    x: chartUnit(C + c * (LABEL_R + (Math.abs(c) > 0.5 ? 14 : 0))),
    y: chartUnit(C + s * LABEL_R + (s > 0.5 ? 5 : s < -0.5 ? -2 : 4)),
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
  feelings: ReadonlyMap<string, number>;
  onPick: (id: string) => void;
}) {
  const reduced = useReducedMotion();
  const uid = useId().replace(/:/g, "");
  const { stars, settled } = useGlide(starPoints(rows, totalDays), reduced);
  const rowOf = new Map(rows.map((row) => [row.id, row]));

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
          <radialGradient id={`${uid}-fill`} cx="44%" cy="38%" r="68%">
            <stop data-slot="veil-stop" data-n="1" offset="0%" />
            <stop data-slot="veil-stop" data-n="2" offset="56%" />
            <stop data-slot="veil-stop" data-n="3" offset="100%" />
          </radialGradient>
          <radialGradient id={`${uid}-cool`}>
            <stop data-slot="cool-stop" offset="0%" />
            <stop data-slot="cool-stop" offset="100%" stopOpacity="0" />
          </radialGradient>
          {(["frosted", "atlas"] as const).map((theme) => (
            <radialGradient key={theme} id={`${uid}-warm-${theme}`}>
              <stop data-slot="warm-stop" offset="0%" />
              <stop data-slot="warm-stop" data-n="2" offset={theme === "atlas" ? "52%" : "48%"} />
              <stop data-slot="warm-stop" data-n="3" offset="100%" />
            </radialGradient>
          ))}
        </defs>

        <g aria-hidden="true" data-theme-name="frosted">
          <circle data-slot="star-disc" cx={C} cy={C} r={STAR_RADIUS + 6} />
          <path
            data-slot="star-veil"
            d={starVeil(stars.map((s) => starAt(s.id, s.a, s.r + 12)))}
            filter={`url(#${uid}-blur)`}
          />
          <path
            data-slot="star-curve"
            d={starVeil(stars)}
            fill={`url(#${uid}-fill)`}
            strokeWidth={1.25}
            filter={`url(#${uid}-glow)`}
          />
        </g>
        <g aria-hidden="true" data-theme-name="atlas">
          <circle data-slot="star-ring" cx={C} cy={C} r={34} strokeWidth={0.7} />
          <circle
            data-slot="star-ring"
            cx={C}
            cy={C}
            r={66}
            strokeWidth={0.7}
            strokeDasharray="2 4"
          />
          <circle
            data-slot="star-ring"
            data-outer=""
            cx={C}
            cy={C}
            r={STAR_RADIUS}
            strokeWidth={0.9}
          />
          <path data-slot="star-ticks" d={TICKS_MINOR} strokeWidth={0.55} />
          <path data-slot="star-ticks" data-major="" d={TICKS_MAJOR} strokeWidth={0.9} />
          {stars.map((star) => {
            const end = starAt(star.id, star.a, STAR_RADIUS);
            return (
              <line
                key={star.id}
                data-slot="star-guide"
                x1={C}
                y1={C}
                x2={end.x}
                y2={end.y}
                strokeWidth={0.7}
              />
            );
          })}
          <path data-slot="star-outline" d={starOutline(stars)} strokeWidth={1.05} />
        </g>
        <circle aria-hidden="true" data-slot="star-pole" cx={C} cy={C} r={2.2} />

        {stars.map((star) => {
          const row = rowOf.get(star.id);
          if (!row) return null;
          const on = star.id === sel;
          const label = labelAt(star.a);
          const feeling = feelings.get(star.id);
          const days = activeDaysLabel(row.active.length);
          const at = { cx: star.x, cy: star.y };
          const glow = (theme: "frosted" | "atlas") => {
            const warm = feeling == null ? null : warmGlow(feeling, theme);
            return warm ? (
              <circle
                data-slot="star-warm"
                {...at}
                r={warm.r}
                fill={`url(#${uid}-warm-${theme})`}
                opacity={warm.opacity}
              />
            ) : null;
          };
          const zero =
            feeling === 0 ? (
              <circle data-slot="star-zero" {...at} r={10.5} strokeWidth={1.5} />
            ) : null;
          return (
            <g
              key={star.id}
              data-slot="star"
              data-on={on ? "" : undefined}
              data-quiet={row.active.length === 0 ? "" : undefined}
              data-rated={feeling ? "" : undefined}
              style={{ "--c": row.color } as CSSProperties}
              role="button"
              tabIndex={0}
              aria-label={`${row.title}: ${days}${feeling == null ? "" : `, felt ${feeling} of 10`}`}
              aria-pressed={on}
              onClick={() => onPick(star.id)}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  onPick(star.id);
                }
              }}
            >
              <circle data-slot="star-hit" {...at} r={hitRadius(star, stars)} />
              <circle data-slot="star-hit" cx={label.x} cy={label.y - 4} r={HIT_MAX - 2} />
              <g data-theme-name="frosted">
                {glow("frosted")}
                {feeling == null ? (
                  <circle
                    data-slot="star-cool"
                    {...at}
                    r={15}
                    fill={`url(#${uid}-cool)`}
                    opacity={0.75}
                  />
                ) : null}
                {zero}
                {on ? (
                  <circle
                    data-slot="star-sel"
                    {...at}
                    r={16}
                    strokeWidth={1.15}
                    filter={`url(#${uid}-glow)`}
                  />
                ) : null}
                <path
                  data-slot="star-spark"
                  d={sparkPath(star.x, star.y, on ? 7.4 : 5.6)}
                  filter={`url(#${uid}-glow)`}
                />
                <circle data-slot="star-core" {...at} r={2.2} />
              </g>
              <g data-theme-name="atlas">
                {glow("atlas")}
                {zero}
                {on ? <circle data-slot="star-sel" {...at} r={15.5} strokeWidth={1.1} /> : null}
                <path
                  data-slot="star-spark"
                  d={sparkPath(star.x, star.y, on ? 8.2 : 6.8)}
                  strokeWidth={0.45}
                />
                <circle data-slot="star-core" {...at} r={1.8} />
              </g>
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
