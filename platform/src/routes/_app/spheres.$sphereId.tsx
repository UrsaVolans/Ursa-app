import { createFileRoute } from "@tanstack/react-router";
import { SphereScreen } from "~/components/spheres/sphere-screen";
import { collectionQuery } from "~/data/use-data";
import { taskSpheresQuery } from "~/data/use-today-board";

// Экран сферы (#5): шапка, видение, активность, проекты по годам; правка — в «…». Открывается тапом по сфере в «Сферах».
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
