// Menu (#332, #661): bottom-bar tab — tiles over the sky and settings.
// Returning from /data or /agents with ?settings=1 reopens Settings.
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { MenuScreen } from "~/components/menu/menu-screen";
import { SkyArt } from "~/components/shell/sky-art";

export const Route = createFileRoute("/_app/menu")({
  staticData: { view: "menu" },
  validateSearch: (search: Record<string, unknown>): { settings?: "1" } => ({
    // TanStack Router parses `?settings=1` as the number 1 when reading URL search params.
    settings: search.settings === "1" || search.settings === 1 ? "1" : undefined,
  }),
  component: Menu,
});

function Menu() {
  const { settings } = Route.useSearch();
  const navigate = useNavigate();
  return (
    <>
      <SkyArt screen="menu" />
      <MenuScreen
        initialSettingsOpen={settings === "1"}
        onSettingsClosed={() => {
          if (settings === "1") void navigate({ to: "/menu", search: {}, replace: true });
        }}
      />
    </>
  );
}
