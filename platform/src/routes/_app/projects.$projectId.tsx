import { createFileRoute } from "@tanstack/react-router";
import { ProjectScreen } from "~/components/projects/project-screen";
import { collectionQuery } from "~/data/use-data";
import { taskSpheresQuery } from "~/data/use-today-board";

// Project screen: details, statuses, tasks (P5.9 / #197). Reference: app/js/project.js.
export const Route = createFileRoute("/_app/projects/$projectId")({
  staticData: { view: "project" },
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.prefetchQuery(collectionQuery("projects")),
      context.queryClient.prefetchQuery(collectionQuery("spheres")),
      context.queryClient.prefetchQuery(collectionQuery("tasks")),
      context.queryClient.prefetchQuery(taskSpheresQuery),
    ]),
  component: ProjectRoute,
});

function ProjectRoute() {
  const { projectId } = Route.useParams();
  return <ProjectScreen projectId={projectId} />;
}
