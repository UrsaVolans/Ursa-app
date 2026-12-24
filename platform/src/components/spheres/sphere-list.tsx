// List of spheres: icon, name, the words of the owner about it (or up to two active projects) and
// "···" with the menu of the sphere. Look: styles/spheres-skin.css.
import { useRouterState } from "@tanstack/react-router";
import { type CSSProperties, useLayoutEffect, useRef, useState } from "react";
import { Icon } from "~/components/icons/icon";
import { SphereMark } from "~/components/spheres/sphere-mark";
import { SphereMenu } from "~/components/spheres/sphere-menu";
import { useSphereRemoval } from "~/components/spheres/use-sphere-removal";
import { toast } from "~/components/ui/toast";
import type { ProjectRow, Row } from "~/data/collections";
import { useCloud, useRecords } from "~/data/use-data";
import { liveSpheres, movedOrder, sphereContextLine } from "~/lib/spheres";

/** Scroll place of the list by history entry: "Back" from a sphere returns to it */
const places = new Map<string, number>();

export function SphereList({
  spheres,
  projects,
  onOpen,
  onEdit,
  onNew,
}: {
  spheres: Row<"spheres">[];
  projects: ProjectRow[];
  onOpen: (id: string) => void;
  onEdit: (id: string) => void;
  onNew: () => void;
}) {
  const list = liveSpheres(spheres);
  const { save } = useRecords("spheres");
  const cloud = useCloud(["spheres"]);
  const removeSphere = useSphereRemoval();
  const [menuId, setMenuId] = useState<string | null>(null);
  const entry = useRouterState({
    select: (s) => s.location.state.__TSR_key ?? s.location.pathname,
  });
  // The entry the list was opened on: the router moves on before the screen leaves
  const [key] = useState(entry);
  const box = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const scroll = box.current?.closest<HTMLElement>('[data-slot="panel-scroll"]');
    if (!scroll) return;
    scroll.scrollTop = places.get(key) ?? 0;
    const keep = () => void places.set(key, scroll.scrollTop);
    scroll.addEventListener("scroll", keep, { passive: true });
    return () => scroll.removeEventListener("scroll", keep);
  }, [key]);
  const at = list.findIndex((s) => s.id === menuId);
  const menu = list[at] ?? null;

  const move = (id: string, delta: -1 | 1) => {
    if (!cloud.ok) return void toast(`Cloud offline (${cloud.reason}) — nothing saved`);
    for (const row of movedOrder(spheres, id, delta)) save(row);
  };

  return (
    <div ref={box} data-slot="slist">
      <div data-slot="slist-meta">
        <span>
          {list.length} active {list.length === 1 ? "sphere" : "spheres"}
        </span>
        <span>Personal context</span>
      </div>
      {list.map((sp) => {
        const context = sphereContextLine(sp, projects);
        return (
          <div
            key={sp.id}
            data-sphere-card
            data-id={sp.id}
            style={{ "--c": sp.color } as CSSProperties}
          >
            <button type="button" data-slot="sphere-open" onClick={() => onOpen(sp.id)}>
              <SphereMark icon={sp.icon} color={sp.color} />
              <span data-slot="sphere-mid">
                <b>{sp.title || "Untitled"}</b>
                {context ? <small data-slot="sphere-context">{context}</small> : null}
              </span>
            </button>
            <button
              type="button"
              data-slot="sphere-more"
              aria-label={`Actions for ${sp.title || "sphere"}`}
              aria-haspopup="dialog"
              onClick={() => setMenuId(sp.id)}
            >
              <Icon name="moreThin" size={18} stroke={0.6} />
            </button>
          </div>
        );
      })}
      <button type="button" data-slot="sphere-new" onClick={onNew}>
        + New sphere
      </button>
      <SphereMenu
        sphere={menu}
        onClose={() => setMenuId(null)}
        onEdit={() => menu && onEdit(menu.id)}
        onMove={(delta) => menu && move(menu.id, delta)}
        canUp={at > 0}
        canDown={at >= 0 && at < list.length - 1}
        onRemove={() => menu && removeSphere(menu)}
      />
    </div>
  );
}
