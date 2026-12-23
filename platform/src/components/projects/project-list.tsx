// Year project list (#567): starred In focus cards, quiet In progress rows, and folded shelves.
import { useQuery } from "@tanstack/react-query";
import { type ReactNode, useCallback, useRef, useState } from "react";
import { Icon } from "~/components/icons/icon";
import { ProjectFocusCard, ProjectListRow } from "~/components/projects/project-card";
import { useLongPressReorder } from "~/components/spheres/use-long-press-reorder";
import { toast } from "~/components/ui/toast";
import type { ProjectRow, Row } from "~/data/collections";
import { timeRangeQuery } from "~/data/sphere-activity";
import { useCollection, useRecords } from "~/data/use-data";
import { addDays, today } from "~/lib/dates";
import {
  PROJECT_SHELVES,
  type ProjectShelfKey,
  currentYear,
  liveProjects,
  projectInFocus,
  projectInYear,
  projectRowNotice,
  projectStageCount,
  statusOf,
  toggleProjectFocusPatch,
} from "~/lib/projects";

export function ProjectList({
  projects,
  spheres,
  year,
  afterActive,
  onlyIds = null,
  reorder = true,
}: {
  projects: ProjectRow[];
  spheres: Row<"spheres">[];
  year: number;
  /** Rendered between active projects and the folded status shelves ("Add project"). */
  afterActive?: ReactNode;
  /** When set, the list shows these projects as rows and ignores the year strip. */
  onlyIds?: ReadonlySet<string> | null;
  /** Long press reorders active rows; disabled on the sphere screen (subset of projects, #5). */
  reorder?: boolean;
}) {
  const { save } = useRecords("projects");
  const tasks = useCollection("tasks").data ?? [];
  const milestones = useCollection("milestones").data ?? [];
  const notes = useCollection("projectNotes").data ?? [];
  const cy = currentYear();
  const nowDay = today();
  const timeQ = useQuery(timeRangeQuery(addDays(nowDay, -29), nowDay));
  const entries = timeQ.data ?? [];

  const pool = liveProjects(projects).filter((p) => !onlyIds || onlyIds.has(p.id));
  const inYear = onlyIds ? pool : pool.filter((p) => projectInYear(p, year, cy));
  const active = inYear.filter((p) => statusOf(p) === "active");
  const inFocus = onlyIds ? [] : active.filter((p) => projectInFocus(p, year, cy));
  const restActive = onlyIds ? active : active.filter((p) => !projectInFocus(p, year, cy));

  const listRef = useRef<HTMLDivElement>(null);
  const [openSecs, setOpenSecs] = useState<Set<ProjectShelfKey>>(() => new Set());

  const onReorder = useCallback(
    (ids: string[]) => {
      const idSet = new Set(ids);
      const focusFirst = liveProjects(projects)
        .filter((p) => p.starred && statusOf(p) === "active" && !idSet.has(p.id))
        .map((p) => p.id);
      const ordered = [...focusFirst, ...ids];
      ordered.forEach((id, i) => {
        const p = projects.find((x) => x.id === id);
        if (p) save({ id, order: i + 1 });
      });
    },
    [projects, save],
  );

  useLongPressReorder({
    listRef,
    itemSelector: onlyIds ? '[data-slot="prow"]' : '[data-slot="pfocus-card"]',
    enabled: reorder && Boolean(onlyIds),
    gapPx: 0,
    onReorder,
  });

  const restoreProject = (p: ProjectRow) => {
    const prevStatus = statusOf(p);
    const prevClosedAt = p.closedAt ?? null;
    const label = p.title.trim() || "Project";
    const verb = prevStatus === "frozen" ? "resumed" : "restored";
    save({ id: p.id, status: "active", closedAt: null });
    toast(`${label} — ${verb}`, {
      action: {
        label: "Undo",
        run: () => save({ id: p.id, status: prevStatus, closedAt: prevClosedAt }),
      },
    });
  };

  const renderRow = (p: ProjectRow, opts?: { shelf?: ProjectShelfKey }) => (
    <ProjectListRow
      key={p.id}
      project={p}
      spheres={spheres}
      stages={projectStageCount(p.id, milestones, nowDay)}
      notice={projectRowNotice({
        project: p,
        tasks,
        entries,
        notes,
        milestones,
        nowDay,
      })}
      showStatus={opts?.shelf === "archive"}
      onRestore={opts?.shelf ? () => restoreProject(p) : undefined}
      restoreLabel={opts?.shelf === "frozen" ? "Resume" : opts?.shelf ? "Restore" : undefined}
    />
  );

  const toggleStar = (p: ProjectRow) => {
    save({ id: p.id, ...toggleProjectFocusPatch(p, year, cy) });
  };

  return (
    <>
      {inFocus.length ? (
        <div data-slot="pfocus-sec">
          <div data-slot="psec-head">
            <h2>In focus</h2>
            <span>{inFocus.length}</span>
          </div>
          <div data-slot="pfocus" data-strip={inFocus.length > 1 ? "multi" : "single"}>
            {inFocus.map((p) => (
              <ProjectFocusCard
                key={p.id}
                project={p}
                spheres={spheres}
                stages={projectStageCount(p.id, milestones, nowDay)}
                starred
                onToggleStar={() => toggleStar(p)}
              />
            ))}
          </div>
        </div>
      ) : null}

      {restActive.length || !inFocus.length ? (
        <div data-slot="pactive-sec">
          <div data-slot="psec-head">
            <h2>{onlyIds ? "Awaiting attention" : `In progress · ${year}`}</h2>
            {restActive.length ? <span>{restActive.length}</span> : null}
          </div>
          {onlyIds ? (
            <div ref={listRef} data-slot="plist">
              {restActive.map((p) => renderRow(p))}
              {!restActive.length ? <p data-slot="nowhint">No projects in this view</p> : null}
            </div>
          ) : restActive.length ? (
            <div ref={listRef} data-slot="pfocus" data-gallery="">
              {restActive.map((p) => (
                <ProjectFocusCard
                  key={p.id}
                  project={p}
                  spheres={spheres}
                  stages={projectStageCount(p.id, milestones, nowDay)}
                  starred={false}
                  onToggleStar={() => toggleStar(p)}
                />
              ))}
            </div>
          ) : (
            <p data-slot="nowhint">{`No active projects in ${year}`}</p>
          )}
        </div>
      ) : null}

      {afterActive}

      <div data-slot="pshelves">
        {PROJECT_SHELVES.map(({ key, name, statuses }) => {
          const items = inYear.filter((p) => statuses.includes(statusOf(p)));
          if (!items.length) return null;
          const open = openSecs.has(key);
          return (
            <div key={key} data-slot="psec" data-shelf={key}>
              <button
                type="button"
                data-slot="pshelf"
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
                <Icon name="chevronDown" size={14} stroke={2} />
                <h2>{name}</h2>
                <span className="count">{items.length}</span>
              </button>
              {open ? (
                <div data-slot="plist" data-shelf-list="">
                  {items.map((p) => renderRow(p, { shelf: key }))}
                </div>
              ) : null}
            </div>
          );
        })}
      </div>
    </>
  );
}
