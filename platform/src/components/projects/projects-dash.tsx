// Projects pull-down (#465): four calm questions over the sky.
// Structured tiles or a calm editorial layout, the same device choice as Today.
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Fragment, useMemo, useState } from "react";
import { useVariant } from "~/components/settings/use-variant";
import { Segmented } from "~/components/ui/segmented";
import { GoalsGauge } from "./goals-gauge";
import type { ProjectRow } from "~/data/collections";
import { timeRangeQuery } from "~/data/sphere-activity";
import { useCollection } from "~/data/use-data";
import { useProjectMinutes } from "~/data/use-project-time";
import { addDays, today } from "~/lib/dates";
import { fmtMin } from "~/lib/format";
import { currentYear } from "~/lib/projects";
import {
  ATTENTION_QUIET_DAYS,
  projectsDash,
  type DashWindow,
  type MotionProject,
  type NearestDeadline,
  type YearSummary,
} from "~/lib/projects-dash";

const R = 20;
const C = 2 * Math.PI * R;
const MOTION_CAP = 4;

function Ring({ done, total }: { done: number; total: number }) {
  const f = total ? done / total : 0;
  return (
    <svg data-slot="sum-ring" viewBox="0 0 48 48" aria-hidden="true">
      <circle cx="24" cy="24" r={R} />
      {done ? (
        <circle cx="24" cy="24" r={R} strokeDasharray={`${(C * f).toFixed(1)} ${C.toFixed(1)}`} />
      ) : null}
    </svg>
  );
}

function whenLabel(daysUntil: number): string {
  if (daysUntil === 0) return "Due today";
  if (daysUntil === 1) return "In 1 day";
  return `In ${daysUntil} days`;
}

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
  const [layout] = useVariant("dashboard");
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

  const calm = layout === "calm";
  const attention = `No next step, or quiet for more than ${ATTENTION_QUIET_DAYS} days`;

  return (
    <section data-slot="projects-dash" data-layout={layout} aria-label="Projects summary">
      {calm ? (
        <>
          <div data-slot="sum-tile" data-k="where" className="wide">
            <WindowHead title="Where time goes" window={window} onWindow={setWindow} />
            <div data-slot="pd-where">
              <div>
                <b data-slot="pd-calm-goals">{fmtMin(model.goalsMinutes)}</b>
                <span>Toward goals</span>
              </div>
              <div>
                <b data-slot="pd-calm-routine">{fmtMin(model.routineMinutes)}</b>
                <span>Routine</span>
              </div>
            </div>
            <SplitBar goals={model.goalsMinutes} routine={model.routineMinutes} />
          </div>
          <div data-slot="sum-tile" data-k="motion" className="wide">
            <h3>In motion</h3>
            <MotionList rows={model.motion} />
          </div>
          <YearBeads year={model.year} />
        </>
      ) : (
        <>
          <div data-slot="sum-tile" data-k="goals" className="wide">
            <WindowHead title="Toward goals vs routine" window={window} onWindow={setWindow} />
            <div data-slot="pd-goals">
              <div data-slot="pd-totals">
                <div>
                  <b>{fmtMin(model.goalsMinutes)}</b>
                  <span data-k="goals">Toward goals</span>
                </div>
                <div>
                  <b>{fmtMin(model.routineMinutes)}</b>
                  <span data-k="routine">Routine</span>
                </div>
              </div>
              <GoalsGauge goals={model.goalsMinutes} routine={model.routineMinutes} />
            </div>
          </div>
          <div data-slot="sum-grid">
            <div data-slot="sum-tile" data-k="deadline">
              <h3>Nearest deadline</h3>
              <Deadline nearest={model.nearest} />
            </div>
            <Awaiting
              count={model.awaiting.length}
              hint={attention}
              pressed={focusIds != null}
              onClick={() => onFocusAwaiting(focusIds ? [] : model.awaiting.map((p) => p.id))}
            />
          </div>
          <YearCounts year={model.year} />
        </>
      )}
    </section>
  );
}

function WindowHead({
  title,
  window,
  onWindow,
}: {
  title: string;
  window: DashWindow;
  onWindow: (window: DashWindow) => void;
}) {
  return (
    <div data-slot="pd-head">
      <h3>{title}</h3>
      <Segmented
        label="Time window"
        options={[
          { value: "7", label: "7 d" },
          { value: "30", label: "30 d" },
        ]}
        value={String(window)}
        onChange={(value) => onWindow(value === "30" ? 30 : 7)}
      />
    </div>
  );
}

function SplitBar({ goals, routine }: { goals: number; routine: number }) {
  if (goals + routine <= 0) return <span>No time in this window</span>;
  return (
    <div data-slot="pd-split" aria-hidden="true">
      {goals > 0 ? <i data-k="goals" style={{ flex: goals }} /> : null}
      {routine > 0 ? <i data-k="routine" style={{ flex: routine }} /> : null}
    </div>
  );
}

function Deadline({ nearest }: { nearest: NearestDeadline | null }) {
  if (!nearest) return <span>No deadline ahead</span>;
  const stages = nearest.total ? `${nearest.achieved} of ${nearest.total} stages` : "No stages yet";
  return (
    <div data-slot="sum-kpi">
      <Ring done={nearest.achieved} total={nearest.total} />
      <div>
        <b>{whenLabel(nearest.daysUntil)}</b>
        <span>
          {nearest.title} · {stages}
        </span>
      </div>
    </div>
  );
}

function Awaiting({
  count,
  hint,
  pressed,
  onClick,
}: {
  count: number;
  hint: string;
  pressed: boolean;
  onClick: () => void;
}) {
  if (!count) {
    return (
      <div data-slot="sum-tile" data-k="awaiting">
        <h3>Awaiting attention</h3>
        <b>0</b>
        <span>{hint}</span>
      </div>
    );
  }
  return (
    <button
      type="button"
      data-slot="sum-tile"
      data-k="awaiting"
      aria-pressed={pressed}
      onClick={onClick}
    >
      <h3>Awaiting attention</h3>
      <b>{count}</b>
      <span>{hint}</span>
    </button>
  );
}

function YearCounts({ year }: { year: YearSummary }) {
  const rows: { label: string; n: number }[] = [
    { label: "In progress", n: year.counts.active },
    { label: "Frozen", n: year.counts.frozen },
    { label: "Completed", n: year.counts.done },
    { label: "Closed", n: year.counts.closed },
    { label: "Cancelled", n: year.counts.cancelled },
  ];
  return (
    <div data-slot="sum-tile" data-k="year" className="wide">
      <h3>{year.review ? `${year.year} in review` : String(year.year)}</h3>
      <b>{fmtMin(year.minutes)}</b>
      <span>{year.review ? `${year.completed} completed` : "invested in goals"}</span>
      <p data-slot="pd-counts">{rows.map((row) => `${row.label} ${row.n}`).join(" · ")}</p>
    </div>
  );
}

function YearBeads({ year }: { year: YearSummary }) {
  return (
    <div data-slot="sum-tile" data-k="year" className="wide">
      <h3>{year.review ? `${year.year} in review` : String(year.year)}</h3>
      <div data-slot="pd-yearline">
        <span data-slot="pd-yearbeads" aria-hidden="true">
          {Array.from({ length: 12 }, (_, i) => (
            <i key={i} data-on={i < year.monthsFilled ? "" : undefined} />
          ))}
        </span>
        <span>
          {fmtMin(year.minutes)} · {year.completed} completed
        </span>
      </div>
    </div>
  );
}

function MotionList({ rows }: { rows: MotionProject[] }) {
  if (!rows.length) return <span>No active projects</span>;
  const shown = rows.slice(0, MOTION_CAP);
  return (
    <div data-slot="pd-motion">
      {shown.map((p) => (
        <Link key={p.id} to="/projects/$projectId" params={{ projectId: p.id }} data-slot="pd-line">
          <span data-slot="pd-name">{p.title}</span>
          <span data-slot="pd-track">
            {p.stages.length ? (
              p.stages.map((on, i) => (
                <Fragment key={i}>
                  {i > 0 ? (
                    <i data-slot="pd-join" data-dash={p.missingNext ? "" : undefined} />
                  ) : null}
                  <i data-slot="pd-bead" data-on={on ? "" : undefined} />
                </Fragment>
              ))
            ) : (
              <i data-slot="pd-join" data-dash={p.missingNext ? "" : undefined} />
            )}
          </span>
          {p.missingNext ? (
            <span data-slot="pd-await">awaiting next step ›</span>
          ) : p.quietFor != null && p.quietFor > ATTENTION_QUIET_DAYS ? (
            <span data-slot="pd-await">Quiet {p.quietFor} days</span>
          ) : null}
        </Link>
      ))}
    </div>
  );
}
