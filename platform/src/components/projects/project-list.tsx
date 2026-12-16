// Year project list: active + frozen/completed/cancelled sections (renderProjects in the prototype).
import { type ReactNode, useCallback, useRef, useState } from "react";
import { Icon } from "~/components/icons/icon";
import { ProjectCard } from "~/components/projects/project-card";
import { useVariant } from "~/components/settings/use-variant";
import { useLongPressReorder } from "~/components/spheres/use-long-press-reorder";
import type { ProjectRow, ProjectStatus, Row } from "~/data/collections";
import { useCollection, useRecords } from "~/data/use-data";
import { useProjectMinutes } from "~/data/use-project-time";
import {
  STATUS_SECTIONS,
  currentYear,
  liveProjects,
  projectCardTaskProgress,
  projectStats,
  projectYear,
  statusOf,
  type ProjView,
} from "~/lib/projects";
export function ProjectList({
  projects,
  spheres,
  year,
  view,
  afterActive,
  onlyIds = null,
  reorder = true,
}: {
  projects: ProjectRow[];
  spheres: Row<"spheres">[];
  year: number;
  view: ProjView;
  /** Rendered between active projects and the "Заморожены…" (Frozen…) sections, where "Добавить проект" (Add project) sits in the prototype. */
  afterActive?: ReactNode;
  /** When set, the list shows these projects and ignores the year strip. */
  onlyIds?: ReadonlySet<string> | null;
  /** Long press reorders projects globally; disabled on the sphere screen (subset of projects, #5). */
  reorder?: boolean;
}) {
  const { save } = useRecords("projects");
  const tasks = useCollection("tasks").data ?? [];
  const minutesByTask = useProjectMinutes();
  const [cardVariant] = useVariant("projectCards");
  const compact = cardVariant === "compact";
  const cy = currentYear();
  const pool = liveProjects(projects).filter((p) => !onlyIds || onlyIds.has(p.id));
  const inYear = onlyIds ? pool : pool.filter((p) => projectYear(p, cy) === year);
  const active = inYear.filter((p) => statusOf(p) === "active");
  const listRef = useRef<HTMLDivElement>(null);
  const [openSecs, setOpenSecs] = useState<Set<ProjectStatus>>(() => new Set());

  const onReorder = useCallback(
    (ids: string[]) => {
      ids.forEach((id, i) => {
        const p = projects.find((x) => x.id === id);
        if (p) save({ id, order: i + 1 });
      });
    },
    [projects, save],
  );

  useLongPressReorder({
    listRef,
    itemSelector: "[data-project-card]",
    enabled: reorder && (compact || view === "big"),
    gapPx: 12,
    onReorder,
  });

  const grid = !compact && view === "grid";
  const listSlot = grid ? "pgrid" : "plist";
  const card = (p: ProjectRow) => (
    <ProjectCard
      key={p.id}
      project={p}
      spheres={spheres}
      stats={projectStats(p.id, tasks, minutesByTask)}
      taskProgress={compact ? projectCardTaskProgress(p.id, tasks) : undefined}
      grid={grid}
      compact={compact}
    />
  );

  return (
    <>
      <div ref={listRef} data-slot={listSlot}>
        {active.map(card)}
        {!active.length ? (
          <p data-slot="nowhint">
            {onlyIds ? "No projects in this view" : `No active projects in ${year}`}
          </p>
        ) : null}
      </div>
      {afterActive}

      {STATUS_SECTIONS.map(({ key, name }) => {
        const items = inYear.filter((p) => p.status === key);
        if (!items.length) return null;
        const open = openSecs.has(key);
        return (
          <div key={key} data-slot="psec">
            <button
              type="button"
              className="parthead"
              aria-expanded={open}
              onClick={() => {
                setOpenSecs((prev) => {
                  const next = new Set(prev);
                  if (next.has(key)) next.delete(key);
                  else next.add(key);
                  return next;
                });
              }}
            >
              <span
                className="round grid size-btn-m flex-none place-items-center rounded-pill bg-gray-soft"
                aria-hidden="true"
              >
                <Icon name={open ? "chevronUp" : "chevronDown"} size={16} stroke={2.2} />
              </span>
              <h2>
                {name.toUpperCase()}
                <span className="count">{items.length}</span>
              </h2>
            </button>
            {open ? (
              <div data-slot={listSlot} className="mt-sp-2">
                {items.map(card)}
              </div>
            ) : null}
          </div>
        );
      })}
    </>
  );
}
