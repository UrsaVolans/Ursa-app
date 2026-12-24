// Moving a habit in All habits: the row is lifted, the others make room for it, and a dashed frame
// (the element [data-slot="habit-gap"] of the list) stands where it will land. The order in the list
// changes only after the drop. The gesture itself: today/use-hold-drag.ts.
import { type RefObject, useRef } from "react";
import { useHoldDrag } from "~/components/today/use-hold-drag";
import type { HabitPart } from "~/lib/habits";

const ROW = '[data-slot="habit-row"]';
const HEAD = '[data-slot="part-name"]';
/** The row settles in its place; then the new order comes, at most this much later */
const SETTLE_MS = 180;
const WAIT_MS = 600;

export type HabitDrop = {
  id: string;
  part: HabitPart;
  /** Without the row itself */ index: number;
};

/** A place for the row: after this block, at this height, as the `index`-th row of a part. */
type Slot = { after: number; y: number; part: HabitPart; index: number };
type Lifted = { blocks: HTMLElement[]; from: number; top: number; h: number; slots: Slot[] };

const calm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export function useHabitDrag({
  boxRef,
  enabled,
  onDrop,
}: {
  boxRef: RefObject<HTMLElement | null>;
  enabled: boolean;
  onDrop: (drop: HabitDrop) => void;
}) {
  const lifted = useRef<Lifted | null>(null);
  const slot = useRef<Slot | null>(null);
  /** Ends a drop that is still settling */
  const finish = useRef<(() => void) | null>(null);

  /** Every place of the list as it stands without the row. */
  const measure = (box: HTMLElement, row: HTMLElement): Lifted => {
    const zero = box.getBoundingClientRect().top;
    const blocks = [...box.querySelectorAll<HTMLElement>(`${HEAD}, ${ROW}`)];
    const rects = blocks.map((el) => el.getBoundingClientRect());
    const from = blocks.indexOf(row);
    const h = rects[from]!.height;
    const slots: Slot[] = [];
    let part: HabitPart = "any";
    let index = 0;
    blocks.forEach((el, i) => {
      if (i === from) return;
      const head = el.matches(HEAD);
      if (head) {
        part = el.closest<HTMLElement>("[data-g]")?.dataset.g as HabitPart;
        index = 0;
      } else index++;
      const under = head ? parseFloat(getComputedStyle(el).marginBottom) || 0 : 0;
      const y = rects[i]!.bottom + under - zero - (i > from ? h : 0);
      slots.push({ after: i, y, part, index });
    });
    return { blocks, from, top: rects[from]!.top - zero, h, slots };
  };

  /** The other rows and headings step aside for the slot. */
  const makeRoom = (to: Slot) => {
    const { blocks, from, h } = lifted.current!;
    blocks.forEach((el, i) => {
      if (i === from) return;
      const step = i > from && i <= to.after ? -h : i < from && i > to.after ? h : 0;
      el.style.translate = step ? `0 ${step}px` : "";
    });
  };

  const clear = (box: HTMLElement, row: HTMLElement) => {
    for (const el of lifted.current?.blocks ?? []) el.style.translate = "";
    row.style.translate = "";
    row.removeAttribute("data-lifted");
    box.removeAttribute("data-dragging");
    lifted.current = null;
    slot.current = null;
  };

  useHoldDrag({
    boxRef,
    enabled,
    plan: {
      row: ROW,
      controls: '[data-slot="habit-more"]',
      scroller: '[data-slot="sec-scroll"]',
      lift: (row) => {
        finish.current?.();
        const box = boxRef.current!;
        box.setAttribute("data-dragging", "");
        lifted.current = measure(box, row);
        row.setAttribute("data-lifted", "");
        const gap = box.querySelector<HTMLElement>('[data-slot="habit-gap"]');
        if (gap) gap.style.height = `${lifted.current.h}px`;
      },
      move: (row, dy) => {
        const now = lifted.current;
        if (!now) return;
        row.style.translate = `0 ${dy}px`;
        const far = (s: Slot) => Math.abs(s.y - now.top - dy);
        const to = now.slots.reduce((a, b) => (far(b) < far(a) ? b : a));
        if (to === slot.current) return;
        slot.current = to;
        makeRoom(to);
        const gap = boxRef.current?.querySelector<HTMLElement>('[data-slot="habit-gap"]');
        if (gap) gap.style.translate = `0 ${to.y}px`;
      },
      drop: (row) => {
        const box = boxRef.current;
        const now = lifted.current;
        const to = slot.current;
        const id = row.dataset.id;
        if (!box || !now || !to || !id) return;
        row.setAttribute("data-lifted", "settling");
        row.style.translate = `0 ${to.y - now.top}px`;

        // The new order replaces the shifted rows in one frame: the shifts go when the list changes
        const seen = new MutationObserver(() => end());
        let timer = 0;
        const end = () => {
          window.clearTimeout(timer);
          seen.disconnect();
          finish.current = null;
          clear(box, row);
        };
        let told = false;
        const settled = () => {
          if (told) return;
          told = true;
          const home = now.slots.find((s) => s.after === now.from - 1);
          if (to === home) return end();
          seen.observe(box, { childList: true, subtree: true });
          timer = window.setTimeout(end, WAIT_MS);
          onDrop({ id, part: to.part, index: to.index });
        };
        finish.current = () => {
          window.clearTimeout(timer);
          settled();
          end();
        };
        if (calm()) settled();
        else timer = window.setTimeout(settled, SETTLE_MS);
      },
    },
  });
}
