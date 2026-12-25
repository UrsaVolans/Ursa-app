// Dragging a row of Today to another part of the list: hold a row, or move the grip of Now / Later
// at once. A hold on a control or on a note is not a drag: the note can be selected (#46).
// The gesture itself: use-hold-drag.ts.
import { type RefObject, useRef } from "react";
import { useHoldDrag } from "~/components/today/use-hold-drag";

/** Parts of a row that keep a hold for themselves */
export const NOT_A_HANDLE = [
  "ring",
  "habit-box",
  "habit-step",
  "habit-value",
  "row-timer",
  "now-btn",
  "tnote",
  "tnote-btn",
]
  .map((s) => `[data-slot="${s}"]`)
  .join();

export type TaskDropResult = {
  taskId: string;
  fromKey: string | null;
  toKey: string;
  /** Task ids in the target block after drop (including dragged task) */
  orderedIds: string[];
};

type Spot = { from: string | null; to: HTMLElement | null; index: number; others: HTMLElement[] };

export function useTaskDrag({
  boxRef,
  enabled,
  onDrop,
}: {
  boxRef: RefObject<HTMLElement | null>;
  enabled: boolean;
  onDrop: (result: TaskDropResult) => void;
}) {
  const spot = useRef<Spot>({ from: null, to: null, index: 0, others: [] });
  const partsOf = () => [
    ...(boxRef.current?.querySelectorAll<HTMLElement>('[data-slot="part"]') ?? []),
  ];

  useHoldDrag({
    boxRef,
    enabled,
    plan: {
      row: '[data-slot="twrap"]',
      controls: NOT_A_HANDLE,
      scroller: '[data-slot="panel-scroll"]',
      lift: (row) => {
        const from = row.closest<HTMLElement>('[data-slot="part"]')?.dataset.g ?? null;
        spot.current = { from, to: null, index: 0, others: [] };
        boxRef.current?.setAttribute("data-dragging", "");
        row.classList.add("is-drag");
      },
      move: (row, dy) => {
        row.style.transform = `translate3d(0,${dy}px,0) scale(1.02)`;
        const r = row.getBoundingClientRect();
        const cy = r.top + r.height / 2;
        const parts = partsOf();
        const near = parts.filter((p) => {
          const b = p.getBoundingClientRect();
          return cy >= b.top - 20 && cy <= b.bottom + 20;
        });
        const to = near.at(-1);
        for (const p of parts) p.classList.toggle("is-dropon", p === to);
        spot.current.to = to ?? null;
        if (!to) return;
        const others = [...to.querySelectorAll<HTMLElement>('[data-slot="twrap"]')].filter(
          (w) => w !== row,
        );
        const next = others.findIndex((w) => {
          const b = w.getBoundingClientRect();
          return cy < b.top + b.height / 2;
        });
        spot.current.index = next < 0 ? others.length : next;
        spot.current.others = others;
      },
      drop: (row) => {
        const { from, to, index, others } = spot.current;
        boxRef.current?.removeAttribute("data-dragging");
        row.classList.remove("is-drag");
        row.style.transform = "";
        for (const p of partsOf()) p.classList.remove("is-dropon");
        const toKey = to?.dataset.g;
        const taskId = row.dataset.id;
        if (!toKey || !taskId) return;
        const orderedIds = others.map((w) => w.dataset.id!).filter(Boolean);
        orderedIds.splice(index, 0, taskId);
        onDrop({ taskId, fromKey: from, toKey, orderedIds });
      },
    },
  });
}
