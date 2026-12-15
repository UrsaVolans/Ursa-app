// Sphere projects (#5): grouped by year, matching Projects — reuses the same year strip (year-strip)
// and card list (project-list → project-card). Projects in multiple spheres appear in each. "Add project"
// starts a new project pre-linked to this sphere. Long-press reordering is disabled here (global across projects).
import { useState } from "react";
import { Icon } from "~/components/icons/icon";
import { ProjectEdit, type ProjectEditTarget } from "~/components/projects/project-edit";
import { ProjectList } from "~/components/projects/project-list";
import { YearStrip } from "~/components/projects/year-strip";
import { AddButton } from "~/components/ui/add-button";
import { Round } from "~/components/ui/button";
import type { Row } from "~/data/collections";
import { useCollection } from "~/data/use-data";
import { currentYear, liveProjects, projectYear, readProjView } from "~/lib/projects";
import { sphereProjects } from "~/lib/spheres";

export function SphereProjects({
  sphereId,
  spheres,
}: {
  sphereId: string;
  spheres: Row<"spheres">[];
}) {
  const all = useCollection("projects").data ?? [];
  const projects = sphereProjects(all, sphereId);
  const cy = currentYear();

  const [year, setYear] = useState(cy);
  const [motionNonce, setMotionNonce] = useState(0);
  // Card view mode comes from Projects; no separate toggle needed here.
  const [view] = useState(() => readProjView());
  const [edit, setEdit] = useState<ProjectEditTarget>(null);

  const live = liveProjects(projects);
  const yearsHint = live.map((p) => projectYear(p, cy));
  const inYear = live.filter((p) => projectYear(p, cy) === year).length;

  const selectYear = (y: number, opts?: { pop?: boolean }) => {
    setYear(y);
    if (opts?.pop) setMotionNonce((n) => n + 1);
  };

  return (
    <div data-slot="pjsec" className="pjsec" data-sec="projects">
      <div className="parthead">
        <h2>
          ПРОЕКТЫ
          {inYear ? <span className="count">{inYear}</span> : null}
        </h2>
        {year !== cy ? (
          <Round size="m" aria-label="Текущий год" onClick={() => selectYear(cy, { pop: true })}>
            <Icon name="undo" size={20} stroke={2} />
          </Round>
        ) : null}
      </div>

      <YearStrip
        selected={year}
        motionNonce={motionNonce}
        yearsHint={yearsHint}
        onSelect={selectYear}
      />

      <ProjectList
        projects={projects}
        spheres={spheres}
        year={year}
        view={view}
        reorder={false}
        afterActive={
          <AddButton
            className="mt-sp-4"
            icon={<Icon name="plus" size={19} stroke={2.2} />}
            onClick={() => setEdit("new")}
          >
            Добавить проект
          </AddButton>
        }
      />

      <ProjectEdit
        target={edit}
        onOpenChange={(open) => {
          if (!open) setEdit(null);
        }}
        projects={all}
        spheres={spheres}
        defaultYear={year}
        onSavedYear={(y) => selectYear(y)}
        defaultSphereIds={[sphereId]}
      />
    </div>
  );
}
