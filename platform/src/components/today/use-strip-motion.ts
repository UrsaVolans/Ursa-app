// Общее движение полос дней и годов (#330): полоска под выбранным, пульс, доводка до центра (#89),
// догрузка у края — отложенная, пока полоса в движении (#282). Используют day-strip и projects/year-strip.
// Образец — app/js/today.js (selectDay, scrollSelIntoCenter, extendDays) и app/js/projects.js (extendYears).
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

/** Окно ленты: от и до включительно (понедельники недель или годы). */
export type StripRange<T> = { from: T; to: T };

/** Сколько длится движение после тапа или «↶»: догрузка ждёт, доводка не вмешивается. */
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
  /** Увеличивается при тапе / «↶» — пульс и плавный переезд полоски */
  motionNonce: number;
  range: StripRange<T>;
  setRange: Dispatch<SetStateAction<StripRange<T>>>;
  /** Окно на шаг шире: dir −1 — влево, 1 — вправо. Задавать вне компонента, чтобы не менялась. */
  step: (r: StripRange<T>, dir: -1 | 1) => StripRange<T>;
  /** Элементы ленты: пока их нет, о крае не судим */
  itemSelector: string;
  /** Сколько px до края — пора догружать. Задавать вне компонента. */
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

  // Пока полоса в движении, догрузку откладываем: запоминаем сторону и пробуем после.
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
        // Слева добавилось — сдвигаем прокрутку на ширину нового, чтобы лента не прыгнула.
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

  // После жеста/плавной прокрутки — довести выбранный ровно в центр (#89).
  // Пока ждёт отложенная догрузка (extendDir), не доводим: своя прокрутка к центру
  // отменила бы её, и элементы у края не появились бы (#282). После догрузки полоса
  // всё равно встаёт по центру — это делает перерисовка по смене range.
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

  /** Пульс доиграл — снимаем, если он ещё на этом элементе. */
  const endPulse = (key: T) => {
    if (pulse === key) setPulse(null);
  };

  return { boxRef, barRef, selRef, pulse, endPulse, onScroll };
}
