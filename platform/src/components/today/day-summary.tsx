// Day summary inside the Today sheet (#537, #589): photo of the day, two-line mood & energy
// (study 224), daily tasks/habits facts (144/146), tappable task time breakdown (147 B),
// conditional achieved milestone line (145/146), and time by sphere. Styles: day-summary.css.
import { useMemo, useState } from "react";
import { DayStateSheet } from "./day-state-sheet";
import { SphereTimes, TimeDial, TimeTotal, type TaskDuration } from "./sphere-times";
import { useBalanceData } from "~/data/sphere-activity";
import { useCollection } from "~/data/use-data";
import { parallelMinutes } from "~/lib/parallel-time";
import { useDayPhotoId, useDayPhotoSrc } from "~/data/use-day-photos";
import { addDays, type Day, weekStart } from "~/lib/dates";
import { formatEnergy } from "~/lib/day-state";
import type { DialPart } from "~/lib/day-summary";
import { habitDone, type HabitMarkRecord } from "~/lib/habits";
import {
  type BoardHabit,
  type BoardProject,
  type BoardSphere,
  type BoardTask,
  dayTotal,
} from "~/lib/today-board";

export function DaySummary({
  day,
  tasks,
  habits = [],
  habitMarks,
  projects,
  spheres,
  onOpenPhoto,
}: {
  day: Day;
  tasks: BoardTask[];
  habits?: BoardHabit[];
  habitMarks?: Map<string, HabitMarkRecord>;
  projects: Map<string, BoardProject>;
  spheres: BoardSphere[];
  onOpenPhoto?: () => void;
}) {
  // The whole week, so moving between its days shows the time at once
  const { timeEntries } = useBalanceData(weekStart(day), addDays(weekStart(day), 6));
  const photoSrc = useDayPhotoSrc(useDayPhotoId(day));
  const { data: diary } = useCollection("diary");
  const { data: milestones } = useCollection("milestones");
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

  // De-duplicated per-task durations for `day` (study 147 B: each entry summed once per task).
  const taskDurations = useMemo<TaskDuration[]>(() => {
    const byTask = new Map<string, number>();
    for (const te of timeEntries) {
      if (te.deletedAt || te.day !== day || !te.minutes) continue;
      byTask.set(te.taskId, (byTask.get(te.taskId) ?? 0) + te.minutes);
    }
    const taskById = new Map(tasks.map((t) => [t.id, t]));
    return [...byTask.entries()]
      .map(([id, minutes]) => ({
        id,
        title: taskById.get(id)?.title || "Task",
        minutes,
      }))
      .sort((a, b) => b.minutes - a.minutes);
  }, [timeEntries, day, tasks]);

  // Minutes covered by several timers at once count once in the total (#618).
  const parallel = useMemo(
    () =>
      parallelMinutes(timeEntries.filter((te) => !te.deletedAt && te.day === day && te.minutes)),
    [timeEntries, day],
  );
  const uniqueTotalMinutes = Math.max(
    0,
    taskDurations.reduce((sum, item) => sum + item.minutes, 0) - parallel.extraMin,
  );

  // Quiet daily facts: completed tasks and habits on this day (studies 144, 146).
  const factsText = useMemo(() => {
    const doneTasks = tasks.filter(
      (t) => !t.deletedAt && t.date === day && t.status === "done",
    ).length;
    const totalHabits = habits.length;
    const doneHabits = habitMarks
      ? habits.filter((h) =>
          habitDone({ id: h.id, kind: h.habitKind, dir: h.dir, goal: h.goal }, day, habitMarks),
        ).length
      : 0;
    const items: string[] = [];
    if (doneTasks > 0) items.push(doneTasks === 1 ? "1 task done" : `${doneTasks} tasks done`);
    if (doneHabits > 0) items.push(`${doneHabits} of ${totalHabits} habits`);
    return items.join(" · ");
  }, [tasks, habits, habitMarks, day]);

  // Conditional milestone achieved on the selected date (studies 145, 146).
  const achievedToday = useMemo(() => {
    return (milestones ?? [])
      .filter((m) => !m.deletedAt && m.achieved === day)
      .map((m) => ({
        id: m.id,
        title: m.title,
        project: projects.get(m.projectId)?.title || "",
      }));
  }, [milestones, projects, day]);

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
              <b data-slot="sum-mood">{mood ?? "Add mood"}</b>
              <span data-slot="sum-energy">
                {energy != null ? formatEnergy(energy) : "Energy —"}
              </span>
            </>
          ) : (
            <>
              <b data-slot="sum-mood" data-quiet="">
                No mood yet
              </b>
              <span data-slot="sum-energy" data-quiet="">
                Energy —
              </span>
            </>
          )}
        </button>
        <TimeDial parts={parts} totalMinutes={uniqueTotalMinutes} />
        <TimeTotal
          key={day}
          parts={parts}
          totalMinutes={uniqueTotalMinutes}
          taskDurations={taskDurations}
          parallelMinutes={parallel.overlapMin}
          hasFacts={Boolean(factsText)}
        />
        {factsText ? <small data-slot="sum-facts">{factsText}</small> : null}
        <SphereTimes key={`sp-${day}`} parts={parts} />
        {achievedToday.length ? (
          <p data-slot="sum-milestone">
            <span aria-hidden="true">✦</span>{" "}
            {achievedToday.length === 1
              ? [achievedToday[0]!.project, achievedToday[0]!.title].filter(Boolean).join(" · ")
              : `${achievedToday.length} stages achieved`}
          </p>
        ) : null}
      </section>
      <DayStateSheet day={stateOpen ? day : null} onOpenChange={setStateOpen} />
    </>
  );
}
