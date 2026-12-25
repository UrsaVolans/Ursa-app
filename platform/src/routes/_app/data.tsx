// Data & backups route (#661): opened from Settings; Back returns to open Settings.
import { createFileRoute } from "@tanstack/react-router";
import { DataScreen } from "~/components/settings/data-screen";

export const Route = createFileRoute("/_app/data")({
  staticData: { view: "data" },
  component: DataScreen,
});
