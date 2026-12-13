// «Меню» (#332): вкладка вместо «Дневника» — плитки разделов и настройки.
import { createFileRoute } from "@tanstack/react-router";
import { MenuScreen } from "~/components/menu/menu-screen";

export const Route = createFileRoute("/_app/menu")({
  staticData: { view: "menu" },
  component: Menu,
});

function Menu() {
  return <MenuScreen />;
}
