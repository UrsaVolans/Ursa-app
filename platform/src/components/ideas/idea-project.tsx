// "→ Project" of an idea (#625): "New project" with the first line as the name and the rest as the
// vision. The idea goes under "Grown" once the project is saved; "Cancel" leaves it where it was.
import type { GrowingIdea } from "~/components/ideas/use-idea-growth";
import { ProjectEdit } from "~/components/projects/project-edit";
import { useCollection, useRecords } from "~/data/use-data";
import { ideaProjectText } from "~/lib/ideas";
import { currentYear } from "~/lib/projects";

export function IdeaProject({ idea, onClose }: { idea: GrowingIdea | null; onClose: () => void }) {
  const projects = useCollection("projects").data ?? [];
  const spheres = useCollection("spheres").data ?? [];
  const ideas = useRecords("ideas");
  return (
    <ProjectEdit
      target={idea ? "new" : null}
      onOpenChange={(open) => !open && onClose()}
      projects={projects}
      spheres={spheres}
      defaultYear={currentYear()}
      from={
        idea
          ? {
              key: `idea:${idea.id}`,
              ...ideaProjectText(idea.text),
              onCreated: (id) => ideas.save({ id: idea.id, grownKind: "project", grownId: id }),
            }
          : undefined
      }
    />
  );
}
