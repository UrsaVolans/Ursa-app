// Bottom bar and adjacent quick-add round button (#494; was "Idea or bug", now a Menu tile).
// Tabs are links: active tab (aria-current="page") expands to show its label; others show icon only.
import { Link, useLocation } from "@tanstack/react-router";
import { useState } from "react";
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
  // Keep Menu highlighted on its linked list and detail screens.
  const inMenuSection = useLocation({
    select: (l) => l.pathname.startsWith("/habits") || l.pathname === "/notes",
  });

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
        aria-label="Quick add"
        aria-haspopup="dialog"
        onClick={() => setQuickOpen(true)}
      >
        <Icon name="plus" size={24} />
      </button>
      <QuickAddSheet open={quickOpen} onOpenChange={setQuickOpen} />
    </div>
  );
}
