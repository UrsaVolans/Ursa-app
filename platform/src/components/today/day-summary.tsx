// Day summary inside the Today sheet (#537): the photo of the day and the time spent by sphere,
// lying directly on the sky without tiles. Frosted Light puts the total and a bar of light on the
// water below the horizon; Celestial Atlas shows the engraved dial instead. Styles: day-summary.css.
import { useMemo } from "react";
import { SphereTimes, TimeDial, TimeTotal } from "./sphere-times";
import { useBalanceData } from "~/data/sphere-activity";
import { useDayPhotoId, useDayPhotoSrc } from "~/data/use-day-photos";
import { addDays, type Day, weekStart } from "~/lib/dates";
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
      <TimeDial parts={parts} />
      <TimeTotal parts={parts} />
      <SphereTimes key={day} parts={parts} />
    </section>
  );
}
