// Day-summary time dial (#538, study 210): time by sphere as arcs on an engraved ring, the total
// in the centre (the caption "tracked" is in the label: too small to read at this size), and a one-column legend (top two plus "N more spheres" from four up).
// Arc geometry and legend folding live in lib/day-summary.ts; styles in styles/today-skin.css.
import { useState } from "react";
import { Icon } from "~/components/icons/icon";
import { type DialPart, dialArcs, dialLegend } from "~/lib/day-summary";
import { fmtMin } from "~/lib/format";

const C = 60; // Centre of the 120 × 120 view box
const R = 46; // Radius of the time arcs

/** SVG arc along the dial ring from `from` to `to` degrees, clockwise from the top. */
function arcPath(from: number, to: number): string {
  const pt = (deg: number) => {
    const a = ((deg - 90) * Math.PI) / 180;
    return `${(C + R * Math.cos(a)).toFixed(2)} ${(C + R * Math.sin(a)).toFixed(2)}`;
  };
  // A full circle cannot be one arc: draw it as two halves
  if (to - from >= 359.99) return `M${pt(0)}A${R} ${R} 0 1 1 ${pt(180)}A${R} ${R} 0 1 1 ${pt(360)}`;
  return `M${pt(from)}A${R} ${R} 0 ${to - from > 180 ? 1 : 0} 1 ${pt(to)}`;
}

function Row({ part }: { part: DialPart }) {
  return (
    <li data-slot="dial-row">
      <i aria-hidden="true" style={{ color: part.color }}>
        ✦
      </i>
      <span>{part.label}</span>
      <b>{fmtMin(part.minutes)}</b>
    </li>
  );
}

export function TimeDial({ parts }: { parts: DialPart[] }) {
  const [more, setMore] = useState(false);
  const arcs = dialArcs(parts);
  const total = parts.reduce((sum, p) => sum + p.minutes, 0);
  const { rows, rest } = dialLegend(parts);

  return (
    <div data-slot="time-dial">
      <svg
        data-slot="dial"
        viewBox="0 0 120 120"
        role="img"
        aria-label={`Time spent today: ${fmtMin(total)} tracked`}
      >
        <circle data-ring="ticks" cx={C} cy={C} r="56" />
        <circle data-ring="rim" cx={C} cy={C} r="52" />
        <circle data-ring="track" cx={C} cy={C} r={R} />
        {arcs.map((a) => (
          <path key={a.id} data-ring="arc" d={arcPath(a.from, a.to)} style={{ stroke: a.color }} />
        ))}
        <text data-ring="star" x={C} y="42" fontSize="12">
          ✦
        </text>
        <text data-ring="total" x={C} y="70" fontSize="26">
          {fmtMin(total)}
        </text>
      </svg>
      {rows.length ? (
        <ul data-slot="dial-legend">
          {rows.map((p) => (
            <Row key={p.id} part={p} />
          ))}
          {rest && !more ? (
            <li data-slot="dial-row" data-more="">
              <button type="button" aria-expanded={false} onClick={() => setMore(true)}>
                <i aria-hidden="true">
                  {rest.parts.slice(0, 3).map((p) => (
                    <span key={p.id} style={{ color: p.color }}>
                      ✦
                    </span>
                  ))}
                </i>
                <span>
                  {rest.count} more spheres
                  <Icon name="chevronDown" size={14} />
                </span>
                <b>{fmtMin(rest.minutes)}</b>
              </button>
            </li>
          ) : null}
          {rest && more ? rest.parts.map((p) => <Row key={p.id} part={p} />) : null}
        </ul>
      ) : (
        <span data-slot="dial-empty">No time logged yet</span>
      )}
    </div>
  );
}
