// Shared motion logic for day and year strips (#330): active underline pill, pulse, center snapping (#89),
// and deferred edge load-more while the strip is moving (#282). Used by day-strip and projects/year-strip.
// Based on app/js/today.js (selectDay, scrollSelIntoCenter, extendDays) and app/js/projects.js (extendYears).
import {
  type Dispatch,
  type SetStateAction,
  type UIEvent,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { scrollSelIntoCenter } from "./scroll-center";

/** Strip window: inclusive from/to bounds (week Mondays or years). */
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
  edgeGap,
}: {
  selected: T;
  /** Increments on tap / "↶" — triggers tap pulse and smooth pill slide */
  motionNonce: number;
  range: StripRange<T>;
  setRange: Dispatch<SetStateAction<StripRange<T>>>;
  /** Extend range by one step: dir -1 left, 1 right. Define outside component for stability. */
  step: (r: StripRange<T>, dir: -1 | 1) => StripRange<T>;
  /** Strip items: skip edge checks while empty */
  itemSelector: string;
  /** Distance from edge in px at which more items load. Define outside component. */
  edgeGap: (box: HTMLElement) => number;
}) {
  const boxRef = useRef<HTMLDivElement>(null);
  const barRef = useRef<HTMLElement>(null);
  const selRef = useRef<HTMLButtonElement>(null);
  const motionUntil = useRef(0);
  const extendTimer = useRef(0);
  const extendDir = useRef(0);
  const scrollRaf = useRef(0);
  const [pulse, setPulse] = useState<T | null>(null);
  const paintedMotion = useRef(0);

  const moveBar = useCallback((animate: boolean) => {
    const bar = barRef.current;
    const sel = selRef.current;
    if (!bar || !sel || !sel.offsetWidth) return;
    if (!animate) bar.style.transition = "none";
    bar.style.transform = `translateX(${sel.offsetLeft + sel.offsetWidth / 2}px)`;
    if (!animate) {
      void bar.offsetWidth;
      bar.style.transition = "";
    }
  }, []);

  const paint = useCallback(
    (animate: boolean) => {
      moveBar(animate);
      const box = boxRef.current;
      const sel = selRef.current;
      if (box && sel) scrollSelIntoCenter(box, sel, animate);
    },
    [moveBar],
  );

  useLayoutEffect(() => {
    const animate = motionNonce > 0 && motionNonce !== paintedMotion.current;
    if (animate) {
      paintedMotion.current = motionNonce;
      motionUntil.current = Date.now() + MOTION_MS;
      setPulse(selected);
    }
    const id = requestAnimationFrame(() => paint(animate));
    return () => cancelAnimationFrame(id);
  }, [selected, range.from, range.to, motionNonce, paint]);

  useEffect(() => {
    const onResize = () => moveBar(false);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [moveBar]);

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
          moveBar(false);
        });
        return next;
      });
    },
    [moveBar, setRange, step],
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

  // After gesture or smooth scroll settles, snap selected item cleanly to center (#89).
  // While deferred edge loading (extendDir) is pending, skip centering: our scroll would
  // cancel it and edge items would fail to appear (#282). After extension, re-rendering on range
  // change centers the strip cleanly anyway.
  useEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    let settle = 0;
    const onScrollEnd = () => {
      window.clearTimeout(settle);
      settle = window.setTimeout(() => {
        if (Date.now() < motionUntil.current || extendDir.current) return;
        paint(false);
      }, 80);
    };
    box.addEventListener("scroll", onScrollEnd, { passive: true });
    return () => {
      box.removeEventListener("scroll", onScrollEnd);
      window.clearTimeout(settle);
    };
  }, [paint]);

  /** Clear pulse once finished if still attached to the same element. */
  const endPulse = (key: T) => {
    if (pulse === key) setPulse(null);
  };

  return { boxRef, barRef, selRef, pulse, endPulse, onScroll };
}
