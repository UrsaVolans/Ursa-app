// Stars summary of Spheres (#444, #568, #155, #545): the constellation fills the screen between
// the header and the handle above the bottom bar; under it, the selected sphere shows its active
// days, optional period note, and 0–10 feeling rating (driving the warm glow on Stars).
import { useMemo, useState } from "react";
import { useCollection, useRecords } from "~/data/use-data";
import { addDays, type Day, diffDays } from "~/lib/dates";
import {
  FEELING_STOPS,
  latestRatingInPeriod,
  periodNoteFor,
  ratingDayForPeriod,
  ratingsInPeriod,
  spherePeriodKey,
  spherePeriodNoteId,
  sphereRatingId,
} from "~/lib/sphere-feeling";
import {
  activeDaysLabel,
  brightestRow,
  constellationScaleDays,
  type WheelRow,
} from "~/lib/sphere-wheel";
import { Constellation } from "./sphere-constellation";

export function SphereDash({ rows, from, to }: { rows: WheelRow[]; from: Day; to: Day }) {
  const [sel, setSel] = useState<string | null>(null);
  const ratings = useCollection("sphereRatings").data ?? [];
  const periodNotes = useCollection("spherePeriodNotes").data ?? [];
  const ratingRec = useRecords("sphereRatings");
  const noteRec = useRecords("spherePeriodNotes");

  const feelings = useMemo(() => {
    const map = new Map<string, number>();
    for (const row of rows) {
      const latest = latestRatingInPeriod(ratings, row.id, from, to);
      if (latest) map.set(row.id, latest.value);
    }
    return map;
  }, [rows, ratings, from, to]);

  // Until a star is tapped, the brightest sphere of the period is shown
  const picked = rows.find((row) => row.id === sel) ?? brightestRow(rows);
  if (!picked) return null;
  const days = Array.from({ length: diffDays(from, to) + 1 }, (_, i) => addDays(from, i));
  const pickedRating = latestRatingInPeriod(ratings, picked.id, from, to);
  const pickedNote = periodNoteFor(periodNotes, picked.id, from, to);

  const onRate = (stop: number) => {
    if (pickedRating && pickedRating.value === stop) {
      // Older ratings of the period would otherwise show up instead
      for (const r of ratingsInPeriod(ratings, picked.id, from, to)) ratingRec.remove(r.id);
      return;
    }
    const day = ratingDayForPeriod(from, to);
    ratingRec.save({
      id: sphereRatingId(picked.id, day),
      sphereId: picked.id,
      day,
      value: stop,
    });
  };

  const onSaveNote = (text: string) => {
    const trimmed = text.trim();
    const id = spherePeriodNoteId(picked.id, from, to);
    if (!trimmed) {
      if (pickedNote) noteRec.remove(pickedNote.id);
      return;
    }
    noteRec.save({
      id,
      sphereId: picked.id,
      periodKey: spherePeriodKey(from, to),
      text: trimmed,
    });
  };

  return (
    <section data-slot="sphere-dash" aria-label="Sphere balance">
      <Constellation
        rows={rows}
        totalDays={constellationScaleDays(from, to, rows)}
        sel={picked.id}
        feelings={feelings}
        onPick={setSel}
      />
      <p data-slot="star-legend">
        <span>Distance · active days</span>
        <span data-slot="star-legend-warm">Warm glow · your feeling</span>
      </p>
      <div data-slot="star-detail" style={{ ["--c" as string]: picked.color }}>
        <h2>{picked.title}</h2>
        <span data-slot="star-days">{activeDaysLabel(picked.active.length)}</span>
        <DayMarks days={days} active={picked.active} />
        <PeriodNote
          key={`${picked.id}:${from}:${to}`}
          text={pickedNote?.text ?? ""}
          onSave={onSaveNote}
        />
        <div data-slot="star-feel">
          <div data-slot="star-feel-head">
            <span>{pickedRating ? `Felt ${pickedRating.value}/10` : "How did it feel?"}</span>
            {pickedRating ? <small>Tap {pickedRating.value} again to clear</small> : null}
          </div>
          <div data-slot="star-feel-row" role="group" aria-label="Feeling rating">
            {FEELING_STOPS.map((stop) => (
              <button
                key={stop}
                type="button"
                aria-pressed={pickedRating?.value === stop}
                onClick={() => onRate(stop)}
              >
                {stop}
              </button>
            ))}
          </div>
          <div data-slot="star-feel-ends" aria-hidden="true">
            <span>Rough</span>
            <span>Great</span>
          </div>
        </div>
      </div>
    </section>
  );
}

function PeriodNote({ text, onSave }: { text: string; onSave: (next: string) => void }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(text);

  const open = () => {
    setDraft(text);
    setEditing(true);
  };

  const commit = () => {
    setEditing(false);
    if (draft.trim() !== text.trim()) onSave(draft);
  };

  if (editing) {
    return (
      <div data-slot="star-note-edit">
        <textarea
          data-slot="star-note-input"
          aria-label="Note for this period"
          rows={2}
          value={draft}
          placeholder="A short note for this period…"
          autoFocus
          onChange={(e) => setDraft(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              setDraft(text);
              setEditing(false);
            } else if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              commit();
            }
          }}
        />
      </div>
    );
  }

  return (
    <button type="button" data-slot="star-note" data-empty={text ? undefined : ""} onClick={open}>
      {text || "+ Add a note for this period"}
    </button>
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
