// Share of time that went toward goals: one figure, two instruments. Celestial Atlas has an engraved
// sextant of 180°, Frosted Light a halo of ice light with a spark at the end of the arc. CSS shows the one
// of the theme (styles/projects-dash.css); the share comes from goalsShare in lib/projects-dash.
import { goalsShare } from "~/lib/projects-dash";

const f1 = (v: number) => v.toFixed(1);

export function GoalsGauge({ goals, routine }: { goals: number; routine: number }) {
  const share = goalsShare(goals, routine);
  return (
    <div
      data-slot="goals-gauge"
      role="img"
      aria-label={share == null ? "No time in this window" : `${share}% of time on goals`}
    >
      <Sextant share={share} />
      <Halo share={share} />
    </div>
  );
}

/** Field 164 × 90: half circle around (82, 80), goals from the left, routine is the rest. */
function Sextant({ share }: { share: number | null }) {
  const [cx, cy, r, outer, inner] = [82, 80, 62, 70, 53];
  const at = (radius: number, k: number) => {
    const a = Math.PI * (1 - k);
    return `${f1(cx + radius * Math.cos(a))} ${f1(cy - radius * Math.sin(a))}`;
  };
  const half = (radius: number) => `M${at(radius, 0)}A${radius} ${radius} 0 0 1 ${at(radius, 1)}`;
  const ticks = (long: boolean) =>
    Array.from({ length: 25 }, (_, i) =>
      (i % 6 === 0) === long
        ? `M${at(outer + (long ? 4 : 2), i / 24)}L${at(outer - 3, i / 24)}`
        : "",
    ).join("");
  const k = (share ?? 0) / 100;
  const [kx, ky] = at(r, k).split(" ");
  return (
    <svg data-gauge="sextant" viewBox="0 0 164 90" aria-hidden="true">
      <defs>
        <linearGradient id="gauge-brass" x1="0" y1="0.5" x2="1" y2="0">
          <stop data-g="brass-1" offset="0" />
          <stop data-g="brass-2" offset="0.48" />
          <stop data-g="brass-3" offset="1" />
        </linearGradient>
      </defs>
      <path data-g="outer" d={half(outer)} />
      <path data-g="inner" d={half(inner)} />
      <path data-g="base" d={`M${cx - outer - 4} ${cy}H${cx + outer + 4}`} />
      <path data-g="ticks" d={ticks(false)} />
      <path data-g="ticks-long" d={ticks(true)} />
      {share == null ? (
        <path data-g="track" d={half(r)} />
      ) : (
        <>
          {k < 1 ? <path data-g="rest" d={`M${at(r, k)}A${r} ${r} 0 0 1 ${at(r, 1)}`} /> : null}
          {k > 0 ? (
            <path
              data-g="arc"
              stroke="url(#gauge-brass)"
              d={`M${at(r, 0)}A${r} ${r} 0 0 1 ${at(r, k)}`}
            />
          ) : null}
          <path data-g="needle" d={`M${cx} ${cy}L${at(r + 7, k)}`} />
          <circle data-g="knob" cx={kx} cy={ky} r="3.1" />
          <circle data-g="axis" cx={cx} cy={cy} r="2.2" />
          <text data-g="share" x={cx} y={cy - 22} fontSize="21">
            {share}%
          </text>
          <text data-g="caption" x={cx} y={cy - 8} fontSize="10.5">
            on goals
          </text>
        </>
      )}
    </svg>
  );
}

/** Field 120 × 120: goals clockwise from the top with a spark at the end, routine is a thin line. */
function Halo({ share }: { share: number | null }) {
  const [c, r, ray] = [60, 44, 6.5];
  const length = 2 * Math.PI * r;
  const goal = (length * (share ?? 0)) / 100;
  const thin = Math.max(0, length - goal - 7);
  const a = ((share ?? 0) / 100) * 2 * Math.PI - Math.PI / 2;
  const [x, y] = [c + r * Math.cos(a), c + r * Math.sin(a)];
  const ring = { cx: c, cy: c, r, transform: `rotate(-90 ${c} ${c})` };
  return (
    <svg data-gauge="halo" viewBox="0 0 120 120" aria-hidden="true">
      <defs>
        <filter id="gauge-glow" x="-35%" y="-35%" width="170%" height="170%">
          <feGaussianBlur stdDeviation="3.4" result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
        <radialGradient id="gauge-pool">
          <stop data-g="pool-1" offset="0" />
          <stop data-g="pool-2" offset="0.7" />
          <stop data-g="pool-3" offset="1" />
        </radialGradient>
        <linearGradient id="gauge-ice" x1="0" y1="0" x2="1" y2="1">
          <stop data-g="ice-1" offset="0" />
          <stop data-g="ice-2" offset="0.52" />
          <stop data-g="ice-3" offset="1" />
        </linearGradient>
      </defs>
      <circle data-g="pool" fill="url(#gauge-pool)" cx={c} cy={c} r="51" />
      <circle data-g="track" {...ring} />
      {share == null ? null : (
        <>
          {thin ? (
            <circle
              data-g="rest"
              {...ring}
              strokeDasharray={`${f1(thin)} ${f1(length)}`}
              strokeDashoffset={f1(-goal - 3.5)}
            />
          ) : null}
          {goal ? (
            <>
              <circle
                data-g="arc"
                {...ring}
                stroke="url(#gauge-ice)"
                filter="url(#gauge-glow)"
                strokeDasharray={`${f1(goal)} ${f1(length)}`}
              />
              <circle data-g="spark" filter="url(#gauge-glow)" cx={f1(x)} cy={f1(y)} r="2.6" />
              <path
                data-g="spark"
                filter="url(#gauge-glow)"
                d={[
                  [0, -ray],
                  [ray, 0],
                  [0, ray],
                  [-ray, 0],
                  [0, -ray],
                ]
                  .map(
                    ([dx, dy], i) =>
                      `${i ? `Q${f1(x)} ${f1(y)} ` : "M"}${f1(x + dx!)} ${f1(y + dy!)}`,
                  )
                  .join("")}
              />
            </>
          ) : null}
          <text data-g="share" x={c} y={c + 3} fontSize="24">
            {share}%
          </text>
          <text data-g="caption" x={c} y={c + 18} fontSize="10.5">
            on goals
          </text>
        </>
      )}
    </svg>
  );
}
