// Day summary inside the Today sheet (#537): photo of the day, mood & energy, and time by sphere,
// lying directly on the sky without tiles. Frosted Light puts the total and a bar of light on the
// water below the horizon; Celestial Atlas shows the engraved dial instead. Styles: day-summary.css.
import { useMemo, useState } from "react";
import { DayStateSheet } from "./day-state-sheet";
import { SphereTimes, TimeDial, TimeTotal } from "./sphere-times";
import { useBalanceData } from "~/data/sphere-activity";
import { useCollection } from "~/data/use-data";
import { useDayPhotoId, useDayPhotoSrc } from "~/data/use-day-photos";
import { addDays, type Day, weekStart } from "~/lib/dates";
import { formatEnergy } from "~/lib/day-state";
import type { DialPart } from "~/lib/day-summary";
import { type BoardProject, type BoardSphere, type BoardTask, dayTotal } from "~/lib/today-board";

export function DaySummary({
  day,
  tasks,
  projects,
  spheres,
  onOpenPhoto,
}: {
  day: Day;
  tasks: BoardTask[];
  projects: Map<string, BoardProject>;
  spheres: BoardSphere[];
  onOpenPhoto?: () => void;
}) {
  // The whole week, so moving between its days shows the time at once
  const { timeEntries } = useBalanceData(weekStart(day), addDays(weekStart(day), 6));
  const photoSrc = useDayPhotoSrc(useDayPhotoId(day));
  const { data: diary } = useCollection("diary");
  const [stateOpen, setStateOpen] = useState(false);

  const entry = (diary ?? []).find((d) => !d.deletedAt && d.day === day);
  const mood = entry?.moodLabel ?? null;
  const energy = entry?.energy ?? null;
  const hasState = Boolean(mood || energy != null);

  const parts = useMemo<DialPart[]>(() => {
    const total = dayTotal(day, timeEntries, tasks, spheres, projects);
    const other = total.orphans.reduce((sum, o) => sum + o.minutes, 0);
    return [
      ...total.bySphere.map((s) => ({
        id: s.id,
        label: s.title,
        minutes: s.minutes,
        color: s.color,
      })),
      ...(other > 0 ? [{ id: "other", label: "Other", minutes: other, color: "var(--ink3)" }] : []),
    ];
  }, [timeEntries, day, tasks, spheres, projects]);

  return (
    <>
      <section data-slot="day-summary" aria-label="Day summary">
        <h2>Day summary</h2>
        <button
          type="button"
          data-slot="sum-photo"
          data-empty={photoSrc ? undefined : ""}
          aria-label={photoSrc ? "Photo of the day" : "Add photo of the day"}
          onClick={onOpenPhoto}
        >
          {photoSrc ? (
            <img src={photoSrc} alt="" />
          ) : (
            <>
              <b aria-hidden="true">+</b>
              <span>Photo</span>
            </>
          )}
        </button>
        <button
          type="button"
          data-slot="sum-state"
          data-empty={hasState ? undefined : ""}
          aria-label={hasState ? "Edit day state" : "Add mood and energy"}
          onClick={() => setStateOpen(true)}
        >
          {hasState ? (
            <>
              {mood ? <b data-slot="sum-mood">{mood}</b> : null}
              {energy != null ? <span data-slot="sum-energy">{formatEnergy(energy)}</span> : null}
            </>
          ) : (
            <span data-slot="sum-state-empty">+ Mood &amp; energy</span>
          )}
        </button>
        <TimeDial parts={parts} />
        <TimeTotal parts={parts} />
        <SphereTimes key={day} parts={parts} />
      </section>
      <DayStateSheet day={stateOpen ? day : null} onOpenChange={setStateOpen} />
    </>
  );
}
