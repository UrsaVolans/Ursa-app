// Summary behind the list on Today, Projects and Spheres. The header stays in place, the panel holds
// the handle and the list, which scrolls inside it ([data-slot="panel-scroll"]). The handle, the
// grouping row and a list that stands at its top pull the panel down over the summary; a tap on the
// handle does the same. Only the panel moves (translate3d): everything that answers to the movement
// (caption, summary, day strip, sky) carries data-pull and gets the progress 0–1 as --pull.
// Geometry and look: styles/main-screens.css, timing and gestures: lib/pulldown.ts.
import { useQueryClient } from "@tanstack/react-query";
import {
  type ReactNode,
  startTransition,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import {
  type PulldownScreen,
  clamp,
  pullClaim,
  releaseGoal,
  settling,
  travelOf,
} from "~/lib/pulldown";

const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const travel = (screen: PulldownScreen) =>
  travelOf(screen, document.documentElement.dataset.skin === "atlas");

function readOpen(key: string | undefined) {
  try {
    return !!key && localStorage.getItem(key) === "1";
  } catch {
    return false;
  }
}
function writeOpen(key: string | undefined, open: boolean) {
  try {
    if (key) localStorage.setItem(key, open ? "1" : "0");
  } catch {
    // will be closed on the next load if storage is unavailable
  }
}

type Drag = { y0: number; from: number; last: number; at: number; speed: number; moved: boolean };

export function Pulldown({
  screen,
  summary,
  names,
  bar,
  glass,
  storageKey,
  children,
}: {
  screen: PulldownScreen;
  /** What lies behind the panel; without it there is no handle */
  summary: ReactNode;
  names: { closed: ReactNode; open: ReactNode; show: string; hide: string };
  /** Row under the handle that does not scroll; it also pulls the panel */
  bar?: ReactNode;
  /** Part of the picture seen through the panel: stands still while the panel moves */
  glass?: ReactNode;
  /** Remembers an open summary on the device */
  storageKey?: string;
  children: ReactNode;
}) {
  const qc = useQueryClient();
  const summaryId = useId();
  const boxRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const gripRef = useRef<HTMLButtonElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const glassRef = useRef<HTMLDivElement>(null);
  /** Progress, where it goes, full travel in px, free space under the list */
  const at = useRef(0);
  const goal = useRef<0 | 1>(0);
  const span = useRef(0);
  const pad = useRef(0);
  /** From the top of the summary to the closed panel */
  const above = useRef(0);
  const anim = useRef(0);
  const drag = useRef<Drag | null>(null);
  const tapped = useRef(false);
  const [open, setOpen] = useState(false);
  const has = summary != null;
  // On Spheres the summary takes the whole screen and only the handle stays
  const whole = screen === "spheres";

  /** Fades at the edges of the list: only where there is something to scroll to. */
  const fades = useCallback(() => {
    const scroll = scrollRef.current;
    const panel = panelRef.current;
    if (!scroll || !panel) return;
    const hidden = at.current * span.current;
    const below = scroll.scrollHeight - pad.current - scroll.scrollTop;
    const more = below > scroll.clientHeight - hidden - 6 && !(whole && at.current > 0.05);
    panel.toggleAttribute("data-scrolled", scroll.scrollTop > 2);
    panel.parentElement?.toggleAttribute("data-more", more);
  }, [whole]);

  const apply = useCallback(
    (p: number) => {
      at.current = p;
      const panel = panelRef.current;
      const scroll = scrollRef.current;
      if (!panel || !scroll) return;
      const y = p * span.current;
      panel.style.transform = p ? `translate3d(0,${y.toFixed(1)}px,0)` : "";
      if (glassRef.current)
        glassRef.current.style.transform = p ? `translate3d(0,${(-y).toFixed(1)}px,0)` : "";
      panel.parentElement?.toggleAttribute("data-pulled", p > 0);
      boxRef.current?.style.setProperty("--shown", `${(above.current + y).toFixed(1)}px`);
      for (const el of document.querySelectorAll<HTMLElement>("[data-pull]"))
        el.style.setProperty("--pull", p.toFixed(4));
      // The list reaches under the bottom bar by the way the panel went: let its end scroll into view
      if (!whole) {
        if (p) scroll.style.setProperty("--reach", `${span.current}px`);
        const end = scroll.scrollHeight - scroll.clientHeight - span.current + y;
        if (p && scroll.scrollTop > end) scroll.scrollTop = Math.max(0, end);
        if (!p) scroll.style.removeProperty("--reach");
      }
      fades();
    },
    [fades, whole],
  );

  /** Full travel: to the end of the summary, but the handle and its row stay above the bottom bar. */
  const measure = useCallback(() => {
    const panel = panelRef.current;
    const scroll = scrollRef.current;
    const main = panel?.parentElement;
    if (!panel || !scroll || !main) return;
    // The window of an iPhone home-screen app is shorter than its screen: ask the bar where it stands
    const dock = document.querySelector('[data-slot="navdock"]');
    if (dock) {
      const under = main.getBoundingClientRect().bottom - dock.getBoundingClientRect().top;
      main.style.setProperty("--under-dock", `${Math.round(under)}px`);
    }
    pad.current = parseFloat(getComputedStyle(scroll).paddingBottom) || 0;
    const room = Math.max(0, panel.offsetHeight - scroll.offsetTop);
    const box = boxRef.current;
    const inner = innerRef.current;
    above.current = box ? panel.offsetTop - box.offsetTop : 0;
    if (whole || !box || !inner) {
      span.current = room;
      return;
    }
    box.style.maxHeight = `${above.current + room}px`;
    span.current = clamp(inner.offsetHeight - above.current, 0, room);
  }, [whole]);

  const settle = useCallback(
    (to: 0 | 1) => {
      cancelAnimationFrame(anim.current);
      const main = panelRef.current?.parentElement;
      goal.current = to;
      setOpen(to === 1);
      writeOpen(storageKey, to === 1);
      // An opened summary asks for fresh data by itself, there is no pull-to-refresh here
      if (to) void qc.refetchQueries({ type: "active", stale: true });
      const from = at.current;
      if (reduced() || Math.abs(from - to) < 0.002) {
        main?.removeAttribute("data-moving");
        return apply(to);
      }
      const { ms, at: place } = settling(travel(screen), from, to);
      const start = performance.now();
      main?.setAttribute("data-moving", "");
      const step = (now: number) => {
        const u = Math.max(0, now - start) / ms;
        apply(u < 1 ? place(u) : to);
        if (u < 1) anim.current = requestAnimationFrame(step);
        else main?.removeAttribute("data-moving");
      };
      anim.current = requestAnimationFrame(step);
    },
    [apply, qc, screen, storageKey],
  );

  const grab = useCallback((y: number, moved: boolean): Drag => {
    cancelAnimationFrame(anim.current);
    return { y0: y, from: at.current, last: y, at: performance.now(), speed: 0, moved };
  }, []);

  /** The finger moved to y: the panel follows it exactly and stops at both ends. */
  const follow = useCallback(
    (d: Drag, y: number) => {
      const now = performance.now();
      if (now > d.at) d.speed = (y - d.last) / (now - d.at);
      d.last = y;
      d.at = now;
      apply(clamp(d.from + (y - d.y0) / Math.max(1, span.current)));
    },
    [apply],
  );

  const release = useCallback(
    (d: Drag) => settle(releaseGoal(travel(screen), at.current, d.speed, performance.now() - d.at)),
    [screen, settle],
  );

  // Restore an open summary before the first paint, without movement
  useLayoutEffect(() => {
    measure();
    if (has && readOpen(storageKey)) {
      goal.current = 1;
      startTransition(() => setOpen(true));
      apply(1);
    } else apply(at.current);
  }, [apply, has, measure, storageKey]);

  // Data arrived, a row unfolded, the window or the theme changed: an open panel keeps to the summary
  useEffect(() => {
    const panel = panelRef.current;
    const scroll = scrollRef.current;
    if (!panel || !scroll) return;
    const ro = new ResizeObserver(() => {
      measure();
      apply(at.current);
    });
    const seen = [panel, innerRef.current, document.querySelector('[data-slot="navdock"]')];
    for (const el of seen) if (el) ro.observe(el);
    // The list has no box of its own size: watch what is inside it
    const mo = new MutationObserver(fades);
    mo.observe(scroll, { childList: true, subtree: true });
    scroll.addEventListener("scroll", fades, { passive: true });
    return () => {
      ro.disconnect();
      mo.disconnect();
      scroll.removeEventListener("scroll", fades);
    };
  }, [apply, fades, has, measure]);

  useEffect(() => () => cancelAnimationFrame(anim.current), []);

  // Touch on the panel outside the handle. The non-passive listener lives only while a gesture may
  // belong to the panel, so the list scrolls freely otherwise. Capture runs before the drag of a task
  // (use-task-drag.ts), which then sees that the gesture is taken.
  useEffect(() => {
    const panel = panelRef.current;
    const scroll = scrollRef.current;
    if (!panel || !scroll || !has) return;
    let g: {
      id: number;
      x: number;
      y: number;
      start: { open: boolean; atTop: boolean; zone: boolean };
      d: Drag | null;
    } | null = null;

    const finish = () => {
      document.removeEventListener("touchmove", move, { capture: true });
      document.removeEventListener("touchend", end, { capture: true });
      document.removeEventListener("touchcancel", end, { capture: true });
      const d = g?.d;
      g = null;
      drag.current = null;
      if (d) release(d);
    };
    function move(e: TouchEvent) {
      if (!g) return;
      const t = [...e.touches].find((x) => x.identifier === g!.id);
      if (!t || e.touches.length !== 1) return finish();
      if (!g.d) {
        // A row or a card is already lifted by a long press: the gesture is its own
        if (panel!.querySelector(".is-drag")) return finish();
        const claim = pullClaim(t.clientX - g.x, t.clientY - g.y, g.start);
        if (claim === "wait") return;
        if (claim === "pass") return finish();
        g.d = grab(t.clientY, true);
        drag.current = g.d;
      }
      if (e.cancelable) e.preventDefault();
      follow(g.d, t.clientY);
    }
    function end(e: TouchEvent) {
      if (!g || [...e.touches].some((x) => x.identifier === g!.id)) return;
      finish();
    }
    const start = (e: TouchEvent) => {
      if (g) finish();
      const el = e.target instanceof Element ? e.target : null;
      // The handle and the grip of a row have their own gestures
      if (e.touches.length !== 1 || !el || gripRef.current?.contains(el)) return;
      if (el.closest('[data-slot="grip"]')) return;
      // A block that scrolls inside the list goes to its own top first
      const inner = el.closest("[data-inner-scroll]");
      const s = {
        open: at.current > 0,
        atTop: scroll.scrollTop <= 0 && !(inner && inner.scrollTop > 0),
        zone: !scroll.contains(el),
      };
      if (!s.open && !s.atTop && !s.zone) return;
      const t = e.touches[0]!;
      g = { id: t.identifier, x: t.clientX, y: t.clientY, start: s, d: null };
      document.addEventListener("touchmove", move, { capture: true, passive: false });
      document.addEventListener("touchend", end, { capture: true });
      document.addEventListener("touchcancel", end, { capture: true });
    };
    panel.addEventListener("touchstart", start, { passive: true });
    return () => {
      document.removeEventListener("touchmove", move, { capture: true });
      document.removeEventListener("touchend", end, { capture: true });
      document.removeEventListener("touchcancel", end, { capture: true });
      panel.removeEventListener("touchstart", start);
    };
  }, [follow, grab, has, release]);

  const onUp = (e: React.PointerEvent) => {
    const d = drag.current;
    drag.current = null;
    if (!d) return;
    if (d.moved) {
      tapped.current = true;
      release(d);
    } else if (e.type !== "pointerup") settle(at.current > 0.5 ? 1 : 0);
  };

  return (
    <>
      {has ? (
        <div
          ref={boxRef}
          id={summaryId}
          data-slot="summary-box"
          data-pull=""
          data-open={open ? "" : undefined}
          aria-hidden={!open}
          inert={!open}
        >
          <div ref={innerRef} data-slot="summary-inner">
            {summary}
          </div>
        </div>
      ) : null}
      <div ref={panelRef} data-slot="panel">
        {glass ? (
          <div data-slot="panel-glass" aria-hidden="true">
            <div ref={glassRef}>{glass}</div>
          </div>
        ) : null}
        {has ? (
          <button
            ref={gripRef}
            type="button"
            data-slot="summary-grip"
            data-pull=""
            aria-expanded={open}
            aria-controls={summaryId}
            aria-label={open ? names.hide : names.show}
            onPointerDown={(e) => {
              if (e.button !== 0 || drag.current) return;
              tapped.current = false;
              drag.current = grab(e.clientY, false);
              e.currentTarget.setPointerCapture(e.pointerId);
            }}
            onPointerMove={(e) => {
              const d = drag.current;
              if (!d) return;
              if (!d.moved && Math.abs(e.clientY - d.y0) < travel(screen).slop) return;
              d.moved = true;
              follow(d, e.clientY);
            }}
            onPointerUp={onUp}
            onPointerCancel={onUp}
            // A tap, also in the middle of the way, turns the panel to the other end
            onClick={() => {
              if (tapped.current) tapped.current = false;
              else settle(goal.current ? 0 : 1);
            }}
            onKeyDown={(e) => {
              if (e.key !== "ArrowDown" && e.key !== "ArrowUp" && e.key !== "Escape") return;
              e.preventDefault();
              settle(e.key === "ArrowDown" ? 1 : 0);
            }}
          >
            <i aria-hidden="true" data-slot="panel-spark" />
            <i aria-hidden="true" data-slot="summary-grip-pill" />
            <span aria-hidden="true" data-slot="summary-grip-label">
              <em>{names.closed}</em>
              <em>{names.open}</em>
            </span>
          </button>
        ) : null}
        {bar}
        <div ref={scrollRef} data-slot="panel-scroll">
          {children}
        </div>
      </div>
      <div data-slot="panel-end" aria-hidden="true" />
    </>
  );
}
