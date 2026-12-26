// Idea catcher (#625), opened from Menu. The screen is components/ideas/ideas-screen.tsx.
import { createFileRoute } from "@tanstack/react-router";
import { IdeasScreen } from "~/components/ideas/ideas-screen";
import { collectionQuery, waitOnServer } from "~/data/use-data";

export const Route = createFileRoute("/_app/ideas")({
  staticData: { view: "ideas" },
  loader: ({ context }) =>
    waitOnServer(context.queryClient.prefetchQuery(collectionQuery("ideas"))),
  component: IdeasScreen,
});
