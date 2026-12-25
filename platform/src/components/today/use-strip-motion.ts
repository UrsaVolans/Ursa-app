// Motion logic of the day strip (#330): center snapping (#89)
// and deferred edge load-more while the strip is moving (#282). Used by day-strip.
// Based on prototype (selectDay, scrollSelIntoCenter, extendDays) and prototype (extendYears).
import {
  type Dispatch,
  type SetStateAction,
  type UIEvent,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
} from "react";
import { scrollSelIntoCenter } from "./scroll-center";

/** Strip window: inclusive from/to bounds (week Mondays). */
export type StripRange<T> = { from: T; to: T };

/** Motion duration after tap or "↶": edge loading waits and snapping stays idle during this window. */
const MOTION_MS = 450;

export function useStripMotion<T extends string | number>({
  selected,
  motionNonce,
  range,
  setRange,
  step,
  itemSelector,
  anchor,
  edgeGap,
}: {
  selected: T;
  /** Increments on tap / "↶" — the strip then moves smoothly */
  motionNonce: number;
  range: StripRange<T>;
  setRange: Dispatch<SetStateAction<StripRange<T>>>;
  /** Extend range by one step: dir -1 left, 1 right. Define outside component for stability. */
  step: (r: StripRange<T>, dir: -1 | 1) => StripRange<T>;
  /** Strip items: skip edge checks while empty */
  itemSelector: string;
  /** Centre this ancestor of the selected item instead of the item itself: the strip shows whole weeks */
  anchor?: string;
  /** Distance from edge in px at which more items load. Define outside component. */
  edgeGap: (box: HTMLElement) => number;
}) {
  const boxRef = useRef<HTMLDivElement>(null);
  const selRef = useRef<HTMLButtonElement>(null);
  const motionUntil = useRef(0);
  const extendTimer = useRef(0);
  const extendDir = useRef(0);
  const scrollRaf = useRef(0);
  const paintedMotion = useRef(0);

  const paint = useCallback(
    (animate: boolean) => {
      const box = boxRef.current;
      const sel = selRef.current;
      const target = (anchor && sel?.closest<HTMLElement>(anchor)) || sel;
      if (box && target) scrollSelIntoCenter(box, target, animate);
    },
    [anchor],
  );

  // Center the selected item only when the selection changes (or on tap / "↶"), never because
  // more items loaded: otherwise browsing toward an edge jumps back to the selection (#500).
  const centeredFor = useRef<string | null>(null);
  useLayoutEffect(() => {
    const animate = motionNonce > 0 && motionNonce !== paintedMotion.current;
    if (animate) {
      paintedMotion.current = motionNonce;
      motionUntil.current = Date.now() + MOTION_MS;
    }
    const key = `${selected}|${motionNonce}`;
    const id = requestAnimationFrame(() => {
      if (centeredFor.current === key) return;
      paint(animate);
      // Mark as centered only once it really happened (not laid out yet → retry next render)
      if (selRef.current?.offsetWidth) centeredFor.current = key;
    });
    return () => cancelAnimationFrame(id);
  }, [selected, range.from, range.to, motionNonce, paint]);

  // Layout changes (fonts, hydration, width) keep the selection centered, as long as the user
  // has not scrolled the strip away from it.
  useEffect(() => {
    const box = boxRef.current;
    if (!box || typeof ResizeObserver === "undefined") return;
    let last = box.clientWidth;
    const ro = new ResizeObserver(() => {
      if (box.clientWidth === last) return;
      last = box.clientWidth;
      paint(false);
    });
    ro.observe(box);
    return () => ro.disconnect();
  }, [paint]);

  // Defer edge loading while the strip is moving: remember direction and retry afterward.
  const extend = useCallback(
    function extendStrip(dir: -1 | 1) {
      if (Date.now() < motionUntil.current) {
        extendDir.current = dir;
        window.clearTimeout(extendTimer.current);
        extendTimer.current = window.setTimeout(
          () => {
            if (Date.now() < motionUntil.current) {
              extendStrip(extendDir.current as -1 | 1);
              return;
            }
            const next = extendDir.current as -1 | 1;
            extendDir.current = 0;
            if (next) extendStrip(next);
          },
          Math.max(120, motionUntil.current - Date.now()),
        );
        return;
      }
      const box = boxRef.current;
      const prevLeft = box?.scrollLeft ?? 0;
      const prevWidth = box?.scrollWidth ?? 0;
      setRange((r) => {
        const next = step(r, dir);
        // Items were prepended on the left — adjust scrollLeft by added width so strip does not jump.
        requestAnimationFrame(() => {
          const el = boxRef.current;
          if (!el) return;
          if (dir < 0) el.scrollLeft = prevLeft + (el.scrollWidth - prevWidth);
        });
        return next;
      });
    },
    [setRange, step],
  );

  const onScroll = (e: UIEvent<HTMLDivElement>) => {
    if (scrollRaf.current) return;
    const box = e.currentTarget;
    scrollRaf.current = requestAnimationFrame(() => {
      scrollRaf.current = 0;
      if (!box.querySelector(itemSelector)) return;
      const gap = edgeGap(box);
      if (box.scrollLeft < gap) extend(-1);
      else if (box.scrollLeft + box.clientWidth > box.scrollWidth - gap) extend(1);
      else if (extendDir.current) {
        extendDir.current = 0;
        window.clearTimeout(extendTimer.current);
      }
    });
  };

  // After a gesture the strip rests where the user left it: CSS scroll snapping keeps whole
  // items at the edges (#89). It no longer jumps back to the selected item (#500).

  return { boxRef, selRef, onScroll };
}
