// Stars summary of Spheres (#444, #568): the constellation fills the screen between the header and the
// handle above the bottom bar; under it, the active days of the selected sphere. No tiles.
import { useState } from "react";
import { addDays, type Day, diffDays } from "~/lib/dates";
import { activeDaysLabel, brightestRow, type WheelRow } from "~/lib/sphere-wheel";
import { Constellation } from "./sphere-constellation";

export function SphereDash({ rows, from, to }: { rows: WheelRow[]; from: Day; to: Day }) {
  const [sel, setSel] = useState<string | null>(null);
  // Until a star is tapped, the brightest sphere of the period is shown
  const picked = rows.find((row) => row.id === sel) ?? brightestRow(rows);
  if (!picked) return null;
  const days = Array.from({ length: diffDays(from, to) + 1 }, (_, i) => addDays(from, i));

  return (
    <section data-slot="sphere-dash" aria-label="Sphere balance">
      <Constellation rows={rows} totalDays={days.length} sel={picked.id} onPick={setSel} />
      <p data-slot="star-legend">Distance · active days</p>
      <div data-slot="star-detail" style={{ ["--c" as string]: picked.color }}>
        <h2>{picked.title}</h2>
        <span data-slot="star-days">{activeDaysLabel(picked.active.length)}</span>
        <DayMarks days={days} active={picked.active} />
      </div>
    </section>
  );
}

/** One mark per day: weekday letters for a week, the date of every seventh day for a month. */
function DayMarks({ days, active }: { days: Day[]; active: readonly Day[] }) {
  const week = days.length === 7;
  const on = new Set(active);
  const caption = (i: number) => {
    if (week) return "MTWTFSS"[i];
    return i % 7 === 0 ? String(i + 1) : "";
  };
  const dates = active.map((day) => Number(day.slice(8))).join(", ");
  return (
    <div
      data-slot="star-marks"
      data-kind={week ? "week" : "month"}
      role="img"
      aria-label={dates ? `Active on: ${dates}` : "No active days"}
    >
      {days.map((day, i) => (
        <span key={day} data-on={on.has(day) ? "" : undefined}>
          <em>{caption(i)}</em>
          <i />
        </span>
      ))}
    </div>
  );
}
