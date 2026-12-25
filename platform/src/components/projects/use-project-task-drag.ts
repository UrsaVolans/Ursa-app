// Holding a task of the project screen and dragging it: into "Next step", or out of it.
// The gesture itself is useHoldDrag.
import { type RefObject, useRef } from "react";
import { type DragPlan, useHoldDrag } from "~/components/today/use-hold-drag";
import { NOT_A_HANDLE } from "~/components/today/use-task-drag";

/** Dragged this far, a task leaves "Next step" */
const CLEAR_DY = 40;
const REACH = 24;

export function useProjectTaskDrag({
  boxRef,
  enabled,
  onSet,
  onClear,
}: {
  boxRef: RefObject<HTMLElement | null>;
  enabled: boolean;
  onSet: (taskId: string) => void;
  onClear: () => void;
}) {
  const drag = useRef({ dy: 0, over: false });
  const slot = () => boxRef.current?.querySelector<HTMLElement>('[data-slot="pjslot"]');
  const plan: DragPlan = {
    row: '[data-slot="twrap"][data-open="1"]',
    controls: NOT_A_HANDLE,
    scroller: '[data-slot="sec-scroll"]',
    lift: (row) => {
      drag.current = { dy: 0, over: false };
      row.classList.add("is-drag");
    },
    move: (row, by) => {
      drag.current.dy = by;
      row.style.transform = `translate3d(0,${by}px,0) scale(1.02)`;
      const target = slot();
      if (!target || target.contains(row)) return;
      const r = row.getBoundingClientRect();
      const b = target.getBoundingClientRect();
      const middle = r.top + r.height / 2;
      drag.current.over = middle > b.top - REACH && middle < b.bottom + REACH;
      target.toggleAttribute("data-over", drag.current.over);
    },
    drop: (row) => {
      row.classList.remove("is-drag");
      row.style.transform = "";
      slot()?.removeAttribute("data-over");
      const { dy, over } = drag.current;
      const id = row.dataset.id;
      if (!id) return;
      if (slot()?.contains(row)) {
        if (Math.abs(dy) > CLEAR_DY) onClear();
      } else if (over) onSet(id);
    },
  };
  useHoldDrag({ boxRef, enabled, plan });
}
