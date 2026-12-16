// Sphere cards list — matches renderSpheres() in prototype: glow, long-press reorder.
// Tapping a card opens the sphere screen (#5).
import { useRef } from "react";
import { Glow } from "~/components/icons/icon";
import { AddButton } from "~/components/ui/add-button";
import { Button } from "~/components/ui/button";
import { Card } from "~/components/ui/card";
import type { Row } from "~/data/collections";
import { useCloud, useRecords } from "~/data/use-data";
import { liveSpheres } from "~/lib/spheres";
import { useLongPressReorder } from "./use-long-press-reorder";

export function SphereList({
  spheres,
  onOpen,
  onNew,
  onOpenOnboard,
}: {
  spheres: Row<"spheres">[];
  onOpen: (id: string) => void;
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
    <div className="mt-sp-8 flex flex-col gap-sp-5">
      <div ref={listRef} className="flex flex-col gap-sp-5">
        {list.map((sp) => (
          <Card
            key={sp.id}
            kind="task"
            data-sphere-card
            data-id={sp.id}
            className="relative flex items-center gap-sp-3 px-sp-7 py-sp-5 select-none [-webkit-touch-callout:none]"
          >
            <button
              type="button"
              className="flex flex-1 items-center gap-sp-7 rounded-md py-sp-2 text-left"
              onClick={() => onOpen(sp.id)}
            >
              <Glow color={sp.color} icon={sp.icon} className="m-sp-2" />
              <span className="flex min-w-0 flex-1 flex-col gap-sp-1">
                <b className="text-body font-medium">{sp.title || "Untitled"}</b>
                {/* Time and habits will populate once task/habit screens are connected; zeros match missing data */}
                <small className="text-small text-ink2">0m · 0 tasks · 0 habits — this week</small>
              </span>
            </button>
          </Card>
        ))}
      </div>
      <AddButton className="mt-sp-3" onClick={onNew}>
        Add sphere
      </AddButton>
    </div>
  );
}
