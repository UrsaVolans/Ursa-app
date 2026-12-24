// Projects of a sphere by year: the years, the cards in focus, the other projects and
// "+ New project". Parts and texts are those of Projects.
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useProjectActions } from "~/components/projects/project-actions";
import { ProjectCard, ProjectListRow } from "~/components/projects/project-card";
import { ProjectEdit, type ProjectEditTarget } from "~/components/projects/project-edit";
import { ProjectYears } from "~/components/projects/project-years";
import { Button } from "~/components/ui/button";
import type { ProjectRow, Row } from "~/data/collections";
import { timeRangeQuery } from "~/data/sphere-activity";
import { useCollection } from "~/data/use-data";
import { addDays, dayOf, today } from "~/lib/dates";
import { dayMonth } from "~/lib/format";
import {
  continuedFrom,
  currentYear,
  liveProjects,
  mainSphere,
  PROJECT_STATUSES,
  projectAssignedYears,
  projectCaption,
  projectInFocus,
  projectInYear,
  projectStageCount,
  statusOf,
} from "~/lib/projects";
import { FALLBACK_COLOR, sphereProjects } from "~/lib/spheres";

export function SphereProjects({
  sphereId,
  spheres,
  year: chosen,
  onYear,
}: {
  sphereId: string;
  spheres: Row<"spheres">[];
  /** null until a year is chosen: this one */
  year: number | null;
  onYear: (year: number) => void;
}) {
  const all = useCollection("projects").data ?? [];
  const tasks = useCollection("tasks").data ?? [];
  const milestones = useCollection("milestones").data ?? [];
  const notes = useCollection("projectNotes").data ?? [];
  const nowDay = today();
  const entries = useQuery(timeRangeQuery(addDays(nowDay, -29), nowDay)).data ?? [];
  const { toggleFocus } = useProjectActions();
  const [edit, setEdit] = useState<ProjectEditTarget>(null);
  const cy = currentYear();

  const live = liveProjects(sphereProjects(all, sphereId));
  const years = [...new Set([cy, ...live.flatMap((p) => projectAssignedYears(p, cy))])].sort();
  // A year that lost its last project is no longer offered
  const year = chosen !== null && years.includes(chosen) ? chosen : cy;
  const inYear = live.filter((p) => projectInYear(p, year, cy));
  const active = inYear.filter((p) => statusOf(p) === "active");
  const focus = active.filter((p) => projectInFocus(p, year, cy));
  const others = [
    ...active.filter((p) => !projectInFocus(p, year, cy)),
    ...inYear.filter((p) => statusOf(p) !== "active"),
  ];

  const caption = (p: ProjectRow, inFocus: boolean) =>
    projectCaption({
      project: p,
      tasks,
      entries,
      notes,
      milestones,
      nowDay,
      stages: projectStageCount(p.id, milestones, nowDay),
      sphereTitle: mainSphere(p, spheres)?.title,
      focus: inFocus,
    });

  /** The second line of a row */
  const line = (p: ProjectRow) => {
    const status = statusOf(p);
    if (status !== "active")
      return [PROJECT_STATUSES[status].t, p.closedAt ? dayMonth(dayOf(p.closedAt)) : ""]
        .filter(Boolean)
        .join(" · ");
    if (year > cy) {
      const from = continuedFrom(p, year, cy);
      return from ? `Continued from ${from}` : `New for ${year}`;
    }
    const { lead, signal } = caption(p, false);
    return [lead, signal?.text].filter(Boolean).join(" · ");
  };

  const newProject = (
    <button type="button" data-slot="sph-new" onClick={() => setEdit("new")}>
      + New project
    </button>
  );

  return (
    <div data-slot="sph-projects">
      {live.length ? (
        <>
          <div data-slot="sph-line">
            <h2 data-slot="pj-label">In focus</h2>
            <ProjectYears years={years} selected={year} onSelect={onYear} />
          </div>
          {focus.length ? (
            <div data-slot="pfocus" data-strip="">
              {focus.map((p) => (
                <ProjectCard
                  key={p.id}
                  project={p}
                  caption={caption(p, true)}
                  onToggleStar={() => toggleFocus(p, year)}
                />
              ))}
            </div>
          ) : null}
          {!inYear.length ? (
            <p data-slot="sph-hint">No projects in {year}.</p>
          ) : !focus.length && active.length ? (
            <p data-slot="sph-hint">Choose a project from this year to keep it here.</p>
          ) : null}
          {others.length ? (
            <>
              <div data-slot="sph-label">
                <h2 data-slot="pj-label">{focus.length ? "Other projects" : "All projects"}</h2>
                <span>{others.length}</span>
              </div>
              {others.map((p) => (
                <div
                  key={p.id}
                  data-slot="sph-row"
                  data-ended={statusOf(p) === "active" ? undefined : ""}
                >
                  <ProjectListRow
                    project={p}
                    color={mainSphere(p, spheres)?.color || FALLBACK_COLOR}
                    sub={line(p)}
                    onToggleStar={statusOf(p) === "active" ? () => toggleFocus(p, year) : undefined}
                  />
                </div>
              ))}
            </>
          ) : null}
          {newProject}
        </>
      ) : (
        <div data-slot="sph-empty">
          <h2>No projects yet</h2>
          <p>Start one here, or choose this sphere in the settings of a project.</p>
          <Button variant="ghost" onClick={() => setEdit("new")}>
            + New project
          </Button>
        </div>
      )}

      <ProjectEdit
        target={edit}
        onOpenChange={(open) => {
          if (!open) setEdit(null);
        }}
        projects={all}
        spheres={spheres}
        defaultYear={year}
        defaultSphereIds={[sphereId]}
      />
    </div>
  );
}
