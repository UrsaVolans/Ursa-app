import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { CloudNotice } from "~/components/cloud-notice";
import { Icon } from "~/components/icons/icon";
import { ProjectEdit, type ProjectEditTarget } from "~/components/projects/project-edit";
import { ProjectList } from "~/components/projects/project-list";
import { ProjectYears } from "~/components/projects/project-years";
import { ProjectsDash } from "~/components/projects/projects-dash";
import { ProjectsPulldown } from "~/components/projects/projects-pulldown";
import { SkyArt } from "~/components/shell/sky-art";
import { AddButton } from "~/components/ui/add-button";
import { collectionQuery, useCollection } from "~/data/use-data";
import { currentYear, liveProjects, projectYear, projectYears } from "~/lib/projects";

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
  const [focusIds, setFocusIds] = useState<readonly string[] | null>(null);

  const years = projectYears(
    liveProjects(projects).map((p) => projectYear(p, cy)),
    year,
    cy,
  );

  const selectYear = (y: number) => {
    setYear(y);
    setFocusIds(null);
  };

  return (
    <section aria-label="Projects">
      <CloudNotice colls={["projects", "spheres", "tasks", "milestones", "projectNotes"]} />
      <SkyArt screen="projects" />
      <div data-slot="sky">
        <div data-slot="top" data-hero="">
          <h1>Projects</h1>
        </div>

        <ProjectYears years={years} selected={year} onSelect={selectYear} />
      </div>

      <ProjectsPulldown
        dash={
          <ProjectsDash
            year={year}
            projects={projects}
            focusIds={focusIds}
            onFocusAwaiting={(ids) => setFocusIds(ids.length ? ids : null)}
          />
        }
      >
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
            <AddButton
              className="mt-sp-4"
              icon={<Icon name="plus" size={19} stroke={2.2} />}
              onClick={() => setEdit("new")}
            >
              Add project
            </AddButton>
          }
        />
      </ProjectsPulldown>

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
