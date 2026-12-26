// Sheet of a project: "New project", or "Project settings" of an existing one. The two forms are in
// new-project-form.tsx and project-settings-form.tsx.
import { useState } from "react";
import { NewProjectForm, type NewProjectSource } from "~/components/projects/new-project-form";
import { ProjectSettingsForm } from "~/components/projects/project-settings-form";
import { SheetFrame } from "~/components/ui/sheet";
import type { ProjectRow, Row } from "~/data/collections";

export type ProjectEditTarget = { id: string } | "new" | null;

export function ProjectEdit({
  target,
  onOpenChange,
  projects,
  spheres,
  defaultYear,
  defaultSphereIds,
  from,
  onDeleted,
}: {
  target: ProjectEditTarget;
  onOpenChange: (open: boolean) => void;
  projects: ProjectRow[];
  spheres: Row<"spheres">[];
  /** Year of the board a new project is opened from */
  defaultYear: number;
  /** Initial spheres when creating a project from "+" on the sphere screen (#5). */
  defaultSphereIds?: string[];
  /** What a new project is filled in from (an idea, #625) */
  from?: NewProjectSource;
  /** After "Delete project" in the settings */
  onDeleted?: () => void;
}) {
  // The content stays while the sheet slides away; every opening starts anew
  const [shown, setShown] = useState<{
    target: ProjectEditTarget;
    from?: NewProjectSource;
    n: number;
  }>({
    target: null,
    n: 0,
  });
  if (target && target !== shown.target) setShown({ target, from, n: shown.n + 1 });

  const editing =
    shown.target && shown.target !== "new"
      ? projects.find((p) => p.id === (shown.target as { id: string }).id)
      : undefined;
  const close = () => onOpenChange(false);

  return (
    <SheetFrame
      open={target !== null}
      onOpenChange={onOpenChange}
      split
      className="max-h-sheet-task"
    >
      {shown.target === "new" ? (
        <NewProjectForm
          key={shown.n}
          projects={projects}
          spheres={spheres}
          defaultYear={defaultYear}
          defaultSphereIds={defaultSphereIds}
          from={shown.from}
          onClose={close}
        />
      ) : editing ? (
        <ProjectSettingsForm
          key={shown.n}
          project={editing}
          spheres={spheres}
          onClose={close}
          onDeleted={onDeleted}
        />
      ) : null}
    </SheetFrame>
  );
}
