import { Link, createFileRoute } from "@tanstack/react-router";
import { Icon } from "~/components/icons/icon";
import { Round } from "~/components/ui/button";

// Экран проекта — заглушка каркаса (П5.1): «Назад» к списку. Сам экран — П5.9.
export const Route = createFileRoute("/_app/projects/$projectId")({
  staticData: { view: "project" },
  component: Project,
});

function Project() {
  return (
    <section aria-label="Проект">
      <div className="mb-sp-7 flex items-center gap-sp-5">
        <Round asChild aria-label="Назад">
          <Link to="/projects">
            <Icon name="back" stroke={2} />
          </Link>
        </Round>
      </div>
    </section>
  );
}
