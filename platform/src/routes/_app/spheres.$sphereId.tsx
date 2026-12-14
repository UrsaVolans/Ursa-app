import { createFileRoute } from "@tanstack/react-router";
import { SphereScreen } from "~/components/spheres/sphere-screen";
import { collectionQuery } from "~/data/use-data";
import { taskSpheresQuery } from "~/data/use-today-board";

// Sphere screen (#5): header, vision, activity, projects by year; edit under "…". Opened by tapping a sphere in Spheres.
export const Route = createFileRoute("/_app/spheres/$sphereId")({
  staticData: { view: "sphere" },
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.prefetchQuery(collectionQuery("spheres")),
      context.queryClient.prefetchQuery(collectionQuery("projects")),
      context.queryClient.prefetchQuery(collectionQuery("tasks")),
      context.queryClient.prefetchQuery(collectionQuery("habits")),
      context.queryClient.prefetchQuery(collectionQuery("habitMarks")),
      context.queryClient.prefetchQuery(taskSpheresQuery),
    ]),
  component: SphereRoute,
});

function SphereRoute() {
  const { sphereId } = Route.useParams();
  return <SphereScreen sphereId={sphereId} />;
}
