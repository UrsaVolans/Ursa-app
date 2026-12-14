// Habit detail page /habits/<id> (11.4, #6): streak, "N of M days", heat map; modeled after the project screen.
import { createFileRoute } from "@tanstack/react-router";
import { HabitPage } from "~/components/habits/habit-page";
import { collectionQuery } from "~/data/use-data";

export const Route = createFileRoute("/_app/habits/$habitId")({
  staticData: { view: "habit" },
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.prefetchQuery(collectionQuery("habits")),
      context.queryClient.prefetchQuery(collectionQuery("habitMarks")),
      context.queryClient.prefetchQuery(collectionQuery("projects")),
      context.queryClient.prefetchQuery(collectionQuery("spheres")),
    ]),
  component: HabitRoute,
});

function HabitRoute() {
  const { habitId } = Route.useParams();
  return <HabitPage habitId={habitId} />;
}
