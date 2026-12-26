// Summary behind the list on Today, Projects and Spheres. The header stays in place, the panel holds
// the handle and the list, which scrolls inside it ([data-slot="panel-scroll"]). The handle, the
// grouping row and a list that stands at its top pull the panel down over the summary; a tap on the
// handle does the same. A screen always opens with the summary closed (#722).
// Only the panel moves (translate3d): everything that answers to the movement (caption, summary, day
// strip, sky) carries data-pull and gets the progress 0–1 as --pull and the way in px as --pull-y.
// Geometry and look: styles/main-screens.css, movement: lib/glide.ts, gestures: lib/pulldown.ts.
import { useQueryClient } from "@tanstack/react-query";
import {
  type ReactNode,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { type Finger, type Glide, SLOP, clamp, fingerSpeed, glide } from "~/lib/glide";
import { type PulldownScreen, pullClaim, releaseGoal } from "~/lib/pulldown";

const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** y0 and from: where the finger and the panel were when the pull began, in px */
type Drag = { y0: number; from: number; finger: Finger; moved: boolean };

export function Pulldown({
  screen,
  summary,
  names,
  bar,
  glass,
  children,
}: {
  screen: PulldownScreen;
  /** What lies behind the panel; without it there is no handle */
  summary: ReactNode;
  names: { closed: ReactNode; open: ReactNode; show: string; hide: string };
  /** Row under the handle that does not scroll; it also pulls the panel */
  bar?: ReactNode;
  /** Layers of the panel itself, back to front; a <div> among them stands still while the panel moves */
  glass?: ReactNode;
  children: ReactNode;
}) {
  const qc = useQueryClient();
  const summaryId = useId();
  const boxRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const gripRef = useRef<HTMLButtonElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  /** Progress, where it goes, full travel in px, free space under the list */
  const at = useRef(0);
  const goal = useRef<0 | 1>(0);
  const span = useRef(0);
  const pad = useRef(0);
  /** From the top of the summary to the closed panel */
  const above = useRef(0);
  const anim = useRef(0);
  const run = useRef<{ glide: Glide; start: number } | null>(null);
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
      // The list reaches under the bottom bar by the way the panel went: let its end scroll into view.
      // Sizes are read before anything is written, so that a frame does not lay out the list twice
      if (!whole) {
        if (p) scroll.style.setProperty("--reach", `${span.current}px`);
        const end = scroll.scrollHeight - scroll.clientHeight - span.current + y;
        if (p && scroll.scrollTop > end) scroll.scrollTop = Math.max(0, end);
        if (!p) scroll.style.removeProperty("--reach");
      }
      fades();
      panel.style.transform = p ? `translate3d(0,${y.toFixed(1)}px,0)` : "";
      panel.parentElement?.toggleAttribute("data-pulled", p > 0);
      boxRef.current?.style.setProperty("--shown", `${(above.current + y).toFixed(1)}px`);
      for (const el of document.querySelectorAll<HTMLElement>("[data-pull]")) {
        el.style.setProperty("--pull", p.toFixed(4));
        el.style.setProperty("--pull-y", `${y.toFixed(1)}px`);
      }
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

  /** Stops the panel where it is; returns the speed it had, in px/ms. */
  const halt = useCallback(() => {
    cancelAnimationFrame(anim.current);
    const was = run.current;
    run.current = null;
    return was ? was.glide.speedAt(performance.now() - was.start) : 0;
  }, []);

  /** To one of the ends, going on with the speed of the finger, or of the movement it turns back. */
  const settle = useCallback(
    (to: 0 | 1, speed?: number) => {
      const had = halt();
      const main = panelRef.current?.parentElement;
      goal.current = to;
      setOpen(to === 1);
      // An opened summary asks for fresh data by itself, there is no pull-to-refresh here
      if (to) void qc.refetchQueries({ type: "active", stale: true });
      const way = Math.max(1, span.current);
      const move = glide(at.current * way, to * way, speed ?? had);
      if (reduced() || !move.ms) {
        main?.removeAttribute("data-moving");
        return apply(to);
      }
      const start = performance.now();
      run.current = { glide: move, start };
      main?.setAttribute("data-moving", "");
      const step = (now: number) => {
        const t = now - start;
        if (t < move.ms) {
          apply(Math.max(0, move.at(t) / way));
          anim.current = requestAnimationFrame(step);
          return;
        }
        run.current = null;
        apply(to);
        main?.removeAttribute("data-moving");
      };
      anim.current = requestAnimationFrame(step);
    },
    [apply, halt, qc],
  );

  const grab = useCallback(
    (y: number, moved: boolean, time: number): Drag => {
      halt();
      const finger = fingerSpeed();
      finger.move(y, time);
      return { y0: y, from: at.current * span.current, finger, moved };
    },
    [halt],
  );

  /** The finger moved to y: the panel follows it exactly and stops at both ends. */
  const follow = useCallback(
    (d: Drag, y: number, time: number) => {
      d.finger.move(y, time);
      apply(clamp((d.from + y - d.y0) / Math.max(1, span.current)));
    },
    [apply],
  );

  const release = useCallback(
    (d: Drag, time: number) => {
      const speed = d.finger.at(time);
      settle(releaseGoal(at.current, speed), speed);
    },
    [settle],
  );

  useLayoutEffect(() => {
    measure();
    apply(at.current);
  }, [apply, has, measure]);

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

    const finish = (time: number) => {
      document.removeEventListener("touchmove", move, { capture: true });
      document.removeEventListener("touchend", end, { capture: true });
      document.removeEventListener("touchcancel", end, { capture: true });
      const d = g?.d;
      g = null;
      drag.current = null;
      if (d) release(d, time);
    };
    function move(e: TouchEvent) {
      if (!g) return;
      const t = [...e.touches].find((x) => x.identifier === g!.id);
      if (!t || e.touches.length !== 1) return finish(e.timeStamp);
      if (!g.d) {
        // A row or a card is already lifted by a long press: the gesture is its own
        if (panel!.querySelector(".is-drag")) return finish(e.timeStamp);
        const claim = pullClaim(t.clientX - g.x, t.clientY - g.y, g.start);
        if (claim === "wait") return;
        if (claim === "pass") return finish(e.timeStamp);
        g.d = grab(t.clientY, true, e.timeStamp);
        drag.current = g.d;
      }
      if (e.cancelable) e.preventDefault();
      follow(g.d, t.clientY, e.timeStamp);
    }
    function end(e: TouchEvent) {
      if (!g || [...e.touches].some((x) => x.identifier === g!.id)) return;
      finish(e.timeStamp);
    }
    const start = (e: TouchEvent) => {
      if (g) finish(e.timeStamp);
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
      release(d, e.timeStamp);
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
          <div data-slot="panel-glass" data-pull="" aria-hidden="true">
            {glass}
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
              drag.current = grab(e.clientY, false, e.timeStamp);
              e.currentTarget.setPointerCapture(e.pointerId);
            }}
            onPointerMove={(e) => {
              const d = drag.current;
              if (!d) return;
              if (!d.moved) {
                if (Math.abs(e.clientY - d.y0) < SLOP) return;
                d.moved = true;
                d.y0 = e.clientY;
              }
              follow(d, e.clientY, e.timeStamp);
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
