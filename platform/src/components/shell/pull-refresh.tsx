// Pull to refresh on screens with a list (docs/design-reference.md, "Loading, offline and failed
// save"): a pull of 64 px at the top turns a ring on the panel edge; it leaves when the records
// arrive. The passive:false touchmove listener is attached only during a drag started at the top, so
// normal scrolling stays unblocked (#44).
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import { refreshAll } from "~/data/use-data";

const THRESHOLD = 64;
const SLOP = 6;

/** The list under the finger is scrolled away from its top. */
const scrolled = (target: EventTarget | null) => {
  if (window.scrollY > 0) return true;
  for (let el = target instanceof Element ? target : null; el; el = el.parentElement) {
    if (el.scrollTop > 0) return true;
  }
  return false;
};

/** The ring stands on the upper edge of the panel of the screen. */
const panelEdge = () =>
  document.querySelector('[data-slot="sec-panel"], [data-slot="panel"]')?.getBoundingClientRect()
    .top;

/** Disallow pull-to-refresh while a sheet/menu is open or drag begins on a strip or panel. */
const blocked = () =>
  !!document.querySelector('[data-slot="sheet"], [role="menu"], [role="alertdialog"]');

export function PullRefresh({ enabled }: { enabled: boolean }) {
  const el = useRef<HTMLDivElement>(null);
  const qc = useQueryClient();
  const enabledRef = useRef(enabled);
  useEffect(() => {
    enabledRef.current = enabled;
  }, [enabled]);

  useEffect(() => {
    const ptr = el.current;
    if (!ptr) return;
    let g: { id: number; x: number; y: number; dy: number; base: number; pulling: boolean } | null =
      null;
    let loading = false;
    let hideTimer = 0;

    const show = (progress: number) => {
      clearTimeout(hideTimer);
      const top = panelEdge();
      if (top !== undefined) ptr.style.setProperty("--edge", `${top}px`);
      ptr.dataset.on = "";
      ptr.style.setProperty("--p", String(progress));
    };
    const hide = () => {
      if (loading || !("on" in ptr.dataset)) return;
      clearTimeout(hideTimer);
      delete ptr.dataset.loading;
      ptr.style.setProperty("--p", "0");
      hideTimer = window.setTimeout(() => delete ptr.dataset.on, 200);
    };
    const stop = () => {
      document.removeEventListener("touchmove", move);
      g = null;
    };
    const reload = async () => {
      loading = true;
      show(1);
      ptr.dataset.loading = "";
      await refreshAll(qc).catch(() => {});
      loading = false;
      hide();
    };
    const isBlocked = () => !enabledRef.current || blocked();

    function move(e: TouchEvent) {
      if (!g) return;
      const t = [...e.touches].find((x) => x.identifier === g!.id);
      if (!t || e.touches.length !== 1 || scrolled(e.target) || isBlocked()) {
        stop();
        hide();
        return;
      }
      const dx = t.clientX - g.x;
      const dy = t.clientY - g.y;
      if (!g.pulling) {
        if (Math.abs(dx) < SLOP && Math.abs(dy) < SLOP) return;
        // Not a downward pull gesture — yield back to normal scrolling
        if (Math.abs(dx) > Math.abs(dy) || dy <= 0) {
          stop();
          hide();
          return;
        }
        g.pulling = true;
        g.base = dy; // Start from zero to avoid a jump over the initial slop pixels
      }
      if (e.cancelable) e.preventDefault();
      g.dy = Math.max(0, dy - g.base);
      show(Math.min(1, g.dy / THRESHOLD));
    }
    const start = (e: TouchEvent) => {
      if (g) {
        stop();
        hide();
      }
      if (loading || e.touches.length !== 1 || scrolled(e.target) || isBlocked()) return;
      if (e.target instanceof Element && e.target.closest('[data-slot="navdock"], [data-no-ptr]'))
        return;
      const t = e.touches[0]!;
      g = { id: t.identifier, x: t.clientX, y: t.clientY, dy: 0, base: 0, pulling: false };
      document.addEventListener("touchmove", move, { passive: false });
    };
    const end = (e: TouchEvent) => {
      if (!g || e.touches.length) return;
      const s = g;
      stop();
      if (isBlocked()) return hide();
      if (s.pulling && s.dy >= THRESHOLD) void reload();
      else hide();
    };
    const cancel = () => {
      stop();
      hide();
    };

    document.addEventListener("touchstart", start, { passive: true });
    document.addEventListener("touchend", end, { passive: true });
    document.addEventListener("touchcancel", cancel, { passive: true });
    return () => {
      stop();
      clearTimeout(hideTimer);
      document.removeEventListener("touchstart", start);
      document.removeEventListener("touchend", end);
      document.removeEventListener("touchcancel", cancel);
    };
  }, [qc]);

  return (
    <div ref={el} data-slot="ptr" aria-hidden="true">
      <i />
    </div>
  );
}
