// Head of Spheres: the period beside the title and the activity hairline under it. Both stay in
// place while the summary is open.
import { useMemo, useState } from "react";
import type { Row } from "~/data/collections";
import { useBalanceData } from "~/data/sphere-activity";
import { today, type Day } from "~/lib/dates";
import { liveSpheres } from "~/lib/spheres";
import {
  periodContaining,
  periodLabel,
  shiftPeriod,
  activityBands,
  wheelRows,
  type PeriodKind,
  type ActivityBand,
} from "~/lib/sphere-wheel";

export function useSphereSky(spheres: Row<"spheres">[]) {
  const now = today();
  const [kind, setKindState] = useState<PeriodKind>("week");
  const [cursor, setCursor] = useState<Day>(now);
  const range = periodContaining(kind, cursor);
  const canNext = shiftPeriod(kind, range.from, 1).from <= now;
  const data = useBalanceData(range.from, range.to);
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
  const bands = useMemo(() => activityBands(rows), [rows]);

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
    label: periodLabel(kind, range.from, range.to, now),
    canNext,
    shift,
    rows,
    bands,
  };
}

/** ‹ 14–20 Dec ›. Tapping the range switches between the week and its month. */
export function SpherePeriod({
  kind,
  label,
  canNext,
  onKind,
  onShift,
}: {
  kind: PeriodKind;
  label: string;
  canNext: boolean;
  onKind: (kind: PeriodKind) => void;
  onShift: (dir: -1 | 1) => void;
}) {
  const week = kind === "week";
  return (
    <div data-slot="sphere-period" role="group" aria-label="Period">
      <button
        type="button"
        aria-label={week ? "Previous week" : "Previous month"}
        onClick={() => onShift(-1)}
      >
        ‹
      </button>
      <button
        type="button"
        data-slot="sphere-range"
        aria-label={`${label}. ${week ? "Show month" : "Show week"}`}
        onClick={() => onKind(week ? "month" : "week")}
      >
        <span aria-live="polite">{label}</span>
      </button>
      <button
        type="button"
        aria-label={week ? "Next week" : "Next month"}
        disabled={!canNext}
        onClick={() => onShift(1)}
      >
        ›
      </button>
    </div>
  );
}

export function SphereHairline({ bands }: { bands: ActivityBand[] }) {
  const label =
    bands.length > 0
      ? `Activity in this period: ${bands.map((band) => band.title).join(", ")}`
      : "No sphere activity in this period";
  return (
    <div data-slot="sphere-hairline" role="img" aria-label={label}>
      {bands.map((band) => (
        <i key={band.id} style={{ flexGrow: band.weight, color: band.color }} />
      ))}
    </div>
  );
}
