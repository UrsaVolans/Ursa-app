import { createFileRoute } from "@tanstack/react-router";

// «Проекты» — заглушка каркаса (П5.1). Список, полоса годов и вид — П5.8.
export const Route = createFileRoute("/_app/projects/")({
  staticData: { view: "projects" },
  component: Projects,
});

function Projects() {
  return (
    <section aria-label="Проекты">
      <div data-slot="top">
        <h1>Проекты</h1>
      </div>
    </section>
  );
}
