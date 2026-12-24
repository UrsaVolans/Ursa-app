// List of spheres: icon, name, the words of the owner about it (or up to two active projects) and the
// "···" menu with the order, editing and removal. Look: styles/spheres-skin.css.
import type { CSSProperties } from "react";
import { Icon, PickIcon } from "~/components/icons/icon";
import { sphereIcon } from "~/components/icons/sphere-icon";
import { confirmRemoveSphere } from "~/components/spheres/remove-sphere";
import { AddButton } from "~/components/ui/add-button";
import { Button } from "~/components/ui/button";
import { Card } from "~/components/ui/card";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "~/components/ui/menu";
import { toast } from "~/components/ui/toast";
import type { ProjectRow, Row } from "~/data/collections";
import { useCloud, useRecords } from "~/data/use-data";
import { liveSpheres, sphereContextLine } from "~/lib/spheres";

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
  const { save, remove } = useRecords("spheres");
  const cloud = useCloud(["spheres"]);

  const move = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (!cloud.ok || target < 0 || target >= list.length) return;
    const next = [...list];
    const [item] = next.splice(index, 1);
    if (!item) return;
    next.splice(target, 0, item);
    next.forEach((sp, i) => save({ id: sp.id, order: i + 1 }));
  };

  const onRemove = async (sphere: Row<"spheres">) => {
    if (!cloud.ok || !(await confirmRemoveSphere(sphere.title))) return;
    remove(sphere.id);
    toast("Sphere removed");
  };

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
    <div data-slot="slist">
      <div data-slot="slist-meta">
        <span>
          {list.length} active {list.length === 1 ? "sphere" : "spheres"}
        </span>
        <span>Personal context</span>
      </div>
      {list.map((sp, index) => {
        const context = sphereContextLine(sp, projects);
        return (
          <div
            key={sp.id}
            data-sphere-card
            data-id={sp.id}
            style={{ "--c": sp.color } as CSSProperties}
          >
            <button type="button" data-slot="sphere-open" onClick={() => onOpen(sp.id)}>
              <span data-slot="sphere-icon">
                <PickIcon name={sphereIcon(sp.icon)} size={20} stroke={1.75} />
              </span>
              <span data-slot="sphere-mid">
                <b>{sp.title || "Untitled"}</b>
                {context ? <small data-slot="sphere-context">{context}</small> : null}
              </span>
            </button>
            <Menu>
              <MenuTrigger asChild>
                <button
                  type="button"
                  data-slot="sphere-more"
                  aria-label={`Actions for ${sp.title || "sphere"}`}
                >
                  <Icon name="moreThin" size={18} stroke={0.6} />
                </button>
              </MenuTrigger>
              <MenuContent label="Sphere actions">
                <MenuItem onSelect={() => onEdit(sp.id)}>
                  <Icon name="edit" size={18} stroke={1.9} />
                  <span>Edit sphere</span>
                </MenuItem>
                {index > 0 ? (
                  <MenuItem onSelect={() => move(index, -1)}>
                    <Icon name="chevronUp" size={16} stroke={2} />
                    <span>Move up</span>
                  </MenuItem>
                ) : null}
                {index < list.length - 1 ? (
                  <MenuItem onSelect={() => move(index, 1)}>
                    <Icon name="chevronDown" size={16} stroke={2} />
                    <span>Move down</span>
                  </MenuItem>
                ) : null}
                <MenuItem onSelect={() => onOpen(sp.id)}>
                  <Icon name="chevronDown" size={16} stroke={2} className="-rotate-90" />
                  <span>Open sphere</span>
                </MenuItem>
                <MenuItem danger onSelect={() => void onRemove(sp)}>
                  <Icon name="trash" size={18} stroke={1.9} />
                  <span>Remove sphere</span>
                </MenuItem>
              </MenuContent>
            </Menu>
          </div>
        );
      })}
      <button type="button" data-slot="sphere-new" onClick={onNew}>
        + New sphere
      </button>
    </div>
  );
}
