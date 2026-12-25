// Search over the whole application, opened from Menu. Look: styles/secondary.css.
import { createFileRoute } from "@tanstack/react-router";
import { SearchScreen } from "~/components/search/search-screen";

export const Route = createFileRoute("/_app/search")({
  staticData: { view: "search" },
  component: SearchScreen,
});
