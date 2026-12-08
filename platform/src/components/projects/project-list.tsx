// Список проектов года: активные + секции заморожены/завершены/отменены — renderProjects.
import { type ReactNode, useCallback, useRef, useState } from "react";
import { Icon } from "~/components/icons/icon";
import { ProjectCard } from "~/components/projects/project-card";
import { useLongPressReorder } from "~/components/spheres/use-long-press-reorder";
import type { ProjectRow, ProjectStatus, Row } from "~/data/collections";
import { useRecords } from "~/data/use-data";
import {
  STATUS_SECTIONS,
  currentYear,
  liveProjects,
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
}: {
  projects: ProjectRow[];
  spheres: Row<"spheres">[];
  year: number;
  view: ProjView;
  /** Между активными и секциями «Заморожены…» — там в прототипе стоит «Добавить проект». */
  afterActive?: ReactNode;
}) {
  const { save } = useRecords("projects");
  const cy = currentYear();
  const inYear = liveProjects(projects).filter((p) => projectYear(p, cy) === year);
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
    enabled: view === "big",
    gapPx: 12,
    onReorder,
  });

  const grid = view === "grid";
  const listSlot = grid ? "pgrid" : "plist";

  return (
    <>
      <div ref={listRef} data-slot={listSlot}>
        {active.map((p) => (
          <ProjectCard key={p.id} project={p} spheres={spheres} grid={grid} />
        ))}
        {!active.length ? <p data-slot="nowhint">В {year} году активных проектов нет</p> : null}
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
                {items.map((p) => (
                  <ProjectCard key={p.id} project={p} spheres={spheres} grid={grid} />
                ))}
              </div>
            ) : null}
          </div>
        );
      })}
    </>
  );
}
