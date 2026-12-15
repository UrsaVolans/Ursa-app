// Bottom bar and adjacent "Идея или баг" (Idea or bug) round button (.navdock in app/index.html).
// Tabs are links: active tab (aria-current="page") expands to show its label; others show icon only.
import { Link, useLocation } from "@tanstack/react-router";
import { useState } from "react";
import { FeedbackSheet } from "~/components/feedback/feedback-sheet";
import { Icon } from "~/components/icons/icon";
import type { UiIconName } from "~/components/icons/paths";

const TABS: { to: "/" | "/projects" | "/spheres" | "/menu"; label: string; icon: UiIconName }[] = [
  { to: "/", label: "Сегодня", icon: "navToday" },
  { to: "/projects", label: "Проекты", icon: "navProjects" },
  { to: "/spheres", label: "Сферы", icon: "navSpheres" },
  { to: "/menu", label: "Меню", icon: "navMenu" },
];

export function NavDock() {
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  // "Все привычки" (/habits) is launched from Menu, so keep Menu highlighted (#332)
  const inHabits = useLocation({ select: (l) => l.pathname.startsWith("/habits") });

  return (
    <div data-slot="navdock">
      <nav data-slot="nav" aria-label="Разделы">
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
      {/* "Идея или баг" (Idea or bug) sheet — P5.14 (#202) */}
      <button
        type="button"
        data-slot="feedback-launch"
        aria-label="Идея или баг"
        aria-haspopup="dialog"
        onClick={() => setFeedbackOpen(true)}
      >
        <Icon name="feedback" size={24} />
      </button>
      <FeedbackSheet open={feedbackOpen} onOpenChange={setFeedbackOpen} />
    </div>
  );
}
