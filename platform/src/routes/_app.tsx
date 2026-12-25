// App shell (P5.1, #189): phone-width column, sections, bottom bar, pull-to-refresh.
// Reference: the prototype shell.
// Active screen lives in the URL, so reloads stay on the same screen (#55),
// while launching from Home Screen opens "Сегодня" (Today, start_url = "/").
import { Outlet, createFileRoute, useMatches } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { NavDock } from "~/components/shell/nav";
import { PullRefresh } from "~/components/shell/pull-refresh";
import { TimerPill } from "~/components/shell/timer";
import { collectionQuery, useOffline, waitOnServer } from "~/data/use-data";
import { applyCloudShadow, readCloudShadow } from "~/lib/skin";

export const Route = createFileRoute("/_app")({
  loader: ({ context }) =>
    waitOnServer(
      Promise.all([
        context.queryClient.prefetchQuery(collectionQuery("spheres")),
        context.queryClient.prefetchQuery(collectionQuery("settings")),
      ]),
    ),
  component: Shell,
});

/** Active section from route: project screen has its own route, while bottom bar highlights Projects. */
function useView(): string {
  const matches = useMatches();
  return matches.at(-1)?.staticData?.view ?? "today";
}

// Pull-to-refresh, except on Diary and on the three main screens: there a pull opens the summary
// (components/shell/pulldown.tsx) and data refreshes by itself.
const PULL_VIEWS = new Set(["notes", "habits", "habit", "project", "sphere", "agents", "data"]);

function Shell() {
  const view = useView();
  // Skip section entrance animation on initial load after SSR (#86):
  // enables after the first navigation to another section and stays enabled afterward.
  const [prev, setPrev] = useState(view);
  const [moved, setMoved] = useState(false);
  if (prev !== view) {
    setPrev(view);
    setMoved(true);
  }

  useEffect(() => {
    applyCloudShadow(readCloudShadow());
  }, []);

  // Without a connection "+", checkboxes and Save are dimmed (styles in settings-pages.css)
  const offline = useOffline();
  useEffect(() => {
    document.documentElement.toggleAttribute("data-offline", offline);
    return () => document.documentElement.removeAttribute("data-offline");
  }, [offline]);

  return (
    <>
      <PullRefresh enabled={PULL_VIEWS.has(view)} />
      <main data-slot="app">
        <div data-slot="window-light" aria-hidden="true">
          <i data-slot="wl-pool" />
          <i data-slot="wl-beam" />
          <i data-slot="wl-shade" />
        </div>
        <div data-slot="cloud-shadow" aria-hidden="true">
          <i data-slot="cloud-lobe" />
        </div>
        <div key={view} data-slot="view" {...(moved ? { "data-enter": "" } : {})}>
          <Outlet />
        </div>
      </main>
      <TimerPill />
      <NavDock />
    </>
  );
}

declare module "@tanstack/react-router" {
  interface StaticDataRouteOption {
    /** App section key used for entrance animation and pull-to-refresh */
    view?:
      | "today"
      | "menu"
      | "notes"
      | "habits"
      | "habit"
      | "projects"
      | "project"
      | "spheres"
      | "sphere"
      | "agents"
      | "data"
      | "diary";
  }
}
