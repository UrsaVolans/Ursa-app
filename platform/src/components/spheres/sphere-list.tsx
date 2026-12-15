// Sphere cards list — matches renderSpheres() in app/js/spheres.js: glow, long-press reorder.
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
          <strong className="text-body text-ink">Сфер пока нет</strong>
          <p className="mt-sp-2 mb-0">Добавь свою или возьми классический набор.</p>
          <Button variant="ghost" className="mt-sp-7" onClick={onOpenOnboard}>
            Показать классический набор
          </Button>
        </Card>
        <AddButton onClick={onNew}>Добавить сферу</AddButton>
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
                <b className="text-body font-bold">{sp.title || "Без названия"}</b>
                {/* Time and habits will populate once task/habit screens are connected; zeros match missing data */}
                <small className="text-small text-ink2">0м · 0 дел · 0 привычек — за неделю</small>
              </span>
            </button>
          </Card>
        ))}
      </div>
      <AddButton className="mt-sp-3" onClick={onNew}>
        Добавить сферу
      </AddButton>
    </div>
  );
}
