// What was seen on a sphere screen, kept by history entry, so "Back" from a project or a habit
// returns to the same tab, year, period and scroll place. Every tab has a place of its own.
import { useRouterState } from "@tanstack/react-router";
import { type RefObject, useLayoutEffect, useState } from "react";

export type SphereTab = "projects" | "habits" | "activity";
type View = { tab: SphereTab; year: number | null; anchor: string | null };

const kept = new Map<string, View & { tops: Partial<Record<SphereTab, number>> }>();

function keptOf(key: string) {
  const found = kept.get(key) ?? { tab: "projects", year: null, anchor: null, tops: {} };
  kept.set(key, found);
  return found;
}

export function useSpherePlaces(scrollRef: RefObject<HTMLDivElement | null>) {
  const entry = useRouterState({
    select: (s) => s.location.state.__TSR_key ?? s.location.pathname,
  });
  // The entry this screen was opened on: the router moves on before the screen leaves
  const [key] = useState(entry);
  const [view, setView] = useState<View>(() => {
    const { tab, year, anchor } = keptOf(key);
    return { tab, year, anchor };
  });

  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = keptOf(key).tops[view.tab] ?? 0;
  }, [key, scrollRef, view.tab]);

  return {
    ...view,
    show: (next: Partial<View>) => {
      Object.assign(keptOf(key), next);
      setView((was) => ({ ...was, ...next }));
    },
    onScroll: () => {
      const el = scrollRef.current;
      if (!el) return;
      keptOf(key).tops[view.tab] = el.scrollTop;
      // A pull on scrolled content scrolls it back instead of refreshing
      el.toggleAttribute("data-no-ptr", el.scrollTop > 0);
    },
  };
}
