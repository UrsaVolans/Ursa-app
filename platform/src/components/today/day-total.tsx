// Day total plus the pale rows of #118 (owner decision of 2026-12-05).
import {
  dayTotal,
  fmtMin,
  type BoardProject,
  type BoardSphere,
  type BoardTask,
  type TimeEntry,
} from "~/lib/today-board";
import type { Day } from "~/lib/dates";

export function DayTotal({
  day,
  tasks,
  projects,
  spheres,
  timeEntries,
  hidden,
}: {
  day: Day;
  tasks: BoardTask[];
  projects: Map<string, BoardProject>;
  spheres: BoardSphere[];
  timeEntries: TimeEntry[];
  hidden?: boolean;
}) {
  if (hidden) return null;
  const { total, bySphere, orphans } = dayTotal(day, timeEntries, tasks, spheres, projects);

  return (
    <div data-slot="total">
      <p data-slot="total-big">{fmtMin(total)}</p>
      <small>for the day</small>
      {bySphere.map((sp) => (
        <div key={sp.id} data-slot="bysp">
          <i style={{ background: sp.color }} aria-hidden="true" />
          <span>{sp.title}</span>
          <b>{fmtMin(sp.minutes)}</b>
        </div>
      ))}
      {orphans.length ? (
        <div data-slot="orphans" aria-label="Time on tasks outside the day list">
          {orphans.map((o) => (
            <div key={o.taskId + o.reason} data-slot="orphan">
              <span data-slot="orphan-title">{o.title}</span>
              <span data-slot="orphan-reason">{o.reason}</span>
              <b>{fmtMin(o.minutes)}</b>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}
