// "Continue into YYYY": projects of earlier years to carry into a board. Nothing is preselected and
// nothing gets a star. Target: docs/design-reference.md, "Boards of the years".
import { useState } from "react";
import { Icon } from "~/components/icons/icon";
import { Button } from "~/components/ui/button";
import { Sheet } from "~/components/ui/sheet";
import { toast } from "~/components/ui/toast";
import type { ProjectRow, Row } from "~/data/collections";
import { useCollection, useRecords } from "~/data/use-data";
import { stagePath } from "~/lib/milestones";
import {
  continueProjectIntoYearPatch,
  currentYear,
  mainSphere,
  projectAssignedYears,
  projectInYear,
  rolloverCandidates,
  rolloverCaption,
  statusOf,
} from "~/lib/projects";

export function ProjectRolloverSheet({
  open,
  onOpenChange,
  year,
  projects,
  spheres,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  year: number;
  projects: ProjectRow[];
  spheres: Row<"spheres">[];
}) {
  const { save } = useRecords("projects");
  const milestones = useCollection("milestones").data ?? [];
  const cy = currentYear();
  const [picked, setPicked] = useState<ReadonlySet<string>>(() => new Set());
  const { prevFocus, prevOther, earlier } = rolloverCandidates(projects, year, cy);
  const earlierYears = [
    ...new Set(
      earlier.map((p) => Math.max(...projectAssignedYears(p, cy).filter((y) => y < year - 1))),
    ),
  ].sort((a, b) => b - a);
  const groups = [
    { label: `${year - 1} focus`, items: prevFocus },
    { label: `Other ${year - 1} projects`, items: prevOther },
    { label: `Earlier years · ${earlierYears.join(", ")}`, items: earlier },
  ].filter((g) => g.items.length);
  // Only what can still be chosen counts, whatever happened while the sheet was open
  const chosen = projects.filter((p) => picked.has(p.id) && !projectInYear(p, year, cy));
  const count = `${chosen.length} ${chosen.length === 1 ? "project" : "projects"}`;

  const close = (next: boolean) => {
    if (!next) setPicked(new Set());
    onOpenChange(next);
  };

  const toggle = (id: string) =>
    setPicked((prev) => {
      const next = new Set(prev);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  const apply = () => {
    if (!chosen.length) return;
    const was = chosen.map((p) => ({
      id: p.id,
      years: p.years ?? null,
      focusYears: p.focusYears ?? null,
    }));
    for (const p of chosen) save({ id: p.id, ...continueProjectIntoYearPatch(p, year, cy) });
    close(false);
    toast(`Added ${count} to ${year}`, {
      action: { label: "Undo", run: () => was.forEach((patch) => save(patch)) },
    });
  };

  return (
    <Sheet
      open={open}
      onOpenChange={close}
      title={`Continue into ${year}`}
      bodyClassName="roll-body"
      foot={
        <div data-slot="roll-foot">
          <Button disabled={!chosen.length} onClick={apply}>
            {chosen.length ? `Continue ${count} into ${year}` : "Select projects to continue"}
          </Button>
        </div>
      }
    >
      <p data-slot="roll-hint">
        Nothing is chosen for you. Pick projects for {year}, then set the focus on the {year} board.
      </p>
      {groups.map(({ label, items }) => (
        <div key={label} data-slot="roll-group" role="group" aria-label={label}>
          <h4>{label}</h4>
          {items.map((p) => {
            const already = projectInYear(p, year, cy);
            const on = !already && picked.has(p.id);
            return (
              <button
                key={p.id}
                type="button"
                role="checkbox"
                aria-checked={on}
                disabled={already}
                data-slot="roll-row"
                onClick={() => toggle(p.id)}
              >
                <i aria-hidden="true">{on ? <Icon name="check" size={12} stroke={2.6} /> : null}</i>
                <span>
                  <b>{p.title.trim() || "Untitled"}</b>
                  <small>
                    {already
                      ? `Already in ${year}`
                      : rolloverCaption({
                          status: statusOf(p),
                          sphereTitle: mainSphere(p, spheres)?.title,
                          path: stagePath(p, milestones),
                        })}
                  </small>
                </span>
              </button>
            );
          })}
        </div>
      ))}
    </Sheet>
  );
}
