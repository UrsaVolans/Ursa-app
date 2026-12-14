/// <reference types="vite/client" />
import type { QueryClient } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { HeadContent, Outlet, Scripts, createRootRouteWithContext } from "@tanstack/react-router";
import { currentSkin, themeColorOf } from "~/lib/skin";
import { ConfirmHost } from "~/components/ui/confirm";
import { Toaster } from "~/components/ui/toast";
import appCss from "~/styles/app.css?url";

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  // Read theme from settings before rendering so the page arrives in its skin immediately.
  beforeLoad: async () => ({ skin: await currentSkin() }),
  head: ({ match }) => ({
    // Matches prototype <head> (app/index.html): icons, manifest, Home Screen appearance.
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1, viewport-fit=cover" },
      { title: "Ursa App" },
      { name: "apple-mobile-web-app-capable", content: "yes" },
      { name: "mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-title", content: "Ursa" },
      // Theme D: the sky extends under the status bar, as the owner wants (2026-12-14); do not change to default.
      // Note: alone this neither fixes nor explains the white bottom bar — see #387.
      {
        name: "apple-mobile-web-app-status-bar-style",
        content: match.context.skin === "D" ? "black-translucent" : "default",
      },
      { name: "theme-color", content: themeColorOf(match.context.skin) },
    ],
    links: [
      { rel: "manifest", href: "/manifest.webmanifest" },
      { rel: "apple-touch-icon", href: "/apple-touch-icon.png?v=5" },
      { rel: "icon", href: "/favicon.png?v=5" },
      { rel: "stylesheet", href: appCss },
    ],
  }),
  component: RootComponent,
});

function RootComponent() {
  return (
    <RootDocument>
      <Outlet />
    </RootDocument>
  );
}

function RootDocument({ children }: { children: ReactNode }) {
  const { skin } = Route.useRouteContext();
  return (
    <html lang="ru" data-skin={skin}>
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Toaster />
        <ConfirmHost />
        <Scripts />
      </body>
    </html>
  );
}
