// "Continue into YYYY" year rollover chooser sheet (study 165 A, #599):
// Nothing preselected; previous year's Focus leads, followed by other previous-year projects
// and earlier skipped years. Continues projects into `year` without auto-starring Focus.
import { useState } from "react";
import { Icon, PickIcon } from "~/components/icons/icon";
import { Button } from "~/components/ui/button";
import { Sheet } from "~/components/ui/sheet";
import { toast } from "~/components/ui/toast";
import type { ProjectRow, Row } from "~/data/collections";
import { useRecords } from "~/data/use-data";
import {
  continueProjectIntoYearPatch,
  currentYear,
  mainSphere,
  projectAssignedYears,
  rolloverCandidates,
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
  const cy = currentYear();
  const [picked, setPicked] = useState<Set<string>>(() => new Set());
  const groups = rolloverCandidates(projects, year, cy);
  const total = groups.prevFocus.length + groups.prevOther.length + groups.earlier.length;

  const toggle = (id: string) => {
    setPicked((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const apply = () => {
    const selected = projects.filter((p) => picked.has(p.id));
    if (!selected.length) return;
    const prevState = selected.map((p) => ({
      id: p.id,
      years: p.years ?? null,
      focusYears: p.focusYears ?? null,
    }));
    for (const p of selected) {
      save({ id: p.id, ...continueProjectIntoYearPatch(p, year, cy) });
    }
    setPicked(new Set());
    onOpenChange(false);
    toast(
      selected.length === 1
        ? `Continued into ${year}`
        : `Continued ${selected.length} projects into ${year}`,
      {
        action: {
          label: "Undo",
          run: () => {
            for (const prev of prevState) {
              save({ id: prev.id, years: prev.years, focusYears: prev.focusYears });
            }
          },
        },
      },
    );
  };

  const renderGroup = (label: string, items: ProjectRow[]) => {
    if (!items.length) return null;
    return (
      <div className="flex flex-col gap-sp-3">
        <p className="m-0 text-tiny font-semibold tracking-[0.08em] uppercase text-ink3">{label}</p>
        {items.map((p) => {
          const on = picked.has(p.id);
          const sp = mainSphere(p, spheres);
          const yrs = projectAssignedYears(p, cy);
          return (
            <button
              key={p.id}
              type="button"
              role="checkbox"
              aria-checked={on}
              data-slot="rollover-row"
              onClick={() => toggle(p.id)}
              className="flex items-center gap-sp-5 rounded-card border border-edge bg-card px-sp-6 py-sp-5 text-left"
            >
              <span
                className="grid size-btn-s flex-none place-items-center rounded-pill border border-edge"
                style={on ? { background: "var(--sel)", color: "var(--sel-ink)" } : undefined}
                aria-hidden="true"
              >
                {on ? <Icon name="check" size={14} stroke={2.6} /> : null}
              </span>
              <PickIcon name={p.icon} size={18} />
              <span className="min-w-0 flex-1">
                <b className="block truncate text-body font-medium text-ink">
                  {p.title.trim() || "Untitled"}
                </b>
                <small className="block truncate text-small text-ink3">
                  {[sp?.title, yrs.join(" · ")].filter(Boolean).join(" · ")}
                </small>
              </span>
            </button>
          );
        })}
      </div>
    );
  };

  return (
    <Sheet
      open={open}
      onOpenChange={(o) => {
        if (!o) setPicked(new Set());
        onOpenChange(o);
      }}
      title={`Continue into ${year}`}
    >
      <div data-slot="rollover-sheet" className="flex flex-col gap-sp-6">
        <p className="m-0 text-small leading-[1.5] text-ink2">
          Choose projects to carry into {year}. Past years stay untouched, and Focus is chosen
          separately on the {year} board.
        </p>
        {total === 0 ? (
          <p className="m-0 text-small text-ink3">No earlier projects to continue.</p>
        ) : (
          <>
            {renderGroup(`${year - 1} in focus`, groups.prevFocus)}
            {renderGroup(`Other ${year - 1} projects`, groups.prevOther)}
            {renderGroup("Earlier years", groups.earlier)}
            <Button disabled={picked.size === 0} onClick={apply}>
              {picked.size > 0
                ? `Continue ${picked.size} into ${year}`
                : `Choose projects for ${year}`}
            </Button>
          </>
        )}
      </div>
    </Sheet>
  );
}
