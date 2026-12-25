// Tabs of the project screen: which one is open, the scroll place of every tab and of both views
// of History, and what stays under the header while the history scrolls.
// What was seen is kept by history entry, so "Back" from another screen returns to the same place.
import { useRouterState } from "@tanstack/react-router";
import { type RefObject, useCallback, useLayoutEffect, useRef, useState } from "react";

export type ProjectTabName = "project" | "history" | "links";
type View = { tab: ProjectTabName; notesOnly: boolean };
type Kept = View & { places: Record<string, number> };

const kept = new Map<string, Kept>();
/** The tab the next project opens with, when a link leads to a note of its history (search, #476) */
let opening: ProjectTabName = "project";
export const openNextOn = (tab: ProjectTabName) => void (opening = tab);
const nameOf = (v: View) => (v.tab === "history" && v.notesOnly ? "history-notes" : v.tab);
/** The record of one history entry; it is changed in place as the screen is scrolled */
function keptOf(key: string): Kept {
  const found = kept.get(key) ?? { tab: opening, notesOnly: false, places: {} };
  opening = "project";
  kept.set(key, found);
  return found;
}
const saveTop = (key: string, name: string, top: number) => {
  keptOf(key).places[name] = top;
};
const topOf = (key: string, name: string): number | undefined => keptOf(key).places[name];
const saveView = (key: string, view: View) => void Object.assign(keptOf(key), view);
const calm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export function useKeptPlaces(
  scrollRef: RefObject<HTMLDivElement | null>,
  /** false until the content that gives the screen its height is there */
  ready: boolean,
) {
  const entry = useRouterState({
    select: (s) => s.location.state.__TSR_key ?? s.location.pathname,
  });
  // The entry this screen was opened on: the router moves on before the screen leaves
  const [key] = useState(entry);
  const [view, setView] = useState<View>(() => {
    const { tab, notesOnly } = keptOf(key);
    return { tab, notesOnly };
  });
  const [stuck, setStuck] = useState(false);
  const name = nameOf(view);
  const current = useRef(name);
  /** The place before the last change of view, for a view that has none of its own yet */
  const last = useRef(topOf(key, name) ?? 0);
  const pending = useRef<string | null>(null);

  const parts = () => {
    const el = scrollRef.current;
    if (!el) return null;
    const mark = el.querySelector<HTMLElement>('[data-slot="pj-tabs-mark"]');
    const tabs = el.querySelector<HTMLElement>('[data-slot="pj-tabs"]');
    if (!mark || !tabs) return null;
    const top = parseFloat(getComputedStyle(tabs).getPropertyValue("--pj-stick")) || 0;
    /** The scroll place at which the tabs reach their place under the header */
    const stickAt = mark.offsetTop + mark.offsetHeight - top;
    return { el, stickAt };
  };

  /** Whether the tabs stay, and how much of the history lies under what stays */
  const sync = useCallback(() => {
    const p = parts();
    if (!p) return;
    const on = current.current.startsWith("history") && p.el.scrollTop >= p.stickAt - 0.5;
    setStuck(on);
    const line = p.el.querySelector<HTMLElement>('[data-slot="ph-line"]');
    const list = p.el.querySelector<HTMLElement>('[data-slot="ph-list"]');
    if (!line || !list) return;
    const cut = on
      ? Math.max(0, line.getBoundingClientRect().bottom - list.getBoundingClientRect().top)
      : 0;
    list.style.setProperty("--cut", `${cut}px`);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    saveTop(key, current.current, el.scrollTop);
    // A pull on scrolled content scrolls it back instead of refreshing
    el.toggleAttribute("data-no-ptr", el.scrollTop > 0);
    sync();
  };

  const jumpTo = (selector: string) => {
    const el = scrollRef.current;
    const target = el?.querySelector<HTMLElement>(selector);
    const line = el?.querySelector<HTMLElement>('[data-slot="ph-line"]');
    const p = parts();
    if (!el || !target || !line || !p) return false;
    const stickTop = parseFloat(getComputedStyle(line).top) || 0;
    const under = stickTop + line.offsetHeight;
    el.scrollTop += target.getBoundingClientRect().top - el.getBoundingClientRect().top - under;
    saveTop(key, current.current, el.scrollTop);
    sync();
    return true;
  };

  useLayoutEffect(() => {
    const el = scrollRef.current;
    current.current = name;
    if (!el || !ready) return;
    const p = parts();
    el.scrollTop = topOf(key, name) ?? Math.min(last.current, p?.stickAt ?? 0);
    saveTop(key, name, el.scrollTop);
    sync();
    if (pending.current && jumpTo(pending.current)) pending.current = null;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [name, ready]);

  const show = (next: Partial<View>) => {
    const el = scrollRef.current;
    if (el) {
      last.current = el.scrollTop;
      saveTop(key, current.current, el.scrollTop);
    }
    const merged = { ...view, ...next };
    saveView(key, merged);
    setView(merged);
  };

  return {
    ...view,
    stuck,
    onScroll,
    sync,
    show,
    /** History, all of it, with the element found by `selector` under the stuck line */
    openInHistory: (selector: string) => {
      if (current.current === "history") return void jumpTo(selector);
      pending.current = selector;
      show({ tab: "history", notesOnly: false });
    },
    toLatest: () => {
      const p = parts();
      p?.el.scrollTo({
        top: Math.min(p.el.scrollTop, p.stickAt),
        behavior: calm() ? "instant" : "smooth",
      });
    },
  };
}
