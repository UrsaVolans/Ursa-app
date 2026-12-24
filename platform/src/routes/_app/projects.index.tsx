import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { CloudNotice } from "~/components/cloud-notice";
import { Icon } from "~/components/icons/icon";
import { ProjectEdit, type ProjectEditTarget } from "~/components/projects/project-edit";
import { ProjectList } from "~/components/projects/project-list";
import { ProjectRolloverSheet } from "~/components/projects/project-rollover-sheet";
import { ProjectYears } from "~/components/projects/project-years";
import { ProjectsDash } from "~/components/projects/projects-dash";
import { Pulldown } from "~/components/shell/pulldown";
import { SkyArt } from "~/components/shell/sky-art";
import { AddButton } from "~/components/ui/add-button";
import { Button } from "~/components/ui/button";
import { collectionQuery, useCollection } from "~/data/use-data";
import {
  currentYear,
  liveProjects,
  projectAssignedYears,
  projectYears,
  rolloverCandidates,
} from "~/lib/projects";

// Projects: years, summary, quiet Wave 1 list, settings sheet (#565, #567).
export const Route = createFileRoute("/_app/projects/")({
  staticData: { view: "projects" },
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.prefetchQuery(collectionQuery("projects")),
      context.queryClient.prefetchQuery(collectionQuery("spheres")),
      context.queryClient.prefetchQuery(collectionQuery("tasks")),
      context.queryClient.prefetchQuery(collectionQuery("milestones")),
      context.queryClient.prefetchQuery(collectionQuery("projectNotes")),
    ]),
  component: Projects,
});

function Projects() {
  const { data: projectsData } = useCollection("projects");
  const { data: spheresData } = useCollection("spheres");
  const projects = projectsData ?? [];
  const spheres = spheresData ?? [];
  const cy = currentYear();

  const [year, setYear] = useState(cy);
  const [edit, setEdit] = useState<ProjectEditTarget>(null);
  const [rolloverOpen, setRolloverOpen] = useState(false);
  const [focusIds, setFocusIds] = useState<readonly string[] | null>(null);

  const years = projectYears(
    liveProjects(projects).flatMap((p) => projectAssignedYears(p, cy)),
    year,
    cy,
  );
  const rollover = rolloverCandidates(projects, year, cy);
  const hasRollover =
    rollover.prevFocus.length + rollover.prevOther.length + rollover.earlier.length > 0;

  const selectYear = (y: number) => {
    setYear(y);
    setFocusIds(null);
  };

  return (
    <section aria-label="Projects" data-main="projects">
      <SkyArt screen="projects" />
      <div data-slot="sky">
        <h1>Projects</h1>
        <ProjectYears years={years} selected={year} onSelect={selectYear} />
      </div>

      <Pulldown
        screen="projects"
        names={{
          closed: "Projects summary",
          open: "Back to projects",
          show: "Show projects summary",
          hide: "Hide projects summary",
        }}
        summary={
          <ProjectsDash
            year={year}
            projects={projects}
            focusIds={focusIds}
            onFocusAwaiting={(ids) => setFocusIds(ids.length ? ids : null)}
          />
        }
      >
        <CloudNotice colls={["projects", "spheres", "tasks", "milestones", "projectNotes"]} />
        {focusIds ? (
          <button type="button" data-slot="pd-focus" onClick={() => setFocusIds(null)}>
            Awaiting attention · Show all
          </button>
        ) : null}
        <ProjectList
          projects={projects}
          spheres={spheres}
          year={year}
          onlyIds={focusIds ? new Set(focusIds) : null}
          afterActive={
            <div className="mt-sp-4 flex flex-col gap-sp-4">
              <AddButton
                icon={<Icon name="plus" size={19} stroke={2.2} />}
                onClick={() => setEdit("new")}
              >
                Add project
              </AddButton>
              {hasRollover ? (
                <Button
                  variant="ghost"
                  data-slot="continue-year-btn"
                  onClick={() => setRolloverOpen(true)}
                >
                  Continue into {year}
                </Button>
              ) : null}
            </div>
          }
        />
      </Pulldown>

      <ProjectRolloverSheet
        open={rolloverOpen}
        onOpenChange={setRolloverOpen}
        year={year}
        projects={projects}
        spheres={spheres}
      />

      <ProjectEdit
        target={edit}
        onOpenChange={(open) => {
          if (!open) setEdit(null);
        }}
        projects={projects}
        spheres={spheres}
        defaultYear={year}
        onSavedYear={(y) => selectYear(y)}
      />
    </section>
  );
}
