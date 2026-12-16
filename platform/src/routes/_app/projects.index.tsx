import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { CloudNotice } from "~/components/cloud-notice";
import { Icon } from "~/components/icons/icon";
import { MonthBar } from "~/components/projects/month-bar";
import { ProjectEdit, type ProjectEditTarget } from "~/components/projects/project-edit";
import { ProjectList } from "~/components/projects/project-list";
import { YearStrip } from "~/components/projects/year-strip";
import { AddButton } from "~/components/ui/add-button";
import { Round } from "~/components/ui/button";
import { useVariant } from "~/components/settings/use-variant";
import { collectionQuery, useCollection } from "~/data/use-data";
import {
  currentYear,
  liveProjects,
  projectYear,
  readProjView,
  writeProjView,
  type ProjView,
} from "~/lib/projects";

// Projects: list, year strip, settings sheet (P5.8, #196). Reference: prototype
export const Route = createFileRoute("/_app/projects/")({
  staticData: { view: "projects" },
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.prefetchQuery(collectionQuery("projects")),
      context.queryClient.prefetchQuery(collectionQuery("spheres")),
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
  const [motionNonce, setMotionNonce] = useState(0);
  const [view, setView] = useState<ProjView>(() => readProjView());
  const [projectCardVariant] = useVariant("projectCards");
  const [edit, setEdit] = useState<ProjectEditTarget>(null);

  const yearsHint = liveProjects(projects).map((p) => projectYear(p, cy));

  const selectYear = (y: number, opts?: { pop?: boolean }) => {
    setYear(y);
    if (opts?.pop) setMotionNonce((n) => n + 1);
  };

  const setViewMode = (v: ProjView) => {
    setView(v);
    writeProjView(v);
  };

  return (
    <section aria-label="Projects">
      <CloudNotice colls={["projects", "spheres"]} />
      {/* sky and panel anchor Theme D (theme-d.css); plain wrappers in themes A–C */}
      <div data-slot="sky">
        <div data-slot="top">
          <h1>Projects</h1>
          {year !== cy ? (
            <Round aria-label="Current year" onClick={() => selectYear(cy, { pop: true })}>
              <Icon name="undo" size={22} stroke={2} />
            </Round>
          ) : null}
          {projectCardVariant === "default" ? (
            <div data-slot="viewsw" role="group" aria-label="List view">
              <Round
                aria-label="Large cards"
                className="shadow-none aria-pressed:bg-sel-strong aria-pressed:text-sel-ink"
                aria-pressed={view === "big"}
                onClick={() => setViewMode("big")}
              >
                <Icon name="viewBig" size={20} stroke={1.8} />
              </Round>
              <Round
                aria-label="Two-column grid"
                className="shadow-none aria-pressed:bg-sel-strong aria-pressed:text-sel-ink"
                aria-pressed={view === "grid"}
                onClick={() => setViewMode("grid")}
              >
                <Icon name="viewGrid" size={20} stroke={1.8} />
              </Round>
            </div>
          ) : null}
        </div>

        <YearStrip
          selected={year}
          motionNonce={motionNonce}
          yearsHint={yearsHint}
          onSelect={selectYear}
        />
        <MonthBar year={year} />
      </div>

      <div data-slot="panel">
        <ProjectList
          projects={projects}
          spheres={spheres}
          year={year}
          view={view}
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
      </div>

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
