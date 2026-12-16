// Spheres pull-down (#444): Wheel / Stars on frosted sky tiles, with gentle insight tiles.
// The period navigator lives in the sky header (sphere-horizon) so it stays usable when this is closed.
import { useState } from "react";
import { useVariant } from "~/components/settings/use-variant";
import { Segmented } from "~/components/ui/segmented";
import type { BalanceData } from "~/lib/balance";
import type { Day } from "~/lib/dates";
import { fmtMin } from "~/lib/format";
import {
  arcPath,
  lastActiveDay,
  rhythmPhrase,
  sectorPath,
  wheelAverage,
  type PeriodKind,
  type WheelRow,
} from "~/lib/sphere-wheel";
import { VARIANTS } from "~/lib/variants";
import { Constellation } from "./sphere-constellation";

const R0 = 34;
const R1 = 96;

const BALANCE_VIEW_LABELS: Record<
  (typeof VARIANTS)["spheresView"]["options"][number]["value"],
  string
> = {
  wheel: "Wheel",
  stars: "Stars",
};

export function SphereDash({
  rows,
  previous,
  totalDays,
  periodFrom,
  today,
  data,
  kind,
}: {
  rows: WheelRow[];
  previous: WheelRow[];
  totalDays: number;
  periodFrom: Day;
  today: Day;
  data: BalanceData;
  kind: PeriodKind;
}) {
  const [view, setView] = useVariant("spheresView");
  const periodKey = `${kind}:${periodFrom}`;
  const [seenPeriod, setSeenPeriod] = useState(periodKey);
  const [sel, setSel] = useState<string | null>(null);
  if (seenPeriod !== periodKey) {
    setSeenPeriod(periodKey);
    setSel(null);
  }

  if (!rows.length) return null;
  const ranked = [...rows].sort(
    (a, b) => b.days - a.days || b.minutes - a.minutes || b.count - a.count,
  );
  const bright = ranked[0]!;
  const quiet = ranked[ranked.length - 1]!;
  const picked = rows.find((row) => row.id === sel) ?? null;
  const phrase = (row: WheelRow) => {
    const last = row.days > 0 ? null : lastActiveDay(row.id, periodFrom, data);
    return rhythmPhrase(row.days, totalDays, last, today);
  };
  const pick = (id: string) => setSel((current) => (current === id ? null : id));
  const noun = kind === "week" ? "week" : "month";

  return (
    <section data-slot="sphere-dash" aria-label="Sphere balance">
      <Segmented
        label="Balance view"
        options={VARIANTS.spheresView.options.map((option) => ({
          value: option.value,
          label: BALANCE_VIEW_LABELS[option.value],
        }))}
        value={view}
        onChange={setView}
      />
      <div data-slot="sum-tile" className="wide" data-view={view}>
        {view === "wheel" ? (
          <Wheel rows={rows} totalDays={totalDays} sel={sel} onPick={pick} />
        ) : (
          <Constellation
            rows={rows}
            previous={previous}
            totalDays={totalDays}
            sel={sel}
            onPick={pick}
          />
        )}
        <p data-slot="wheel-note">
          {view === "wheel"
            ? `Each sector is how many days in the ${noun} you touched the sphere: a task, a habit, or 15 minutes`
            : "Quiet spheres rest near the center. The ones you touched drift outward"}
        </p>
      </div>
      <div data-slot="insight-stack">
        <div data-slot="insight-layer" data-hidden={picked ? "" : undefined}>
          <div data-slot="sum-grid">
            <Insight heading="Brightest" row={bright} text={phrase(bright)} />
            {quiet.id !== bright.id ? (
              <Insight heading="Quietest" row={quiet} text={phrase(quiet)} />
            ) : null}
          </div>
        </div>
        <div data-slot="insight-layer" data-hidden={picked ? undefined : ""}>
          <div data-slot="sum-tile">
            {picked ? (
              <>
                <b data-slot="wheel-name">
                  <i style={{ background: picked.color }} />
                  {picked.title}
                </b>
                <p data-slot="wheel-picked">
                  {picked.title}: {picked.days} of {totalDays} days · {fmtMin(picked.minutes)}
                </p>
                {picked.days === 0 ? <span>{phrase(picked)}</span> : null}
              </>
            ) : null}
          </div>
        </div>
      </div>
    </section>
  );
}

function Insight({ heading, row, text }: { heading: string; row: WheelRow; text: string }) {
  const detail = row.minutes > 0 ? `${text} · ${fmtMin(row.minutes)}` : text;
  return (
    <div data-slot="sum-tile">
      <h3>{heading}</h3>
      <b data-slot="wheel-name">
        <i style={{ background: row.color }} />
        {row.title}
      </b>
      <span>{detail}</span>
    </div>
  );
}

function Wheel({
  rows,
  totalDays,
  sel,
  onPick,
}: {
  rows: WheelRow[];
  totalDays: number;
  sel: string | null;
  onPick: (id: string) => void;
}) {
  const n = rows.length;
  const st = (2 * Math.PI) / n;
  const gap = n > 1 ? 0.03 : 0;
  const picked = rows.find((row) => row.id === sel);
  const span = Math.max(1, totalDays);
  return (
    <div data-slot="wheel" className={sel ? "has" : undefined}>
      <svg viewBox="0 0 200 200" role="img" aria-label="Sphere balance wheel">
        {[0.25, 0.5, 0.75, 1].map((fraction) => (
          <circle
            key={fraction}
            data-slot="wheel-grid"
            cx="100"
            cy="100"
            r={R0 + (R1 - R0) * fraction}
          />
        ))}
        {rows.map((row, index) => {
          const a0 = index * st + gap;
          const a1 = (index + 1) * st - gap;
          const rr = R0 + ((R1 - R0) * row.days) / span;
          const on = row.id === sel;
          return (
            <g key={row.id} style={{ ["--c" as string]: row.color }}>
              <path data-slot="wheel-bg" d={sectorPath(100, R0, R1, a0, a1)} />
              {row.days ? (
                <path
                  data-slot="wheel-sec"
                  data-on={on ? "" : undefined}
                  d={sectorPath(100, R0, rr, a0, a1)}
                />
              ) : null}
              {row.days ? <path data-slot="wheel-arc" d={arcPath(100, rr, a0, a1)} /> : null}
              <path
                data-slot="wheel-hit"
                d={sectorPath(100, R0, R1, a0, a1)}
                role="button"
                tabIndex={0}
                aria-label={`${row.title}: ${row.days} of ${span} days`}
                aria-pressed={on}
                onClick={() => onPick(row.id)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    onPick(row.id);
                  }
                }}
              />
            </g>
          );
        })}
      </svg>
      <div data-slot="wheel-core" aria-hidden="true">
        <b>{picked ? picked.days : wheelAverage(rows)}</b>
        <span>{picked ? `${picked.title.split(/[ ,]/)[0]} · of ${span}` : "days on average"}</span>
      </div>
    </div>
  );
}
