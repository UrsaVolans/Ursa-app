// Spheres sheet: the Stars summary slides out between the header and the list panel and fills the
// screen down to the handle (#568). Only the handle can be dragged, so pull-to-refresh keeps working.
// Handle has data-no-ptr. Spring and rubber physics live in lib/day-summary.ts.
import { Fragment, type ReactNode, useCallback, useEffect, useId, useRef, useState } from "react";
import { toast } from "~/components/ui/toast";
import { rubber, settleTarget, springStep } from "~/lib/day-summary";

const HINT_KEY = "lifeapp.spheresHint";
const MOVE_PX = 6;

function reduced() {
  return (
    typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

type Drag = { startY: number; base: number; moved: boolean; samples: [number, number][] };

export function SpherePulldown({
  dash,
  children,
}: {
  /** Sheet content; null when no spheres exist yet (handle is hidden too). */
  dash: ReactNode;
  /** Panel content — spheres list. */
  children: ReactNode;
}) {
  const boxId = useId();
  const boxRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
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
  // Bumped each time the sheet starts opening from closed: remounts the content so the
  // Stars entrance plays again (#499).
  const [round, setRound] = useState(0);
  const replayIfClosed = () => {
    if (yRef.current <= 0.5) setRound((r) => r + 1);
  };
  const has = dash != null;

  const max = () => innerRef.current?.offsetHeight ?? 0;

  const apply = useCallback((y: number) => {
    yRef.current = y;
    const box = boxRef.current;
    if (!box) return;
    box.style.height = `${Math.max(0, y)}px`;
    // Fully open: only the handle of the list stays in sight, so the page has nothing to scroll
    box.toggleAttribute("data-full", y > 0 && y >= max() - 0.5);
  }, []);

  const springTo = useCallback(
    (target: number, velocity = 0, k?: number) => {
      cancelAnimationFrame(anim.current);
      const goingOpen = target > 0;
      // Auto-resize height only when fully expanded (not during the peek hint)
      full.current = goingOpen && target >= max() - 1;
      setOpen(goingOpen);
      if (reduced()) {
        apply(target);
        return Promise.resolve();
      }
      let v = Math.max(-4500, Math.min(4500, velocity));
      let last = performance.now();
      return new Promise<void>((res) => {
        const step = (now: number) => {
          const dt = Math.min(0.05, (now - last) / 1000);
          last = now;
          const s = springStep(yRef.current, v, target, dt, k);
          v = s.v;
          apply(s.y);
          if (s.done) res();
          else anim.current = requestAnimationFrame(step);
        };
        anim.current = requestAnimationFrame(step);
      });
    },
    [apply],
  );

  // Adjust height when content changes (data loaded, view switched) while sheet is open
  useEffect(() => {
    const inner = innerRef.current;
    if (!inner || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => {
      if (open && full.current && !drag.current) apply(max());
    });
    ro.observe(inner);
    return () => ro.disconnect();
  }, [open, apply, has]);

  // First-run hint: sheet peeks open slightly and closes
  useEffect(() => {
    if (!has) return;
    let seen = false;
    try {
      seen = localStorage.getItem(HINT_KEY) === "1";
    } catch {
      seen = true;
    }
    if (seen || hintCancelled.current) return;
    // Mark as seen only when the hint actually plays (effects run twice in dev StrictMode)
    const t = window.setTimeout(async () => {
      hintTimer.current = null;
      if (hintCancelled.current) return;
      try {
        localStorage.setItem(HINT_KEY, "1");
      } catch {
        // will retry on next load if storage is unavailable
      }
      toast("Pull the bar down — your sphere stars are there");
      if (hintCancelled.current || reduced() || drag.current || yRef.current > 0) return;
      const peek =
        parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--btn-xl")) || 0;
      await springTo(peek, 700, 260);
      if (hintCancelled.current || drag.current) return;
      await new Promise<void>((r) => {
        hintTimer.current = window.setTimeout(() => {
          hintTimer.current = null;
          r();
        }, 250);
      });
      if (!hintCancelled.current && !drag.current) await springTo(0, 0, 260);
    }, 900);
    hintTimer.current = t;
    return () => {
      window.clearTimeout(t);
      if (hintTimer.current != null) {
        window.clearTimeout(hintTimer.current);
        hintTimer.current = null;
      }
    };
  }, [springTo, has]);

  useEffect(() => () => cancelAnimationFrame(anim.current), []);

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
    if (!d.moved && Math.abs(dy) > MOVE_PX) {
      d.moved = true;
      if (dy > 0) replayIfClosed();
    }
    if (!d.moved) return;
    e.preventDefault();
    const raw = d.base + dy;
    apply(rubber(raw, max()));
    const t = performance.now();
    d.samples.push([t, raw]);
    while (d.samples.length > 2 && t - d.samples[0]![0] > 100) d.samples.shift();
  };
  const onPointerUp = () => {
    const d = drag.current;
    drag.current = null;
    if (!d || !d.moved) return; // tap is handled by onClick
    const a = d.samples[0]!;
    const b = d.samples[d.samples.length - 1]!;
    const dt = (b[0] - a[0]) / 1000;
    const vel = dt > 0.008 && performance.now() - b[0] < 80 ? (b[1] - a[1]) / dt : 0;
    void springTo(settleTarget(yRef.current, vel, max()), vel);
    suppressClick.current = true;
  };

  const toggle = () => {
    cancelHint();
    if (suppressClick.current) {
      suppressClick.current = false;
      return;
    }
    if (yRef.current > max() / 2) {
      void springTo(0);
      return;
    }
    replayIfClosed();
    void springTo(max());
  };

  return (
    <>
      {has ? (
        <div
          ref={boxRef}
          id={boxId}
          data-slot="dash-box"
          data-open={open ? "" : undefined}
          aria-hidden={!open}
          inert={!open}
        >
          <div ref={innerRef} data-slot="dash-inner">
            <Fragment key={round}>{dash}</Fragment>
          </div>
        </div>
      ) : null}
      {/* panel is a theme D hook (theme-d.css); ordinary block in theme A */}
      <div data-slot="panel">
        {has ? (
          <button
            type="button"
            data-slot="summary-grip"
            data-no-ptr=""
            aria-expanded={open}
            aria-controls={boxId}
            aria-label={open ? "Hide sphere stars" : "Show sphere stars"}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
            onClick={toggle}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") {
                e.preventDefault();
                cancelHint();
                replayIfClosed();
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
              {open ? (
                "Back to spheres"
              ) : (
                <>
                  <em data-theme-name="atlas">✦ Stars &amp; reflection</em>
                  <em data-theme-name="frosted">Light & balance</em>
                </>
              )}
            </span>
          </button>
        ) : null}
        {children}
      </div>
    </>
  );
}
