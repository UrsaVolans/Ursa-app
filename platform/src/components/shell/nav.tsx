// Bottom bar and adjacent quick-add round button (#494; was "Idea or bug", now a Menu tile).
// Tabs are links: active tab (aria-current="page") expands to show its label; others show icon only.
import { Link, useLocation } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { Icon } from "~/components/icons/icon";
import type { UiIconName } from "~/components/icons/paths";
import { QuickAddSheet } from "~/components/shell/quick-add-sheet";

const TABS: { to: "/" | "/projects" | "/spheres" | "/menu"; label: string; icon: UiIconName }[] = [
  { to: "/", label: "Today", icon: "navToday" },
  { to: "/projects", label: "Projects", icon: "navProjects" },
  { to: "/spheres", label: "Spheres", icon: "navSpheres" },
  { to: "/menu", label: "Menu", icon: "navMenu" },
];

export function NavDock() {
  const [quickOpen, setQuickOpen] = useState(false);
  const [glint, setGlint] = useState(false);
  const glintTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const glintFrame = useRef<number | null>(null);
  // Keep Menu highlighted on its linked list and detail screens.
  const inMenuSection = useLocation({
    select: (l) => l.pathname.startsWith("/habits") || l.pathname === "/notes",
  });

  useEffect(() => {
    return () => {
      if (glintTimer.current) clearTimeout(glintTimer.current);
      if (glintFrame.current !== null) cancelAnimationFrame(glintFrame.current);
    };
  }, []);

  /** One-shot interruptible Living Glass rim glint on tap (safe under rapid repeat taps). */
  function triggerQuickGlint() {
    if (glintTimer.current) clearTimeout(glintTimer.current);
    if (glintFrame.current !== null) cancelAnimationFrame(glintFrame.current);
    setGlint(false);
    glintFrame.current = requestAnimationFrame(() => {
      setGlint(true);
      glintTimer.current = setTimeout(() => setGlint(false), 460);
    });
  }

  return (
    <div data-slot="navdock">
      <nav data-slot="nav" aria-label="Sections">
        {TABS.map((t) => (
          <Link
            key={t.to}
            to={t.to}
            // Today matches index route only; Projects stays highlighted on project detail pages
            activeOptions={{ exact: t.to === "/" }}
            inactiveProps={
              t.to === "/menu" && inMenuSection ? { "aria-current": "page" } : undefined
            }
            // Matching prototype: switching tabs always resets scroll to top
            resetScroll
          >
            <Icon name={t.icon} size={24} />
            <span>{t.label}</span>
          </Link>
        ))}
      </nav>
      {/* Quick add: task to Inbox or note for today (#494) */}
      <button
        type="button"
        data-slot="quick-launch"
        data-glint={glint ? "on" : undefined}
        aria-label="Quick add"
        aria-haspopup="dialog"
        onPointerDown={triggerQuickGlint}
        onClick={() => setQuickOpen(true)}
      >
        <span data-slot="quick-glint" aria-hidden="true" />
        <Icon name="plus" size={24} />
      </button>
      <QuickAddSheet open={quickOpen} onOpenChange={setQuickOpen} />
    </div>
  );
}
