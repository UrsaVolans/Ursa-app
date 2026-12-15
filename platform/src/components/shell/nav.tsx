// Bottom bar and adjacent "Idea or bug" round button (.navdock in prototype HTML).
// Tabs are links: active tab (aria-current="page") expands to show its label; others show icon only.
import { Link, useLocation } from "@tanstack/react-router";
import { useState } from "react";
import { FeedbackSheet } from "~/components/feedback/feedback-sheet";
import { Icon } from "~/components/icons/icon";
import type { UiIconName } from "~/components/icons/paths";

const TABS: { to: "/" | "/projects" | "/spheres" | "/menu"; label: string; icon: UiIconName }[] = [
  { to: "/", label: "Today", icon: "navToday" },
  { to: "/projects", label: "Projects", icon: "navProjects" },
  { to: "/spheres", label: "Spheres", icon: "navSpheres" },
  { to: "/menu", label: "Menu", icon: "navMenu" },
];

export function NavDock() {
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  // "All habits" (/habits) is launched from Menu, so keep Menu highlighted (#332)
  const inHabits = useLocation({ select: (l) => l.pathname.startsWith("/habits") });

  return (
    <div data-slot="navdock">
      <nav data-slot="nav" aria-label="Sections">
        {TABS.map((t) => (
          <Link
            key={t.to}
            to={t.to}
            // Today matches index route only; Projects stays highlighted on project detail pages
            activeOptions={{ exact: t.to === "/" }}
            inactiveProps={t.to === "/menu" && inHabits ? { "aria-current": "page" } : undefined}
            // Matching prototype: switching tabs always resets scroll to top
            resetScroll
          >
            <Icon name={t.icon} size={24} />
            <span>{t.label}</span>
          </Link>
        ))}
      </nav>
      {/* Idea or bug sheet — P5.14 (#202) */}
      <button
        type="button"
        data-slot="feedback-launch"
        aria-label="Idea or bug"
        aria-haspopup="dialog"
        onClick={() => setFeedbackOpen(true)}
      >
        <Icon name="feedback" size={24} />
      </button>
      <FeedbackSheet open={feedbackOpen} onOpenChange={setFeedbackOpen} />
    </div>
  );
}
