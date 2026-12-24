// Sheet "Project status" and the change of a status with "Undo".
import { Icon } from "~/components/icons/icon";
import { Sheet } from "~/components/ui/sheet";
import { toast } from "~/components/ui/toast";
import type { ProjectRow } from "~/data/collections";
import { requestAutoshiftAgain } from "~/data/use-autoshift";
import { useCloud, useRecords } from "~/data/use-data";
import { PROJECT_STATUSES, closedAtForStatus, statusOf, toggleProjectStatus } from "~/lib/projects";

type ProjectStatus = keyof typeof PROJECT_STATUSES;

const STATUS_OPTIONS: { key: ProjectStatus; desc: string }[] = [
  { key: "active", desc: "Active work on this year's board" },
  { key: "done", desc: "Finished and kept on the Completed shelf" },
  { key: "frozen", desc: "Paused for now — easy to resume anytime" },
  { key: "closed", desc: "Wrapped up without finishing — no failure" },
  { key: "cancelled", desc: "Decided not to pursue" },
];

export function useProjectStatus(project: ProjectRow | undefined) {
  const projects = useRecords("projects");
  const cloud = useCloud(["projects"]);
  /** true: done, or nothing to change */
  return (pressed: ProjectStatus): boolean => {
    if (!project || !cloud.ok) {
      if (!cloud.ok) toast(`Cloud offline (${cloud.reason}) — nothing saved`);
      return false;
    }
    const prevStatus = statusOf(project);
    const prevClosedAt = project.closedAt ?? null;
    const next = pressed === "active" ? "active" : toggleProjectStatus(prevStatus, pressed);
    if (next === prevStatus) return true;
    projects.save({
      id: project.id,
      status: next,
      closedAt: closedAtForStatus(next, project),
    });
    if (next === "active") requestAutoshiftAgain();
    toast(`Status: ${PROJECT_STATUSES[next].t}`, {
      action: {
        label: "Undo",
        run: () => {
          projects.save({ id: project.id, status: prevStatus, closedAt: prevClosedAt });
          if (prevStatus === "active") requestAutoshiftAgain();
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
  const setStatus = useProjectStatus(project);
  const cur = statusOf(project);

  return (
    <Sheet open={open} onOpenChange={onOpenChange} title="Project status">
      <div data-slot="pstatus-list">
        {STATUS_OPTIONS.map(({ key, desc }) => {
          const meta = PROJECT_STATUSES[key];
          const active = cur === key;
          return (
            <button
              key={key}
              type="button"
              data-slot="pstatus-opt"
              data-pjbtn={key}
              className={`st-${key}`}
              aria-pressed={active}
              onClick={() => {
                if (setStatus(key)) onOpenChange(false);
              }}
            >
              <span data-slot="pstatus-ic" aria-hidden="true">
                <Icon name={meta.icon} size={18} stroke={2} />
              </span>
              <span data-slot="pstatus-body">
                <b>{meta.t}</b>
                <small>{desc}</small>
              </span>
              {active ? <Icon name="check" size={18} stroke={2.4} /> : null}
            </button>
          );
        })}
      </div>
    </Sheet>
  );
}
