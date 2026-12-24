// Projects of a year: focus gallery, active cards, one line of actions and the shelves. A year ahead lists
// rows instead of cards, the filter of the summary shows only the projects that wait.
import { useQuery } from "@tanstack/react-query";
import { type ReactNode, useCallback, useRef, useState } from "react";
import { ProjectCard, ProjectListRow, ProjectShelfRow } from "~/components/projects/project-card";
import { useLongPressReorder } from "~/components/spheres/use-long-press-reorder";
import { Button } from "~/components/ui/button";
import { toast } from "~/components/ui/toast";
import type { ProjectRow, Row } from "~/data/collections";
import { timeRangeQuery } from "~/data/sphere-activity";
import { useCollection, useRecords } from "~/data/use-data";
import { useProjectMinutes } from "~/data/use-project-time";
import { addDays, timeOf, today } from "~/lib/dates";
import {
  PROJECT_SHELVES,
  type ProjectShelfKey,
  continuedFrom,
  currentYear,
  liveProjects,
  mainSphere,
  projectAssignedYears,
  projectCaption,
  projectFocusYears,
  projectInFocus,
  projectInYear,
  projectRowSub,
  projectStageCount,
  projectStats,
  projectWaits,
  projectYear,
  removeFromYearPatch,
  reorderWithin,
  shelfCaption,
  statusOf,
  toggleProjectFocusPatch,
} from "~/lib/projects";
import { SPHERE_COLORS } from "~/lib/spheres";

export function ProjectList({
  projects,
  spheres,
  year,
  onNew,
  onContinue,
  waiting = null,
  onShowAll,
  reorder = true,
}: {
  projects: ProjectRow[];
  spheres: Row<"spheres">[];
  year: number;
  onNew: () => void;
  /** Absent while no earlier project can continue into this year */
  onContinue?: () => void;
  /** Filter of the summary: only these projects, whatever the year */
  waiting?: ReadonlySet<string> | null;
  onShowAll?: () => void;
  /** Hold a card of In progress to reorder; off on the sphere screen, the order is common to all projects */
  reorder?: boolean;
}) {
  const { save } = useRecords("projects");
  const tasks = useCollection("tasks").data ?? [];
  const milestones = useCollection("milestones").data ?? [];
  const notes = useCollection("projectNotes").data ?? [];
  const minutes = useProjectMinutes();
  const cy = currentYear();
  const nowDay = today();
  const entries = useQuery(timeRangeQuery(addDays(nowDay, -29), nowDay)).data ?? [];

  const live = liveProjects(projects);
  const inYear = live.filter((p) => projectInYear(p, year, cy));
  const active = inYear.filter((p) => statusOf(p) === "active");
  const inFocus = active.filter((p) => projectInFocus(p, year, cy));
  const rest = active.filter((p) => !projectInFocus(p, year, cy));
  const ahead = year > cy;
  const past = year < cy;

  const listRef = useRef<HTMLDivElement>(null);
  // What the user turned by hand; without that only the Completed shelf of a past year is open
  const [turned, setTurned] = useState<ReadonlyMap<string, boolean>>(() => new Map());

  const onReorder = useCallback(
    (ids: string[]) => {
      for (const patch of reorderWithin(liveProjects(projects), ids)) save(patch);
    },
    [projects, save],
  );
  useLongPressReorder({
    listRef,
    itemSelector: '[data-slot="pfocus-wrap"]',
    enabled: reorder && !waiting && !ahead && rest.length > 1,
    onReorder,
  });

  const sphereOf = (p: ProjectRow) => mainSphere(p, spheres);
  const activity = (project: ProjectRow) => ({
    project,
    tasks,
    entries,
    notes,
    milestones,
    nowDay,
  });
  const stagesOf = (p: ProjectRow) => projectStageCount(p.id, milestones, nowDay);

  const toggleStar = (p: ProjectRow) => {
    const was = { focusYears: projectFocusYears(p, cy), starred: !!p.starred };
    const on = projectInFocus(p, year, cy);
    save({ id: p.id, ...toggleProjectFocusPatch(p, year, cy) });
    toast(on ? "Removed from focus" : "Added to focus", {
      action: { label: "Undo", run: () => save({ id: p.id, ...was }) },
    });
  };

  const removeFromYear = (p: ProjectRow) => {
    const patch = removeFromYearPatch(p, year, cy);
    if (!patch) return;
    const was = {
      year: projectYear(p, cy),
      years: projectAssignedYears(p, cy),
      focusYears: projectFocusYears(p, cy),
      starred: !!p.starred,
    };
    save({ id: p.id, ...patch });
    toast(`Removed from ${year} (${patch.years.at(-1)} untouched)`, {
      action: { label: "Undo", run: () => save({ id: p.id, ...was }) },
    });
  };

  const restore = (p: ProjectRow) => {
    const was = { status: statusOf(p), closedAt: p.closedAt ?? null };
    save({ id: p.id, status: "active", closedAt: null });
    toast(`${p.title.trim() || "Project"} — ${was.status === "frozen" ? "resumed" : "restored"}`, {
      action: { label: "Undo", run: () => save({ id: p.id, ...was }) },
    });
  };

  const card = (p: ProjectRow, focus: boolean) => (
    <ProjectCard
      key={p.id}
      project={p}
      caption={projectCaption({
        ...activity(p),
        stages: stagesOf(p),
        sphereTitle: sphereOf(p)?.title,
        focus,
      })}
      onToggleStar={focus ? () => toggleStar(p) : undefined}
    />
  );
  const color = (p: ProjectRow) => sphereOf(p)?.color || SPHERE_COLORS[3]!;

  if (waiting) {
    const rows = live.filter((p) => waiting.has(p.id));
    return (
      <div data-slot="projects-list">
        <div data-slot="pnotice" role="status">
          <span>Showing {rows.length} awaiting attention</span>
          <button type="button" onClick={onShowAll}>
            Show all
          </button>
        </div>
        <Section title="Awaiting attention" count={rows.length} slot="pactive-sec">
          {rows.map((p) => (
            <ProjectListRow
              key={p.id}
              project={p}
              color={color(p)}
              sub={projectRowSub(sphereOf(p)?.title, stagesOf(p))}
              note={projectWaits(activity(p))}
            />
          ))}
        </Section>
      </div>
    );
  }

  if (ahead && !inYear.length)
    return (
      <div data-slot="projects-list">
        <div data-slot="pempty-year">
          <h2>{year} is open</h2>
          <p>
            Choose projects to continue from earlier years, or start a new one. Nothing from{" "}
            {year - 1} moves by itself.
          </p>
          {onContinue ? <Button onClick={onContinue}>Continue from earlier years</Button> : null}
          <Button variant="ghost" onClick={onNew}>
            + New project for {year}
          </Button>
        </div>
      </div>
    );

  return (
    <div data-slot="projects-list">
      {inFocus.length ? (
        <Section title="In focus" count={inFocus.length} slot="pfocus-sec">
          <div data-slot="pfocus" data-strip="">
            {inFocus.map((p) => card(p, true))}
          </div>
        </Section>
      ) : null}

      {ahead && rest.length ? (
        <Section title={`Planned for ${year}`} count={rest.length} slot="pactive-sec">
          {rest.map((p) => {
            const from = continuedFrom(p, year, cy);
            const sphere = sphereOf(p)?.title;
            return (
              <ProjectListRow
                key={p.id}
                project={p}
                color={color(p)}
                sub={
                  from ? (
                    <>
                      <em>Continued from {from}</em>
                      {sphere ? ` · ${sphere}` : null}
                    </>
                  ) : (
                    [sphere, `New for ${year}`].filter(Boolean).join(" · ")
                  )
                }
                onToggleStar={() => toggleStar(p)}
                onRemove={from ? () => removeFromYear(p) : undefined}
                removeLabel={`Remove from ${year}`}
              />
            );
          })}
        </Section>
      ) : null}
      {!ahead && (rest.length || (!past && !inFocus.length)) ? (
        <Section title={`In progress · ${year}`} count={rest.length} slot="pactive-sec">
          {rest.length ? (
            <div ref={listRef} data-slot="pfocus">
              {rest.map((p) => card(p, false))}
            </div>
          ) : (
            <p data-slot="pempty">No active projects this year.</p>
          )}
        </Section>
      ) : null}

      {past ? null : (
        <div data-slot="pactions" data-rule={ahead ? "" : undefined}>
          {onContinue ? (
            <button type="button" onClick={onContinue}>
              + Continue from earlier years
            </button>
          ) : null}
          <button type="button" onClick={onNew}>
            + New project
          </button>
        </div>
      )}

      <div data-slot="pshelves">
        {PROJECT_SHELVES.map(({ key, name, statuses }) => {
          const items = inYear
            .filter((p) => statuses.includes(statusOf(p)))
            .sort((a, b) => timeOf(b.closedAt) - timeOf(a.closedAt));
          if (!items.length) return null;
          const id = `${year}-${key}`;
          const open = turned.get(id) ?? (past && key === "done");
          return (
            <Shelf
              key={key}
              shelf={key}
              name={name}
              count={items.length}
              open={open}
              onTurn={() => setTurned((prev) => new Map(prev).set(id, !open))}
            >
              {items.map((p) => (
                <ProjectShelfRow
                  key={p.id}
                  project={p}
                  sub={shelfCaption({
                    project: p,
                    sphereTitle: sphereOf(p)?.title,
                    minutes: projectStats(p.id, tasks, minutes).min,
                    year,
                  })}
                  action={key === "frozen" ? "Resume" : "Restore"}
                  onAction={() => restore(p)}
                />
              ))}
            </Shelf>
          );
        })}
      </div>
    </div>
  );
}

function Section({
  title,
  count,
  slot,
  children,
}: {
  title: string;
  count: number;
  slot: string;
  children: ReactNode;
}) {
  return (
    <section data-slot={slot}>
      <div data-slot="psec-head">
        <h2>{title}</h2>
        {count ? <span>{count}</span> : null}
      </div>
      {children}
    </section>
  );
}

function Shelf({
  shelf,
  name,
  count,
  open,
  onTurn,
  children,
}: {
  shelf: ProjectShelfKey;
  name: string;
  count: number;
  open: boolean;
  onTurn: () => void;
  children: ReactNode;
}) {
  return (
    <div data-slot="psec" data-shelf={shelf}>
      <button type="button" data-slot="pshelf" aria-expanded={open} onClick={onTurn}>
        <i aria-hidden="true">›</i>
        <h2>{name}</h2>
        <span className="count">{count}</span>
      </button>
      {open ? <div data-slot="pshelf-list">{children}</div> : null}
    </div>
  );
}
