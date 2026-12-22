// Sphere list (#546): glow/seal icon, title, personal context (includes or up to two active projects),
// quiet "…" row menu, and long-press reorder. Tapping a row opens the sphere screen (#5).
import { useRef } from "react";
import { Glow, Icon } from "~/components/icons/icon";
import { AddButton } from "~/components/ui/add-button";
import { Button } from "~/components/ui/button";
import { Card } from "~/components/ui/card";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "~/components/ui/menu";
import type { ProjectRow, Row } from "~/data/collections";
import { useCloud, useRecords } from "~/data/use-data";
import { liveSpheres, sphereContextLine } from "~/lib/spheres";
import { useLongPressReorder } from "./use-long-press-reorder";

export function SphereList({
  spheres,
  projects,
  onOpen,
  onEdit,
  onNew,
  onOpenOnboard,
}: {
  spheres: Row<"spheres">[];
  projects: ProjectRow[];
  onOpen: (id: string) => void;
  onEdit: (id: string) => void;
  onNew: () => void;
  onOpenOnboard: () => void;
}) {
  const list = liveSpheres(spheres);
  const { save } = useRecords("spheres");
  const cloud = useCloud(["spheres"]);
  const listRef = useRef<HTMLDivElement>(null);

  useLongPressReorder({
    listRef,
    itemSelector: "[data-sphere-card]",
    enabled: cloud.ok && list.length > 0,
    onReorder: (ids) => {
      ids.forEach((id, i) => save({ id, order: i + 1 }));
    },
  });

  if (!list.length) {
    return (
      <div className="mt-sp-8 flex flex-col gap-sp-5">
        <Card className="px-sp-9 py-sp-10 text-center text-ink2">
          <strong className="text-body text-ink">No spheres yet</strong>
          <p className="mt-sp-2 mb-0">Add your own or start from the classic set.</p>
          <Button variant="ghost" className="mt-sp-7" onClick={onOpenOnboard}>
            Show classic set
          </Button>
        </Card>
        <AddButton onClick={onNew}>Add sphere</AddButton>
      </div>
    );
  }

  return (
    <div className="mt-sp-4 flex flex-col gap-sp-5">
      <div data-slot="slist-meta">
        <span>
          {list.length} active {list.length === 1 ? "sphere" : "spheres"}
        </span>
        <span>Personal context</span>
      </div>
      <div ref={listRef} className="flex flex-col gap-sp-5">
        {list.map((sp) => {
          const context = sphereContextLine(sp, projects);
          return (
            <Card
              key={sp.id}
              kind="task"
              data-sphere-card
              data-id={sp.id}
              className="relative flex items-center gap-sp-3 px-sp-7 py-sp-5 select-none [-webkit-touch-callout:none]"
            >
              <button
                type="button"
                className="flex min-w-0 flex-1 items-center gap-sp-7 rounded-md py-sp-2 text-left"
                onClick={() => onOpen(sp.id)}
              >
                <Glow color={sp.color} icon={sp.icon} className="m-sp-2" />
                <span className="flex min-w-0 flex-1 flex-col gap-sp-1">
                  <b className="truncate text-body font-medium">{sp.title || "Untitled"}</b>
                  {context ? (
                    <small data-slot="sphere-context" className="truncate text-small text-ink2">
                      {context}
                    </small>
                  ) : null}
                </span>
              </button>
              <Menu>
                <MenuTrigger asChild>
                  <button
                    type="button"
                    data-slot="sphere-more"
                    aria-label={`Actions for ${sp.title || "sphere"}`}
                  >
                    <Icon name="moreThin" size={18} stroke={2} />
                  </button>
                </MenuTrigger>
                <MenuContent label="Sphere actions" size="s">
                  <MenuItem onSelect={() => onEdit(sp.id)}>
                    <Icon name="edit" size={18} stroke={1.9} />
                    <span>Edit sphere</span>
                  </MenuItem>
                  <MenuItem onSelect={() => onOpen(sp.id)}>
                    <Icon name="chevronDown" size={16} stroke={2} className="-rotate-90" />
                    <span>Open sphere</span>
                  </MenuItem>
                </MenuContent>
              </Menu>
            </Card>
          );
        })}
      </div>
      <AddButton className="mt-sp-3" onClick={onNew}>
        Add sphere
      </AddButton>
    </div>
  );
}
