// «Сферы» и «Проект» в шторке дела (#330, из task-sheet.tsx): чипы сфер с «ещё… / свернуть»
// и меню проекта. Состояние — в task-sheet.tsx.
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
}: {
  /** Сферы в ряду по порядку. */
  visible: readonly string[];
  sphereById: ReadonlyMap<string, Sphere>;
  selected: ReadonlySet<string>;
  liveIds: readonly string[];
  /** Сферы компактного ряда. */
  shown: ReadonlySet<string>;
  /** Открыты все сферы («ещё…»). */
  allOpen: boolean;
  onToggle: (id: string) => void;
  onShowAll: () => void;
  onCollapse: () => void;
}) {
  return (
    <>
      <p className="mb-sp-5 mt-sp-3 text-small text-ink2">Сферы</p>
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
                "flex min-h-btn-m items-center gap-sp-4 rounded-pill bg-gray-soft px-sp-7 text-ui font-semibold",
                on && "bg-sel text-white",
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
            ещё…
          </button>
        ) : null}
        {allOpen && liveIds.some((id) => !shown.has(id)) ? (
          <button
            type="button"
            data-slot="chip"
            className="min-h-btn-m rounded-pill bg-gray-soft px-sp-7 text-ui font-semibold"
            onClick={onCollapse}
          >
            свернуть
          </button>
        ) : null}
        {!liveIds.length ? (
          <p className="m-0 text-small text-ink2">Сфер пока нет — дело попадёт во входящие</p>
        ) : null}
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
  /** Выбранный проект (если не удалён). */
  project: Row<"projects"> | null | undefined;
  projectId: string | null;
  /** Проекты в меню. */
  projects: readonly Row<"projects">[];
  sphereById: ReadonlyMap<string, Sphere>;
  projectSphereIds: (projectId: string) => string[];
  /** "" — «Без проекта». */
  onChange: (projectId: string) => void;
}) {
  return (
    <>
      <p className="mb-sp-5 mt-sp-3 text-small text-ink2">Проект</p>
      <div data-slot="task-project" className="relative">
        <Menu>
          <MenuTrigger asChild>
            <button
              type="button"
              data-slot="chip"
              aria-pressed={!!project}
              className={cn(
                "flex max-w-full min-h-btn-m items-center gap-sp-4 rounded-pill bg-gray-soft px-sp-7 text-ui font-semibold",
                project && "bg-sel text-white",
              )}
            >
              <Icon name="navProjects" size={20} />
              <span className="truncate">
                {project ? project.title.trim() || "Без названия" : "Без проекта"}
              </span>
              <span aria-hidden="true">⌄</span>
            </button>
          </MenuTrigger>
          <MenuContent label="Проект дела" size="s" align="start">
            <MenuRadioGroup value={projectId ?? ""} onValueChange={onChange}>
              <MenuRadioItem value="">Без проекта</MenuRadioItem>
              {projects.map((p) => {
                const sps = projectSphereIds(p.id)
                  .map((id) => sphereById.get(id))
                  .filter(Boolean);
                return (
                  <MenuRadioItem key={p.id} value={p.id}>
                    <span className="flex flex-col">
                      <span>{p.title.trim() || "Без названия"}</span>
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
