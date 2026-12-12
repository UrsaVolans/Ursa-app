import { createFileRoute } from "@tanstack/react-router";
import { SphereScreen } from "~/components/spheres/sphere-screen";
import { collectionQuery } from "~/data/use-data";

// Экран сферы (#5): шапка, видение; правка — в «…». Открывается тапом по сфере в «Сферах».
export const Route = createFileRoute("/_app/spheres/$sphereId")({
  staticData: { view: "sphere" },
  loader: ({ context }) => context.queryClient.prefetchQuery(collectionQuery("spheres")),
  component: SphereRoute,
});

function SphereRoute() {
  const { sphereId } = Route.useParams();
  return <SphereScreen sphereId={sphereId} />;
}
