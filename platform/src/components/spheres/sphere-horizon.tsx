// Closed-panel horizon for Spheres (#444): period navigator and multi-color time hairline,
// visible while the pull-down is shut so the sky matches the Projects resting height.
import { useMemo, useState } from "react";
import { Segmented } from "~/components/ui/segmented";
import type { Row } from "~/data/collections";
import { useBalanceData } from "~/data/sphere-activity";
import { addDays, diffDays, today, type Day } from "~/lib/dates";
import { fmtMin } from "~/lib/format";
import { liveSpheres } from "~/lib/spheres";
import {
  periodContaining,
  periodLabel,
  shiftPeriod,
  sphereListLines,
  activityBands,
  wheelRows,
  type PeriodKind,
  type ActivityBand,
} from "~/lib/sphere-wheel";

const KINDS: { value: PeriodKind; label: string }[] = [
  { value: "week", label: "Week" },
  { value: "month", label: "Month" },
];

export function useSphereSky(spheres: Row<"spheres">[]) {
  const now = today();
  const [kind, setKindState] = useState<PeriodKind>("week");
  const [cursor, setCursor] = useState<Day>(now);
  const range = periodContaining(kind, cursor);
  const previousRange = shiftPeriod(kind, range.from, -1);
  const canNext = shiftPeriod(kind, range.from, 1).from <= now;
  const data = useBalanceData(addDays(range.from, -366), range.to);
  const live = useMemo(
    () =>
      liveSpheres(spheres).map((s) => ({
        id: s.id,
        title: s.title || "Untitled",
        color: s.color,
      })),
    [spheres],
  );
  const rows = useMemo(
    () => wheelRows(live, range.from, range.to, data),
    [live, range.from, range.to, data],
  );
  const previous = useMemo(
    () => wheelRows(live, previousRange.from, previousRange.to, data),
    [live, previousRange.from, previousRange.to, data],
  );
  const minutes = rows.reduce((sum, row) => sum + row.minutes, 0);
  const bands = useMemo(() => activityBands(rows), [rows]);
  const lines = useMemo(
    () =>
      sphereListLines(
        live.map((sphere) => sphere.id),
        range.from,
        range.to,
        data,
      ),
    [live, range.from, range.to, data],
  );

  const setKind = (next: PeriodKind) => {
    setKindState(next);
    setCursor((current) => {
      const bounds = periodContaining(kind, current);
      return bounds.from <= now && now <= bounds.to ? now : current;
    });
  };

  const shift = (dir: -1 | 1) => {
    const next = shiftPeriod(kind, range.from, dir);
    if (dir > 0 && next.from > now) return;
    setCursor(next.from);
  };

  return {
    kind,
    setKind,
    range,
    label: periodLabel(range.from, range.to),
    canNext,
    shift,
    rows,
    previous,
    lines,
    minutes,
    totalDays: diffDays(range.from, range.to) + 1,
    bands,
    data,
    today: now,
  };
}

export function SphereHorizon({
  kind,
  label,
  canNext,
  minutes,
  bands,
  onKind,
  onShift,
}: {
  kind: PeriodKind;
  label: string;
  canNext: boolean;
  minutes: number;
  bands: ActivityBand[];
  onKind: (kind: PeriodKind) => void;
  onShift: (dir: -1 | 1) => void;
}) {
  const hairline =
    bands.length > 0
      ? `Activity in this period: ${bands.map((band) => band.title).join(", ")}`
      : "No sphere activity in this period";
  return (
    <div data-slot="sphere-horizon">
      <div data-slot="sphere-period">
        <div data-slot="sphere-nav">
          <button type="button" aria-label="Previous period" onClick={() => onShift(-1)}>
            ‹
          </button>
          <span data-slot="sphere-range" aria-live="polite">
            {label}
          </span>
          <button
            type="button"
            aria-label="Next period"
            disabled={!canNext}
            onClick={() => onShift(1)}
          >
            ›
          </button>
        </div>
        <Segmented label="Period" options={KINDS} value={kind} onChange={onKind} />
        <span data-slot="sphere-total">{fmtMin(minutes)}</span>
      </div>
      <div data-slot="sphere-hairline" role="img" aria-label={hairline}>
        {bands.map((band) => (
          <i key={band.id} style={{ flexGrow: band.weight, background: band.color }} />
        ))}
      </div>
    </div>
  );
}
