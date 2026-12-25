// Movement inside an open sheet (#655): the sheet grows and shrinks with its content, and one
// content crossfades into another. With Reduce Motion both happen at once.
import {
  type ReactNode,
  type RefObject,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { cn } from "~/lib/utils";

const GROW_MS = 260;
const FADE_MS = 180;
const SPRING = "cubic-bezier(0.22, 1, 0.36, 1)";

const calm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * Whenever `shape` changes, the sheet around `ref` moves from its old height to the new one.
 * Heights that follow typing change without movement.
 */
export function useSheetGrow(ref: RefObject<HTMLElement | null>, shape: string) {
  const height = useRef(0);
  const run = useRef<Animation | null>(null);
  const was = useRef(shape);

  useEffect(() => {
    const sheet = ref.current?.closest<HTMLElement>('[data-slot="sheet"]');
    if (!sheet) return;
    const seen = new ResizeObserver(() => {
      if (!run.current) height.current = sheet.offsetHeight;
    });
    seen.observe(sheet);
    return () => seen.disconnect();
  }, [ref]);

  useLayoutEffect(() => {
    if (was.current === shape) return;
    was.current = shape;
    const sheet = ref.current?.closest<HTMLElement>('[data-slot="sheet"]');
    if (!sheet) return;
    const from = run.current ? sheet.offsetHeight : height.current;
    run.current?.cancel();
    run.current = null;
    const to = sheet.offsetHeight;
    height.current = to;
    if (!from || from === to || calm()) return;
    const move = sheet.animate([{ height: `${from}px` }, { height: `${to}px` }], {
      duration: GROW_MS,
      easing: SPRING,
    });
    run.current = move;
    move.onfinish = () => {
      if (run.current === move) run.current = null;
    };
  }, [ref, shape]);
}

/** Contents of one sheet by name: the new one fades in over the old one. */
export function SheetViews<V extends string>({
  view,
  children,
}: {
  view: V;
  children: (view: V) => ReactNode;
}) {
  const [pair, setPair] = useState<{ now: V; old: V | null }>({ now: view, old: null });
  if (pair.now !== view) setPair({ now: view, old: pair.now });
  const { old } = pair;

  useEffect(() => {
    if (old === null) return;
    const t = window.setTimeout(() => setPair((p) => ({ ...p, old: null })), FADE_MS);
    return () => window.clearTimeout(t);
  }, [old]);

  const list = old !== null && old !== view ? [old, view] : [view];
  return (
    <div data-slot="sheet-views" className="relative flex min-h-0 flex-1 flex-col">
      {list.map((name) => {
        const leaving = name !== view;
        return (
          <div
            key={name}
            inert={leaving}
            aria-hidden={leaving || undefined}
            className={cn(
              "flex min-h-0 flex-1 flex-col",
              old !== null && !leaving && "animate-part-in",
              leaving && "absolute inset-x-0 top-0 animate-part-out",
            )}
          >
            {children(name)}
          </div>
        );
      })}
    </div>
  );
}
