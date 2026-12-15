// Menu (#332): bottom-bar tab replacing Diary — section tiles and settings.
import { createFileRoute } from "@tanstack/react-router";
import { MenuScreen } from "~/components/menu/menu-screen";

export const Route = createFileRoute("/_app/menu")({
  staticData: { view: "menu" },
  component: Menu,
});

function Menu() {
  return <MenuScreen />;
}
