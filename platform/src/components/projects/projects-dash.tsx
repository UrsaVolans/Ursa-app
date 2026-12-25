// Projects summary behind the panel: where time goes, the nearest deadline, what waits for attention and
// the year in one line. Frosted Light puts the signals beside the halo, Celestial Atlas the sextant above
// a ruled ledger. On another year only its review stands here.
// Styles: styles/projects-dash.css; calculations: lib/projects-dash.ts.
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { GoalsGauge } from "./goals-gauge";
import type { ProjectRow } from "~/data/collections";
import { timeRangeQuery } from "~/data/sphere-activity";
import { useCollection } from "~/data/use-data";
import { useProjectMinutes } from "~/data/use-project-time";
import { addDays, today } from "~/lib/dates";
import { dayMonth, fmtHours, plural } from "~/lib/format";
import { currentYear } from "~/lib/projects";
import {
  ATTENTION_QUIET_DAYS,
  type AwaitingProject,
  awaitingReasons,
  type DashWindow,
  type LatestMilestone,
  type NearestDeadline,
  projectsDash,
  yearLine,
  yearReview,
  type YearSummary,
} from "~/lib/projects-dash";

const STAGE_DOTS = 8; // More stages than this are told in words only
const YEAR_BEADS = 12;
const WINDOWS = [7, 30] as const satisfies readonly DashWindow[];

export function ProjectsDash({
  year,
  projects,
  focusIds,
  onFocusAwaiting,
}: {
  year: number;
  projects: ProjectRow[];
  /** Ids currently filtered in the list, or null when the list shows the year. */
  focusIds: readonly string[] | null;
  onFocusAwaiting: (ids: readonly string[]) => void;
}) {
  const [window, setWindow] = useState<DashWindow>(7);
  const nowDay = today();
  const cy = currentYear();
  const tasks = useCollection("tasks").data ?? [];
  const milestones = useCollection("milestones").data ?? [];
  const notes = useCollection("projectNotes").data ?? [];
  const minutesByTask = useProjectMinutes();
  const timeQ = useQuery(timeRangeQuery(addDays(nowDay, -29), nowDay));

  const model = useMemo(
    () =>
      projectsDash({
        projects,
        tasks,
        milestones,
        notes,
        entries: timeQ.data ?? [],
        minutesByTask,
        today: nowDay,
        currentYear: cy,
        selectedYear: year,
        window,
      }),
    [projects, tasks, milestones, notes, timeQ.data, minutesByTask, nowDay, cy, year, window],
  );

  const review = yearReview(model.year, cy);
  if (review)
    return (
      <section data-slot="projects-dash" data-review="" aria-label="Projects summary">
        <h3>{review.title}</h3>
        <b>{review.lead}</b>
        {review.sub ? <p>{review.sub}</p> : null}
        <YearLine year={model.year} currentYear={cy} />
      </section>
    );

  return (
    <section data-slot="projects-dash" aria-label="Projects summary">
      <div data-slot="pd-time">
        <h3>Where time goes</h3>
        <div data-slot="pd-window" data-quiet="" role="group" aria-label="Time window">
          {WINDOWS.map((days) => (
            <button
              key={days}
              type="button"
              aria-pressed={days === window}
              onClick={() => setWindow(days)}
            >
              <span>{days} d</span>
            </button>
          ))}
        </div>
        <GoalsGauge goals={model.goalsMinutes} routine={model.routineMinutes} />
        <div data-slot="pd-totals">
          <p data-k="goals">
            <b>{fmtHours(model.goalsMinutes)}</b>{" "}
            <span>
              <em>Toward </em>goals
            </span>
          </p>
          <p data-k="routine">
            <b>{fmtHours(model.routineMinutes)}</b> <span>Routine</span>
          </p>
        </div>
      </div>
      <div data-slot="pd-signals">
        <Deadline nearest={model.nearest} latestMilestone={model.latestMilestone} />
        <Awaiting
          rows={model.awaiting}
          pressed={focusIds != null}
          onClick={() => onFocusAwaiting(focusIds ? [] : model.awaiting.map((p) => p.id))}
        />
      </div>
      <YearLine year={model.year} currentYear={cy} />
    </section>
  );
}

function Deadline({
  nearest,
  latestMilestone,
}: {
  nearest: NearestDeadline | null;
  latestMilestone: LatestMilestone | null;
}) {
  if (!nearest && latestMilestone) {
    return (
      <Link
        to="/projects/$projectId"
        params={{ projectId: latestMilestone.projectId }}
        data-slot="pd-row"
        data-k="deadline"
      >
        <h3>Latest milestone</h3>
        <b>{latestMilestone.milestoneTitle}</b>
        <span data-slot="pd-sub">{latestMilestone.projectTitle}</span>
        <span data-slot="pd-due">
          <span>{dayMonth(latestMilestone.achieved)}</span>
        </span>
      </Link>
    );
  }
  if (!nearest) {
    return (
      <div data-slot="pd-row" data-k="deadline">
        <h3>Nearest deadline</h3>
        <span data-slot="pd-sub">No deadline ahead</span>
      </div>
    );
  }
  const { achieved, total, daysUntil } = nearest;
  return (
    <Link
      to="/projects/$projectId"
      params={{ projectId: nearest.projectId }}
      data-slot="pd-row"
      data-k="deadline"
    >
      <h3>Nearest deadline</h3>
      <b>{nearest.title}</b>
      {total ? (
        <span data-slot="pd-sub" data-k="stages">
          {total <= STAGE_DOTS ? (
            <span data-slot="pd-dots" aria-hidden="true">
              {Array.from({ length: total }, (_, i) => (
                <i key={i} data-on={i < achieved ? "" : undefined} />
              ))}
            </span>
          ) : null}
          <span>
            {achieved} of {total} stages
          </span>
        </span>
      ) : null}
      <span data-slot="pd-due">
        <em>{daysUntil ? `${daysUntil} d left` : "Due today"}</em>
        <span>{dayMonth(nearest.deadline)}</span>
      </span>
    </Link>
  );
}

function Awaiting({
  rows,
  pressed,
  onClick,
}: {
  rows: AwaitingProject[];
  pressed: boolean;
  onClick: () => void;
}) {
  if (!rows.length) return null;
  return (
    <button
      type="button"
      data-slot="pd-row"
      data-k="awaiting"
      title={`No next step, or quiet for more than ${ATTENTION_QUIET_DAYS} days`}
      aria-pressed={pressed}
      onClick={onClick}
    >
      <h3>Awaiting attention</h3>
      <b>
        {rows.length} {plural(rows.length, ["project", "projects", "projects"])}
      </b>
      <span data-slot="pd-sub">{awaitingReasons(rows)}</span>
    </button>
  );
}

/** "2026 · 142 h · 4 active · 1 frozen · 2 done" with a bead per project. */
function YearLine({ year, currentYear }: { year: YearSummary; currentYear: number }) {
  const { text, beads } = yearLine(year, currentYear);
  return (
    <div data-slot="pd-year">
      <p>
        <b>{year.year}</b> · {text}
      </p>
      {beads.length && beads.length <= YEAR_BEADS ? (
        <span data-slot="pd-beads" aria-hidden="true">
          {beads.map((bead, i) => (
            <i key={i} data-status={bead} />
          ))}
        </span>
      ) : null}
    </div>
  );
}
