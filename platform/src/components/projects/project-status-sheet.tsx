// Sheet "Project status": a tap saves and closes. Also the change of a status with "Undo", shared by
// the project screen and the shelves. Target: docs/design-reference.md, "Project status".
import { Icon } from "~/components/icons/icon";
import { Sheet } from "~/components/ui/sheet";
import { toast } from "~/components/ui/toast";
import type { ProjectRow, ProjectStatus } from "~/data/collections";
import { requestAutoshiftAgain } from "~/data/use-autoshift";
import { useCloud, useRecords } from "~/data/use-data";
import { PROJECT_STATUSES, closedAtForStatus, projectScreenYear, statusOf } from "~/lib/projects";

const OPTIONS: { key: ProjectStatus; text: (year: number) => string }[] = [
  { key: "active", text: (year) => `Active project on your ${year} list` },
  { key: "frozen", text: () => "Paused for now, easy to resume later" },
  { key: "done", text: (year) => `Finished, stays in your ${year} record` },
  { key: "closed", text: () => "Ended unfinished, without calling it failed" },
  { key: "cancelled", text: () => "Dropped, history and notes stay in the archive" },
];

export function useProjectStatus() {
  const projects = useRecords("projects");
  const cloud = useCloud(["projects"]);
  /** true: done, or nothing to change */
  return (project: ProjectRow, next: ProjectStatus): boolean => {
    if (!cloud.ok) {
      toast(`Cloud offline (${cloud.reason}) — nothing saved`);
      return false;
    }
    const was = { status: statusOf(project), closedAt: project.closedAt ?? null };
    if (next === was.status) return true;
    projects.save({ id: project.id, status: next, closedAt: closedAtForStatus(next, project) });
    if (next === "active") requestAutoshiftAgain();
    const word = PROJECT_STATUSES[next].t.toLowerCase();
    toast(`${project.title.trim() || "Project"}: Marked ${word}`, {
      action: {
        label: "Undo",
        run: () => {
          projects.save({ id: project.id, ...was });
          if (was.status === "active") requestAutoshiftAgain();
        },
      },
    });
    return true;
  };
}

export function ProjectStatusSheet({
  project,
  open,
  onOpenChange,
}: {
  project: ProjectRow;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const setStatus = useProjectStatus();
  const current = statusOf(project);
  const year = projectScreenYear(project);

  return (
    <Sheet open={open} onOpenChange={onOpenChange} title={project.title.trim() || "Untitled"}>
      <p data-slot="pst-hint">
        History, notes and tasks are always kept. Ending a project hides its deadline.
      </p>
      <div data-slot="pst-list">
        {OPTIONS.map(({ key, text }) => (
          <button
            key={key}
            type="button"
            data-status={key}
            aria-pressed={current === key}
            onClick={() => {
              if (setStatus(project, key)) onOpenChange(false);
            }}
          >
            <Icon name={PROJECT_STATUSES[key].icon} size={19} stroke={1.9} />
            <span>
              <b>{PROJECT_STATUSES[key].t}</b>
              <small>{text(year)}</small>
            </span>
            {current === key ? <Icon name="check" size={17} stroke={2.2} data-tick="" /> : null}
          </button>
        ))}
      </div>
    </Sheet>
  );
}
