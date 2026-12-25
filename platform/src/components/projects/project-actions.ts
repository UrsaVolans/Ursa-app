// Actions of a project with "Undo", shared by the list of a year and the project screen.
import { toast } from "~/components/ui/toast";
import type { ProjectRow } from "~/data/collections";
import { useRecords } from "~/data/use-data";
import {
  currentYear,
  projectAssignedYears,
  projectFocusYears,
  projectInFocus,
  projectYear,
  removeFromYearPatch,
  toggleProjectFocusPatch,
} from "~/lib/projects";

export function useProjectActions() {
  const { save } = useRecords("projects");

  const toggleFocus = (p: ProjectRow, year: number) => {
    const cy = currentYear();
    const was = { focusYears: projectFocusYears(p, cy), starred: !!p.starred };
    const on = projectInFocus(p, year, cy);
    save({ id: p.id, ...toggleProjectFocusPatch(p, year, cy) });
    toast(on ? "Removed from focus" : "Added to focus", {
      action: { label: "Undo", run: () => save({ id: p.id, ...was }) },
    });
  };

  const removeFromYear = (p: ProjectRow, year: number) => {
    const cy = currentYear();
    const patch = removeFromYearPatch(p, year, cy);
    if (!patch) return;
    const was = {
      year: projectYear(p, cy),
      years: projectAssignedYears(p, cy),
      focusYears: projectFocusYears(p, cy),
      starred: !!p.starred,
    };
    save({ id: p.id, ...patch });
    toast(`Removed from ${year} (${patch.years.at(-1)} untouched)`, {
      action: { label: "Undo", run: () => save({ id: p.id, ...was }) },
    });
  };

  return { toggleFocus, removeFromYear };
}
