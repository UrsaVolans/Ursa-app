// Agents route (#661): opened from Settings; Back returns to open Settings.
import { createFileRoute } from "@tanstack/react-router";
import { AgentsScreen } from "~/components/settings/agents-screen";

export const Route = createFileRoute("/_app/agents")({
  staticData: { view: "agents" },
  component: AgentsScreen,
});
