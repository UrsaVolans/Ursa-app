// "Сферы" (Spheres) and "Проект" (Project) section in task sheet (#330, from task-sheet.tsx): sphere chips with "ещё… / свернуть" (more… / collapse)
// and project menu. State lives in task-sheet.tsx.
import { Icon } from "~/components/icons/icon";
import {
  Menu,
  MenuContent,
  MenuRadioGroup,
  MenuRadioItem,
  MenuTrigger,
} from "~/components/ui/menu";
import type { Row } from "~/data/collections";
import { cn } from "~/lib/utils";

type Sphere = Row<"spheres">;

export function SpheresBlock({
  visible,
  sphereById,
  selected,
  liveIds,
  shown,
  allOpen,
  onToggle,
  onShowAll,
  onCollapse,
  labelClassName = "mb-sp-5 mt-sp-3 text-small text-ink2",
  emptyText = "No spheres yet — task goes to Inbox",
}: {
  /** Spheres displayed in order. */
  visible: readonly string[];
  sphereById: ReadonlyMap<string, Sphere>;
  selected: ReadonlySet<string>;
  liveIds: readonly string[];
  /** Compact sphere row. */
  shown: ReadonlySet<string>;
  /** Expanded to show all spheres ("more…"). */
  allOpen: boolean;
  onToggle: (id: string) => void;
  onShowAll: () => void;
  onCollapse: () => void;
  /** Optional class override for the section heading (e.g. Habit sheet proximity spacing). */
  labelClassName?: string;
  /** Empty-state message when no spheres exist. */
  emptyText?: string;
}) {
  return (
    <>
      <p className={labelClassName}>Spheres</p>
      <div data-slot="chips" className="flex flex-wrap gap-sp-4">
        {visible.map((id) => {
          const sp = sphereById.get(id)!;
          const on = selected.has(id);
          return (
            <button
              key={id}
              type="button"
              data-slot="chip"
              aria-pressed={on}
              className={cn(
                "flex min-h-btn-m items-center gap-sp-4 rounded-pill border border-transparent bg-gray-soft px-sp-7 text-ui font-semibold",
                on && "border-chip-on-edge bg-chip-on-bg text-chip-on-ink",
              )}
              onClick={() => onToggle(id)}
            >
              <i aria-hidden="true" data-slot="sphere-dot" style={{ background: sp.color }} />
              <span>{sp.title}</span>
            </button>
          );
        })}
        {!allOpen && visible.length < liveIds.length ? (
          <button
            type="button"
            data-slot="chip"
            className="min-h-btn-m rounded-pill bg-gray-soft px-sp-7 text-ui font-semibold"
            onClick={onShowAll}
          >
            more…
          </button>
        ) : null}
        {allOpen && liveIds.some((id) => !shown.has(id)) ? (
          <button
            type="button"
            data-slot="chip"
            className="min-h-btn-m rounded-pill bg-gray-soft px-sp-7 text-ui font-semibold"
            onClick={onCollapse}
          >
            collapse
          </button>
        ) : null}
        {!liveIds.length ? <p className="m-0 text-small text-ink2">{emptyText}</p> : null}
      </div>
    </>
  );
}

export function ProjectBlock({
  project,
  projectId,
  projects,
  sphereById,
  projectSphereIds,
  onChange,
}: {
  /** Selected project (if not deleted). */
  project: Row<"projects"> | null | undefined;
  projectId: string | null;
  /** Projects shown in menu. */
  projects: readonly Row<"projects">[];
  sphereById: ReadonlyMap<string, Sphere>;
  projectSphereIds: (projectId: string) => string[];
  /** "" — "Без проекта" (No project). */
  onChange: (projectId: string) => void;
}) {
  return (
    <>
      <p className="mb-sp-5 mt-sp-3 text-small text-ink2">Project</p>
      <div data-slot="task-project" className="relative">
        <Menu>
          <MenuTrigger asChild>
            <button
              type="button"
              data-slot="chip"
              aria-pressed={!!project}
              className={cn(
                "flex max-w-full min-h-btn-m items-center gap-sp-4 rounded-pill border border-transparent bg-gray-soft px-sp-7 text-ui font-semibold",
                project && "border-chip-on-edge bg-chip-on-bg text-chip-on-ink",
              )}
            >
              <Icon name="navProjects" size={20} />
              <span className="truncate">
                {project ? project.title.trim() || "Untitled" : "No project"}
              </span>
              <span aria-hidden="true">⌄</span>
            </button>
          </MenuTrigger>
          <MenuContent label="Task project" size="s" align="start">
            <MenuRadioGroup value={projectId ?? ""} onValueChange={onChange}>
              <MenuRadioItem value="">No project</MenuRadioItem>
              {projects.map((p) => {
                const sps = projectSphereIds(p.id)
                  .map((id) => sphereById.get(id))
                  .filter(Boolean);
                return (
                  <MenuRadioItem key={p.id} value={p.id}>
                    <span className="flex flex-col">
                      <span>{p.title.trim() || "Untitled"}</span>
                      {sps.length ? <small>{sps.map((s) => s!.title).join(" · ")}</small> : null}
                    </span>
                  </MenuRadioItem>
                );
              })}
            </MenuRadioGroup>
          </MenuContent>
        </Menu>
      </div>
    </>
  );
}
