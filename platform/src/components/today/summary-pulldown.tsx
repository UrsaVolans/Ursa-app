// Today day summary sheet (Variant 2), stage 2. Header and day strip stay fixed while
// below sits the panel: handle, groupings, and task list scrolling inside the panel
// ([data-slot="today-scroll"]) rather than the whole page. Summary sits underneath; the sheet
// shifts the panel down (translate3d) and clips the summary to the gap between header and panel
// without redrawing the list. Drag by the handle (touch and mouse), the grouping row, or the list
// when at the very top; an upward swipe on the panel closes an open summary. Today has no pull-to-refresh
// (owner decision of 2026-12-13): data refreshes by itself, and opening the summary refetches it.
// Open state persists on device. Spring, rubber, and gesture arbitration live in lib/day-summary.ts.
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
import { toast } from "~/components/ui/toast";
import { pullClaim, rubber, settleTarget, springStep } from "~/lib/day-summary";

const HINT_KEY = "lifeapp.summaryHint";
const OPEN_KEY = "lifeapp.summaryOpen";
const MOVE_PX = 6;

function reduced() {
  return (
    typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

function readOpen() {
  try {
    return localStorage.getItem(OPEN_KEY) === "1";
  } catch {
    return false;
  }
}

function writeOpen(open: boolean) {
  try {
    localStorage.setItem(OPEN_KEY, open ? "1" : "0");
  } catch {
    // will remain closed on next load if storage is unavailable
  }
}

type Drag = { startY: number; base: number; moved: boolean; samples: [number, number][] };

export function SummaryPulldown({
  summary,
  modes,
  closeLabel,
  children,
}: {
  /** Day summary content below the panel */
  summary: ReactNode;
  /** Grouping row at the top of the panel — also acts as a drag handle */
  modes: ReactNode;
  /** Handle caption while the summary is open */
  closeLabel: string;
  /** Day list scrolling inside the panel */
  children: ReactNode;
}) {
  const qc = useQueryClient();
  const summaryId = useId();
  const boxRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const yRef = useRef(0);
  const anim = useRef(0);
  const full = useRef(false);
  const drag = useRef<Drag | null>(null);
  const suppressClick = useRef(false);
  const hintCancelled = useRef(false);
  const hintTimer = useRef<number | null>(null);
  const [open, setOpen] = useState(false);

  const cancelHint = useCallback(() => {
    hintCancelled.current = true;
    if (hintTimer.current != null) {
      window.clearTimeout(hintTimer.current);
      hintTimer.current = null;
    }
  }, []);

  const max = () => innerRef.current?.offsetHeight ?? 0;

  const apply = useCallback((y: number) => {
    yRef.current = y;
    const shown = Math.max(0, y);
    const panel = panelRef.current;
    if (panel) panel.style.transform = shown ? `translate3d(0,${shown}px,0)` : "";
    const box = boxRef.current;
    if (box) box.style.height = `${shown}px`;
  }, []);

  /** Animate with spring to target; remember persists open state (false for peek hint). */
  const springTo = useCallback(
    (target: number, velocity = 0, k?: number, remember = true) => {
      cancelAnimationFrame(anim.current);
      const goingOpen = target > 0;
      // Auto-resize height to fit summary only when fully opened (not during the peek hint)
      full.current = goingOpen && target >= max() - 1;
      setOpen(goingOpen);
      if (remember) {
        writeOpen(goingOpen);
        // Summary opened — refresh stale queries without needing a button or pull-to-refresh
        if (goingOpen) void qc.refetchQueries({ type: "active", stale: true });
      }
      const panel = panelRef.current;
      // will-change: transform on this panel drops its backdrop-filter for the whole gesture (#486).
      const markPulling = (on: boolean) => {
        if (!panel) return;
        if (on) panel.dataset.pulling = "";
        else delete panel.dataset.pulling;
      };
      if (reduced()) {
        markPulling(false);
        apply(target);
        return Promise.resolve();
      }
      markPulling(true);
      let v = Math.max(-4500, Math.min(4500, velocity));
      let last = performance.now();
      return new Promise<void>((res) => {
        const step = (now: number) => {
          const dt = Math.min(0.05, (now - last) / 1000);
          last = now;
          const s = springStep(yRef.current, v, target, dt, k);
          v = s.v;
          apply(s.y);
          if (s.done) {
            markPulling(false);
            res();
          } else anim.current = requestAnimationFrame(step);
        };
        anim.current = requestAnimationFrame(step);
      });
    },
    [apply, qc],
  );

  /** Released after dragging: settle using release velocity. */
  const release = useCallback(
    (d: Drag) => {
      const a = d.samples[0]!;
      const b = d.samples[d.samples.length - 1]!;
      const dt = (b[0] - a[0]) / 1000;
      const vel = dt > 0.008 && performance.now() - b[0] < 80 ? (b[1] - a[1]) / dt : 0;
      void springTo(settleTarget(yRef.current, vel, max()), vel);
    },
    [springTo],
  );

  /** Finger or pointer moved dy px from drag start. */
  const follow = useCallback(
    (d: Drag, dy: number) => {
      const raw = d.base + dy;
      apply(rubber(raw, max()));
      const t = performance.now();
      d.samples.push([t, raw]);
      while (d.samples.length > 2 && t - d.samples[0]![0] > 100) d.samples.shift();
    },
    [apply],
  );

  // Cap summary height to the space above the bottom bar so the groupings stay visible. Content is clipped, not scrolled.
  useEffect(() => {
    const scroll = scrollRef.current;
    const inner = innerRef.current;
    if (!scroll || !inner || typeof ResizeObserver === "undefined") return;
    const fit = () => {
      const pad = parseFloat(getComputedStyle(scroll).paddingBottom) || 0;
      inner.style.maxHeight = `${Math.max(0, scroll.clientHeight - pad)}px`;
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(scroll);
    return () => ro.disconnect();
  }, []);

  // Summary height changed (data arrived or day switched) — keep open sheet aligned
  useEffect(() => {
    const inner = innerRef.current;
    if (!inner || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => {
      if (open && full.current && !drag.current) apply(max());
    });
    ro.observe(inner);
    return () => ro.disconnect();
  }, [open, apply]);

  // Restore previously open summary immediately before first paint without animation;
  // handle label and inert attributes follow right after
  useLayoutEffect(() => {
    if (!readOpen()) return;
    full.current = true;
    apply(max());
    startTransition(() => setOpen(true));
  }, [apply]);

  // First-run hint: sheet peeks open slightly and closes
  useEffect(() => {
    let seen = false;
    try {
      seen = localStorage.getItem(HINT_KEY) === "1";
    } catch {
      seen = true;
    }
    if (seen || hintCancelled.current) return;
    // Mark as seen only when hint actually plays (effects run twice in dev StrictMode)
    const t = window.setTimeout(async () => {
      hintTimer.current = null;
      if (hintCancelled.current) return;
      try {
        localStorage.setItem(HINT_KEY, "1");
      } catch {
        // will retry on next load if storage is unavailable
      }
      toast("Pull the bar down for the day summary");
      // Skip peek if screen slid away (month calendar open), or summary is already open/dragging
      const busy = () => hintCancelled.current || !!drag.current || yRef.current > 0;
      if (reduced() || busy() || panelRef.current?.closest("[data-cal]")) return;
      const peek =
        parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--btn-xl")) || 0;
      await springTo(peek, 700, 260, false);
      if (hintCancelled.current || drag.current) return;
      await new Promise<void>((r) => {
        hintTimer.current = window.setTimeout(() => {
          hintTimer.current = null;
          r();
        }, 250);
      });
      if (!hintCancelled.current && !drag.current) await springTo(0, 0, 260, false);
    }, 900);
    hintTimer.current = t;
    return () => {
      window.clearTimeout(t);
      if (hintTimer.current != null) {
        window.clearTimeout(hintTimer.current);
        hintTimer.current = null;
      }
    };
  }, [springTo]);

  useEffect(() => () => cancelAnimationFrame(anim.current), []);

  // Touch on panel: drag via the grouping row, list when at top, or anywhere while summary is open.
  // Attach non-passive touchmove on document only for the active gesture so normal list
  // scroll stays unblocked (matches pull-to-refresh, #44). Capture phase runs before task drag
  // (use-task-drag) so task drag sees the gesture is already owned by the sheet.
  useEffect(() => {
    const panel = panelRef.current;
    const scroll = scrollRef.current;
    if (!panel || !scroll) return;
    let g: {
      id: number;
      x: number;
      y: number;
      start: { open: boolean; atTop: boolean; zone: boolean };
      d: Drag | null;
    } | null = null;

    /** Gesture ended: remove listeners and settle sheet if it was being dragged. */
    const finish = () => {
      document.removeEventListener("touchmove", move, { capture: true });
      document.removeEventListener("touchend", end, { capture: true });
      document.removeEventListener("touchcancel", end, { capture: true });
      const d = g?.d;
      g = null;
      if (!d) return;
      drag.current = null;
      release(d);
    };
    function move(e: TouchEvent) {
      if (!g) return;
      const t = [...e.touches].find((x) => x.identifier === g!.id);
      if (!t || e.touches.length !== 1) return finish();
      if (!g.d) {
        // Task is already being long-press dragged — gesture belongs to it, not the sheet
        if (panel!.querySelector('[data-slot="twrap"].is-drag')) return finish();
        const claim = pullClaim(t.clientX - g.x, t.clientY - g.y, g.start, MOVE_PX);
        if (claim === "wait") return;
        if (claim === "pass") return finish();
        cancelHint();
        cancelAnimationFrame(anim.current);
        // Measure dy from the claim point to avoid jumping on initial threshold pixels
        g.d = {
          startY: t.clientY,
          base: yRef.current,
          moved: true,
          samples: [[performance.now(), yRef.current]],
        };
        drag.current = g.d;
      }
      // Sheet is dragging: prevent list scroll and cancel any pending task long-press
      if (e.cancelable) e.preventDefault();
      follow(g.d, t.clientY - g.d.startY);
    }
    function end(e: TouchEvent) {
      if (!g || [...e.touches].some((x) => x.identifier === g!.id)) return;
      finish();
    }
    const start = (e: TouchEvent) => {
      if (g) finish();
      if (e.touches.length !== 1) return;
      const el = e.target instanceof Element ? e.target : null;
      // Handle drags via its own pointer events (supports both touch and mouse)
      if (!el || el.closest('[data-slot="summary-grip"]')) return;
      const s = {
        open: yRef.current > 0,
        atTop: scroll.scrollTop <= 0,
        zone: !!el.closest('[data-slot="modes"]'),
      };
      // Gesture cannot claim the sheet — attach nothing and let scrolling proceed normally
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
  }, [cancelHint, follow, release]);

  const onPointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0) return;
    cancelHint();
    cancelAnimationFrame(anim.current);
    drag.current = {
      startY: e.clientY,
      base: yRef.current,
      moved: false,
      samples: [[performance.now(), yRef.current]],
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const d = drag.current;
    if (!d) return;
    const dy = e.clientY - d.startY;
    if (!d.moved && Math.abs(dy) > MOVE_PX) d.moved = true;
    if (!d.moved) return;
    e.preventDefault();
    follow(d, dy);
  };
  const onPointerUp = () => {
    const d = drag.current;
    drag.current = null;
    if (!d || !d.moved) return; // tap is handled by onClick
    release(d);
    suppressClick.current = true;
  };

  const toggle = () => {
    cancelHint();
    if (suppressClick.current) {
      suppressClick.current = false;
      return;
    }
    void springTo(yRef.current > max() / 2 ? 0 : max());
  };

  return (
    <>
      {/* Summary below panel: out of flow, revealed in the gap while the panel shifts down */}
      <div data-slot="summary-dock">
        <div
          ref={boxRef}
          id={summaryId}
          data-slot="summary-box"
          data-open={open ? "" : undefined}
          aria-hidden={!open}
          inert={!open}
        >
          <div ref={innerRef} data-slot="summary-inner">
            {summary}
          </div>
        </div>
      </div>
      <div ref={panelRef} data-slot="panel">
        <button
          type="button"
          data-slot="summary-grip"
          aria-expanded={open}
          aria-controls={summaryId}
          aria-label={open ? "Hide day summary" : "Show day summary"}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          onClick={toggle}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") {
              e.preventDefault();
              cancelHint();
              void springTo(max());
            } else if (e.key === "ArrowUp" || e.key === "Escape") {
              e.preventDefault();
              cancelHint();
              void springTo(0);
            }
          }}
        >
          <i aria-hidden="true" />
          <span data-slot="summary-grip-label" aria-hidden="true">
            {open ? closeLabel : "Day summary"}
          </span>
        </button>
        {modes}
        <div ref={scrollRef} data-slot="today-scroll">
          {children}
        </div>
      </div>
    </>
  );
}
