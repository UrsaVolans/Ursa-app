// Нижняя панель и круглая кнопка «Идея или баг» рядом (.navdock в app/index.html).
// Разделы — ссылки: выбранный (aria-current="page") шире и с подписью, остальные — только значок.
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
  // «Все привычки» (/habits) открываются из «Меню» — там подсвечено «Меню» (#332)
  const inHabits = useLocation({ select: (l) => l.pathname.startsWith("/habits") });

  return (
    <div data-slot="navdock">
      <nav data-slot="nav" aria-label="Разделы">
        {TABS.map((t) => (
          <Link
            key={t.to}
            to={t.to}
            // «Сегодня» — только на главной; «Проекты» — и на экране проекта
            activeOptions={{ exact: t.to === "/" }}
            inactiveProps={t.to === "/menu" && inHabits ? { "aria-current": "page" } : undefined}
            // Как в прототипе: переход по разделам — всегда наверх страницы
            resetScroll
          >
            <Icon name={t.icon} size={24} />
            <span>{t.label}</span>
          </Link>
        ))}
      </nav>
      {/* Шторка «Идея или баг» — П5.14 (#202) */}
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
