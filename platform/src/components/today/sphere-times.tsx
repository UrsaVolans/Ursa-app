// Time by sphere in the day summary (#537): the total with a bar of light (Frosted Light), the
// engraved dial (Celestial Atlas) and the list of spheres shared by both. CSS shows one of the first two.
// Arc geometry and list folding live in lib/day-summary.ts; styles in styles/day-summary.css.
import { type CSSProperties, useState } from "react";
import { Icon } from "~/components/icons/icon";
import { type DialPart, dialArcs, dialLegend } from "~/lib/day-summary";
import { fmtMin } from "~/lib/format";

const C = 90; // Centre of the 180 × 180 view box
const R = 65; // Radius of the time arcs

export type TaskDuration = { id: string; title: string; minutes: number };

const sumMinutes = (parts: readonly DialPart[]) => parts.reduce((sum, p) => sum + p.minutes, 0);
const tint = (color: string) => ({ "--c": color }) as CSSProperties;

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

/** Frosted Light: "1 h 15 min tracked" (tap to expand per-task durations, study 147 B) and bar of light. */
export function TimeTotal({
  parts,
  totalMinutes,
  taskDurations = [],
  parallelMinutes = 0,
  hasFacts = false,
}: {
  parts: DialPart[];
  totalMinutes?: number;
  taskDurations?: TaskDuration[];
  /** How long two or more tasks were timed together (#618) */
  parallelMinutes?: number;
  hasFacts?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const arcs = dialArcs(parts);
  const mins = totalMinutes ?? sumMinutes(parts);
  const canExpand = taskDurations.length > 0;
  return (
    <div data-slot="sum-total">
      {canExpand ? (
        <button
          type="button"
          data-slot="sum-total-btn"
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
        >
          <b>{fmtMin(mins)}</b> tracked
          <Icon name="chevronDown" size={14} className={open ? "rotate-180" : undefined} />
        </button>
      ) : (
        <p>
          <b>{fmtMin(mins)}</b> tracked
        </p>
      )}
      <div data-slot="sum-light" aria-hidden="true">
        {arcs.length ? (
          arcs.map((p) => <i key={p.id} style={{ ...tint(p.color), flexGrow: p.minutes }} />)
        ) : (
          <i data-empty="" />
        )}
      </div>
      {open && canExpand ? (
        <ul data-slot="sum-task-times">
          {taskDurations.map((t) => (
            <li key={t.id}>
              <span>{t.title}</span>
              <b>{fmtMin(t.minutes)}</b>
            </li>
          ))}
          {parallelMinutes > 0 ? (
            <li data-slot="sum-parallel">{fmtMin(parallelMinutes)} in parallel</li>
          ) : null}
        </ul>
      ) : null}
      {!arcs.length && !hasFacts ? <small data-slot="sum-quiet">No time logged yet</small> : null}
    </div>
  );
}

/** Celestial Atlas: engraved ring with an arc per sphere and the total in the centre. */
export function TimeDial({ parts, totalMinutes }: { parts: DialPart[]; totalMinutes?: number }) {
  const total = fmtMin(totalMinutes ?? sumMinutes(parts));
  return (
    <svg data-slot="dial" viewBox="0 0 180 180" role="img" aria-label={`${total} tracked`}>
      <circle data-ring="face" cx={C} cy={C} r="85" />
      <circle data-ring="rim" cx={C} cy={C} r="82" />
      <circle data-ring="ticks" cx={C} cy={C} r="75" />
      <circle data-ring="track" cx={C} cy={C} r={R} />
      <circle data-ring="rim" cx={C} cy={C} r="56" />
      {dialArcs(parts).map((a) => (
        <path key={a.id} data-ring="arc" d={arcPath(a.from, a.to)} style={{ stroke: a.color }} />
      ))}
      <text data-ring="star" x={C} y="68" fontSize="18">
        ✦
      </text>
      <text data-ring="total" x={C} y="96" fontSize={total.length >= 10 ? 18 : 20.5}>
        {total}
      </text>
      <text x={C} y="116" fontSize="15">
        tracked
      </text>
    </svg>
  );
}

/** Spheres of the day: up to three rows, or the two largest and "N more spheres" that unfolds. */
export function SphereTimes({ parts }: { parts: DialPart[] }) {
  const [more, setMore] = useState(false);
  const { rows, rest } = dialLegend(parts);
  if (!rows.length) return null;
  const shown = rest && more ? [...rows, ...rest.parts] : rows;

  return (
    <ul data-slot="sphere-times">
      {shown.map((p) => (
        <li key={p.id} data-slot="sphere-time" style={tint(p.color)}>
          <i aria-hidden="true" />
          <span>{p.label}</span>
          <b>{fmtMin(p.minutes)}</b>
        </li>
      ))}
      {rest ? (
        <li data-slot="sphere-more">
          <button type="button" aria-expanded={more} onClick={() => setMore(!more)}>
            {more ? null : (
              <em aria-hidden="true">
                {rest.parts.slice(0, 5).map((p) => (
                  <i key={p.id} style={tint(p.color)} />
                ))}
              </em>
            )}
            <span>
              {more ? "Show fewer" : `${rest.count} more spheres`}
              <Icon name="chevronDown" size={14} className={more ? "rotate-180" : undefined} />
            </span>
            {more ? null : <b>{fmtMin(rest.minutes)}</b>}
          </button>
        </li>
      ) : null}
    </ul>
  );
}
