// Goals share on the Projects pull-down (#540, study 219): one figure, two instruments.
// Celestial Atlas draws an engraved 180° Sextant with a needle; Frosted Light a borderless
// Ice-Light Halo with a spark at the arc tip. CSS shows the instrument of the active theme
// (styles/projects-skin.css); the share comes from goalsShare in lib/projects-dash.
import { goalsShare } from "~/lib/projects-dash";

const C = 60; // Centre x of the 120-wide view box
const SY = 88; // Sextant centre y: the half circle rises from the left end to the right end
const SR = 50; // Sextant radius
const HY = 60; // Halo centre y
const HR = 44; // Halo radius

/** Point on a circle; degrees clockwise from the top. */
function at(cx: number, cy: number, r: number, deg: number) {
  const a = ((deg - 90) * Math.PI) / 180;
  return { x: cx + r * Math.cos(a), y: cy + r * Math.sin(a) };
}

function arc(cx: number, cy: number, r: number, from: number, to: number) {
  const p = at(cx, cy, r, from);
  const q = at(cx, cy, r, to);
  const large = to - from > 180 ? 1 : 0;
  return `M${p.x.toFixed(2)} ${p.y.toFixed(2)}A${r} ${r} 0 ${large} 1 ${q.x.toFixed(2)} ${q.y.toFixed(2)}`;
}

export function GoalsGauge({ goals, routine }: { goals: number; routine: number }) {
  const share = goalsShare(goals, routine);
  const f = (share ?? 0) / 100;
  const label = share == null ? "No time in this window" : `${share}% of time on goals`;
  // Sextant spans −90° … +90°; the halo starts at the top and runs clockwise
  const needle = at(C, SY, SR, -90 + 180 * f);
  const tip = at(C, HY, HR, Math.min(359.9, 360 * f));
  const ticks = Array.from({ length: 13 }, (_, i) => {
    const deg = -90 + i * 15;
    const a = at(C, SY, SR + 3, deg);
    const b = at(C, SY, SR + (i % 3 ? 6 : 9), deg);
    return `M${a.x.toFixed(2)} ${a.y.toFixed(2)}L${b.x.toFixed(2)} ${b.y.toFixed(2)}`;
  }).join("");

  return (
    <svg data-slot="goals-gauge" viewBox="0 0 120 120" role="img" aria-label={label}>
      <g data-gauge="sextant">
        <path data-g="ticks" d={ticks} />
        <path data-g="track" d={arc(C, SY, SR, -90, 90)} />
        {f > 0 ? <path data-g="arc" d={arc(C, SY, SR, -90, -90 + 180 * f)} /> : null}
        {share != null ? <circle data-g="needle" cx={needle.x} cy={needle.y} r="3" /> : null}
        <text data-g="share" x={C} y={SY - 10} fontSize="22">
          {share == null ? "—" : `${share}%`}
        </text>
        <text data-g="caption" x={C} y={SY + 6} fontSize="11">
          on goals
        </text>
      </g>
      <g data-gauge="halo">
        <circle data-g="track" cx={C} cy={HY} r={HR} />
        {f > 0 && f < 1 ? <path data-g="arc" d={arc(C, HY, HR, 0, 360 * f)} /> : null}
        {f >= 1 ? <circle data-g="arc" cx={C} cy={HY} r={HR} /> : null}
        {share != null && f > 0 ? (
          <path
            data-g="spark"
            d={`M${tip.x} ${tip.y - 6}Q${tip.x} ${tip.y} ${tip.x + 6} ${tip.y}Q${tip.x} ${tip.y} ${tip.x} ${tip.y + 6}Q${tip.x} ${tip.y} ${tip.x - 6} ${tip.y}Q${tip.x} ${tip.y} ${tip.x} ${tip.y - 6}Z`}
          />
        ) : null}
        <text data-g="share" x={C} y={HY + 4} fontSize="22">
          {share == null ? "—" : `${share}%`}
        </text>
        <text data-g="caption" x={C} y={HY + 18} fontSize="11">
          on goals
        </text>
      </g>
    </svg>
  );
}
