// Stars summary of Spheres (docs/design-reference.md, "Stars summary"): the map takes the space that is
// left, under it the selected sphere with its active days, the note of the period and the feeling from
// 0 to 10, folded into one row until it is given.
import { type CSSProperties, useMemo, useState } from "react";
import { Icon } from "~/components/icons/icon";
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
  type PeriodKind,
  type WheelRow,
} from "~/lib/sphere-wheel";
import { Constellation } from "./sphere-constellation";

export function SphereDash({
  rows,
  kind,
  from,
  to,
}: {
  rows: WheelRow[];
  kind: PeriodKind;
  from: Day;
  to: Day;
}) {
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

  // Until a star is tapped, the sphere with the most active days is shown
  const picked = rows.find((row) => row.id === sel) ?? brightestRow(rows);
  if (!picked) return null;
  const days = Array.from({ length: diffDays(from, to) + 1 }, (_, i) => addDays(from, i));
  const rating = feelings.get(picked.id) ?? null;
  const note = periodNoteFor(periodNotes, picked.id, from, to);
  const place = `${picked.id}:${from}:${to}`;

  const onRate = (stop: number) => {
    if (rating === stop) {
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
    if (!trimmed) {
      if (note) noteRec.remove(note.id);
      return;
    }
    noteRec.save({
      id: spherePeriodNoteId(picked.id, from, to),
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
        <em>Warm glow · your feeling</em>
      </p>
      <div data-slot="star-detail" style={{ "--c": picked.color } as CSSProperties}>
        <div data-slot="star-head">
          <h2>{picked.title}</h2>
          <span data-slot="star-days">{activeDaysLabel(picked.active.length)}</span>
        </div>
        <DayMarks kind={kind} days={days} active={picked.active} />
        <PeriodNote
          key={`note:${place}`}
          text={note?.text ?? ""}
          quiet={picked.active.length ? null : `No records yet this ${kind}.`}
          onSave={onSaveNote}
        />
        <Feeling key={`feel:${place}`} kind={kind} rating={rating} onRate={onRate} />
      </div>
    </section>
  );
}

function Feeling({
  kind,
  rating,
  onRate,
}: {
  kind: PeriodKind;
  rating: number | null;
  onRate: (stop: number) => void;
}) {
  const [asked, setAsked] = useState(false);
  const open = asked || rating != null;
  return (
    <div data-slot="star-feel">
      <div data-slot="star-feel-head">
        <button
          type="button"
          aria-expanded={open}
          disabled={rating != null}
          onClick={() => setAsked(!asked)}
        >
          {rating == null ? "How did it feel?" : `Felt ${rating}/10`}
          <Icon name={open ? "chevronUp" : "chevronDown"} size={14} stroke={1.8} />
        </button>
        <small>
          {rating != null
            ? `Tap ${rating} again to clear`
            : open
              ? `Optional · this ${kind} only`
              : "Optional · never carried forward"}
        </small>
      </div>
      {open ? (
        <>
          <div data-slot="star-feel-row" role="group" aria-label="Feeling rating">
            {FEELING_STOPS.map((stop) => (
              <button
                key={stop}
                type="button"
                data-zero={stop === 0 ? "" : undefined}
                aria-pressed={rating === stop}
                onClick={() => {
                  // A cleared rating leaves the scale unfolded
                  setAsked(true);
                  onRate(stop);
                }}
              >
                {stop}
              </button>
            ))}
          </div>
          <div data-slot="star-feel-ends" aria-hidden="true">
            <span>Rough</span>
            <span>Great</span>
          </div>
        </>
      ) : null}
    </div>
  );
}

function PeriodNote({
  text,
  quiet,
  onSave,
}: {
  text: string;
  /** What stands in place of a missing note when there were no active days either */
  quiet: string | null;
  onSave: (next: string) => void;
}) {
  const [draft, setDraft] = useState<string | null>(null);

  const commit = () => {
    if (draft != null && draft.trim() !== text.trim()) onSave(draft);
    setDraft(null);
  };

  if (draft != null) {
    return (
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
          if (e.key === "Escape") setDraft(null);
          else if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            commit();
          }
        }}
      />
    );
  }

  return (
    <button
      type="button"
      data-slot="star-note"
      data-empty={text ? undefined : ""}
      aria-label={!text && quiet ? `${quiet} Add a note` : undefined}
      onClick={() => setDraft(text)}
    >
      {text || quiet || "+ Add a note"}
    </button>
  );
}

/** One mark per day under its letter; a month has dates instead, in rows of seven. */
function DayMarks({
  kind,
  days,
  active,
}: {
  kind: PeriodKind;
  days: Day[];
  active: readonly Day[];
}) {
  const on = new Set(active);
  const dates = active.map((day) => Number(day.slice(8))).join(", ");
  return (
    <div
      data-slot="star-marks"
      data-kind={kind}
      role="img"
      aria-label={dates ? `Active on: ${dates}` : "No active days"}
    >
      {days.map((day, i) => (
        <span key={day} data-on={on.has(day) ? "" : undefined}>
          <em>{kind === "week" ? "MTWTFSS"[i] : i + 1}</em>
          <i />
        </span>
      ))}
    </div>
  );
}
