// «Потянуть вниз» — обновить данные (#27, #50; nav.js в прототипе).
// Индикатор как в iPhone: 8 лучиков проявляются по одному, пока тянешь, и крутятся шагами после отпускания.
// Слушатель touchmove (он отменяет прокрутку, passive:false) висит на документе только пока идёт жест,
// начатый наверху страницы: обычная прокрутка его не ждёт (#44). Рисуем раз за кадр, только transform и opacity.
// Прототип после жеста перезагружал страницу; здесь — перечитываем данные из облака (refreshAll).
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import { SPINNER_ICON } from "~/components/icons/paths";
import { refreshAll } from "~/data/use-data";

const THRESHOLD = 70;
const SLOP = 6;
const MAX = 140;

/** Нельзя тянуть: открыта шторка или всплывашка, или жест начался на полосе дней, годов или панели. */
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
    let frame = 0;
    let pull = 0;
    let hideTimer = 0;
    let loading = false;

    const paint = (p: number) => {
      clearTimeout(hideTimer);
      const progress = Math.min(1, Math.max(0, p / THRESHOLD));
      const over = Math.min(1, Math.max(0, (p - THRESHOLD) / (MAX - THRESHOLD)));
      ptr.dataset.on = "";
      delete ptr.dataset.settle;
      ptr.style.setProperty("--p", String(progress));
      ptr.style.transform = `translate3d(-50%,${(progress - 1) * 60 + over * 40}%,0)`;
    };
    const queue = (p: number) => {
      pull = p;
      if (!frame)
        frame = requestAnimationFrame(() => {
          frame = 0;
          paint(pull);
        });
    };
    const hide = () => {
      if (loading || !("on" in ptr.dataset)) return;
      clearTimeout(hideTimer);
      delete ptr.dataset.loading;
      ptr.dataset.settle = "";
      ptr.style.setProperty("--p", "0");
      ptr.style.transform = "translate3d(-50%,-60%,0)";
      hideTimer = window.setTimeout(() => {
        delete ptr.dataset.on;
        delete ptr.dataset.settle;
      }, 200);
    };
    const stop = () => {
      document.removeEventListener("touchmove", move);
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
      g = null;
    };
    const reload = async () => {
      loading = true;
      clearTimeout(hideTimer);
      ptr.dataset.on = "";
      ptr.dataset.settle = "";
      ptr.dataset.loading = "";
      ptr.style.setProperty("--p", "1");
      ptr.style.transform = "translate3d(-50%,0,0)";
      await refreshAll(qc).catch(() => {});
      loading = false;
      hide();
    };
    const isBlocked = () => !enabledRef.current || blocked();

    function move(e: TouchEvent) {
      if (!g) return;
      const t = [...e.touches].find((x) => x.identifier === g!.id);
      if (!t || e.touches.length !== 1 || window.scrollY > 0 || isBlocked()) {
        stop();
        hide();
        return;
      }
      const dx = t.clientX - g.x;
      const dy = t.clientY - g.y;
      if (!g.pulling) {
        if (Math.abs(dx) < SLOP && Math.abs(dy) < SLOP) return;
        // Не наш жест — отпускаем прокрутку
        if (Math.abs(dx) > Math.abs(dy) || dy <= 0) {
          stop();
          hide();
          return;
        }
        g.pulling = true;
        g.base = dy; // отсчёт с нуля, без скачка на первых пикселях
      }
      if (e.cancelable) e.preventDefault();
      g.dy = Math.min(MAX, Math.max(0, dy - g.base));
      queue(g.dy);
    }
    const start = (e: TouchEvent) => {
      if (g) {
        stop();
        hide();
      }
      if (loading || e.touches.length !== 1 || window.scrollY > 0 || isBlocked()) return;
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
      {/* oxlint-disable-next-line react/no-danger -- константа из paths.ts */}
      <svg
        viewBox="0 0 24 24"
        strokeWidth="2.4"
        dangerouslySetInnerHTML={{ __html: SPINNER_ICON }}
      />
    </div>
  );
}
