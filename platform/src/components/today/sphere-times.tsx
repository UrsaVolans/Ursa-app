// Time in the day summary: the total with a bar of light (Frosted Light) or in the engraved dial
// (Celestial Atlas), then one list of rows. The rows are spheres; a tap on the total replaces them with
// the tasks of the day, another tap returns them. A stage reached that day has its own last row.
// CSS shows one of the two instruments. Arcs and folding: lib/day-summary.ts; styles: day-summary.css.
import { type CSSProperties, type ReactNode, useId, useState } from "react";
import { Icon } from "~/components/icons/icon";
import { type DialPart, dialArcs, dialLegend } from "~/lib/day-summary";
import { fmtHours } from "~/lib/format";

const C = 90; // Centre of the 180 × 180 view box
const R = 65; // Radius of the time arcs

export type TaskDuration = { id: string; title: string; minutes: number };
export type StageRow = { id: string; title: string; project: string };

const tint = (color: string) => ({ "--c": color }) as CSSProperties;

/** SVG arc along the dial ring from `from` to `to` degrees, clockwise from the top. */
function arcPath(from: number, to: number): string {
  const pt = (deg: number) => {
    const a = ((deg - 90) * Math.PI) / 180;
    return `${(C + R * Math.cos(a)).toFixed(2)} ${(C + R * Math.sin(a)).toFixed(2)}`;
  };
  return `M${pt(from)}A${R} ${R} 0 ${to - from > 180 ? 1 : 0} 1 ${pt(to)}`;
}

/** The total answers a tap only when there are tasks to show. */
function Total({
  slot,
  open,
  onTap,
  label,
  children,
}: {
  slot: string;
  open: boolean;
  onTap: (() => void) | null;
  label?: string;
  children: ReactNode;
}) {
  if (!onTap) return <div data-slot={slot}>{children}</div>;
  return (
    <button type="button" data-slot={slot} aria-label={label} aria-expanded={open} onClick={onTap}>
      {children}
    </button>
  );
}

export function DayTimes({
  parts,
  totalMinutes,
  tasks,
  parallelMinutes,
  stages,
}: {
  parts: DialPart[];
  totalMinutes: number;
  tasks: TaskDuration[];
  /** How long two or more tasks were timed together (#618) */
  parallelMinutes: number;
  stages: StageRow[];
}) {
  const [byTask, setByTask] = useState(false);
  const arcs = dialArcs(parts);
  const total = fmtHours(totalMinutes);
  const tap = tasks.length ? () => setByTask((v) => !v) : null;

  return (
    <>
      <Total slot="sum-dial" open={byTask} onTap={tap} label={`${total} tracked`}>
        <Dial arcs={arcs} total={total} />
      </Total>
      <div data-slot="sum-main">
        <Total slot="sum-total" open={byTask} onTap={tap}>
          <b data-empty={totalMinutes ? undefined : ""}>{total}</b> tracked
        </Total>
        <div data-slot="sum-light" aria-hidden="true">
          {arcs.length ? (
            arcs.map((p) => <i key={p.id} style={{ ...tint(p.color), flexGrow: p.minutes }} />)
          ) : (
            <i data-empty="" />
          )}
        </div>
        {tasks.length || arcs.length || stages.length ? (
          <ul data-slot="sum-rows">
            {byTask ? (
              <>
                {tasks.map((t) => (
                  <li key={t.id} data-slot="sum-task">
                    <span>{t.title}</span>
                    <b>{fmtHours(t.minutes)}</b>
                  </li>
                ))}
                {parallelMinutes > 0 ? (
                  <li data-slot="sum-parallel">{fmtHours(parallelMinutes)} in parallel</li>
                ) : null}
              </>
            ) : (
              <Spheres parts={parts} />
            )}
            {stages.map((s) => (
              <li key={s.id} data-slot="sum-stage">
                <span>{s.title} finished</span>
                {s.project ? <b>{s.project}</b> : null}
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </>
  );
}

/** Spheres of the day: up to three rows, or the two largest and "N more spheres" that unfolds. */
function Spheres({ parts }: { parts: DialPart[] }) {
  const [more, setMore] = useState(false);
  const { rows, rest } = dialLegend(parts);
  const shown = rest && more ? [...rows, ...rest.parts] : rows;

  return (
    <>
      {shown.map((p) => (
        <li key={p.id} data-slot="sphere-time" style={tint(p.color)}>
          <i aria-hidden="true" />
          <span>{p.label}</span>
          <b>{fmtHours(p.minutes)}</b>
        </li>
      ))}
      {rest ? (
        <li data-slot="sum-more">
          <button type="button" aria-expanded={more} onClick={() => setMore(!more)}>
            {more ? null : (
              <em aria-hidden="true">
                {rest.parts.map((p) => (
                  <i key={p.id} style={tint(p.color)} />
                ))}
              </em>
            )}
            <span>
              {more ? "Show fewer" : `${rest.count} more spheres`}
              <Icon name={more ? "chevronUp" : "chevronDown"} size={13} stroke={1.8} />
            </span>
            {more ? null : <b>{fmtHours(rest.minutes)}</b>}
          </button>
        </li>
      ) : null}
    </>
  );
}

/** Celestial Atlas: engraved ring with an arc per sphere and the total in the centre. */
function Dial({ arcs, total }: { arcs: ReturnType<typeof dialArcs>; total: string }) {
  const id = useId();
  const empty = arcs.length ? undefined : "";
  return (
    <svg
      data-slot="dial"
      data-empty={empty}
      viewBox="0 0 180 180"
      role="img"
      aria-label={`${total} tracked`}
    >
      <defs>
        {arcs.map((a) => (
          <linearGradient key={a.id} id={`${id}${a.id}`} x2="1" y2=".6" style={tint(a.color)}>
            <stop offset="0" data-tone="deep" />
            <stop offset=".45" data-tone="light" />
            <stop offset="1" data-tone="mid" />
          </linearGradient>
        ))}
      </defs>
      <circle data-ring="face" cx={C} cy={C} r="85" />
      <circle data-ring="lip" cx={C} cy={C + 1} r="86" />
      <circle data-ring="rim" cx={C} cy={C} r="82" />
      <circle data-ring="ticks" cx={C} cy={C} r="75" />
      <circle data-ring="inner" cx={C} cy={C} r="56" />
      {arcs.length ? null : <circle data-ring="track" cx={C} cy={C} r={R} />}
      {arcs.map((a) => (
        <path key={a.id} data-ring="arc" d={arcPath(a.from, a.to)} stroke={`url(#${id}${a.id})`} />
      ))}
      {arcs.length ? <circle data-ring="start" cx={C + 3} cy={C - R} r="2.4" /> : null}
      <text data-ring="star" x={C} y="68" fontSize="18">
        ✦
      </text>
      <text data-ring="total" x={C} y="96" fontSize={total.length >= 10 ? 18 : 20.5}>
        {total}
      </text>
      <text data-ring="word" x={C} y="116" fontSize="15">
        tracked
      </text>
    </svg>
  );
}
