// Spheres pull-down (#444): Stars on a frosted sky tile, with gentle insight tiles (the wheel was removed, #503).
// The period navigator lives in the sky header (sphere-horizon) so it stays usable when this is closed.
import { useState } from "react";
import type { BalanceData } from "~/lib/balance";
import type { Day } from "~/lib/dates";
import { fmtMin } from "~/lib/format";
import { lastActiveDay, rhythmPhrase, type PeriodKind, type WheelRow } from "~/lib/sphere-wheel";
import { Constellation } from "./sphere-constellation";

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

  return (
    <section data-slot="sphere-dash" aria-label="Sphere balance">
      <div data-slot="sum-tile" className="wide">
        <Constellation
          rows={rows}
          previous={previous}
          totalDays={totalDays}
          sel={sel}
          onPick={pick}
        />
        <p data-slot="wheel-note">
          Quiet spheres rest near the center. The ones you touched drift outward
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
