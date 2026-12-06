/// <reference types="vite/client" />
import type { QueryClient } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { HeadContent, Outlet, Scripts, createRootRouteWithContext } from "@tanstack/react-router";
import { THEME_COLOR, currentSkin } from "~/lib/skin";
import appCss from "~/styles/app.css?url";
import messagesCss from "~/styles/messages.css?url";
import { Toaster } from "~/ui/toast";

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  // Тема из настроек — до отрисовки, чтобы страница сразу пришла в своей теме.
  beforeLoad: async () => ({ skin: await currentSkin() }),
  head: () => ({
    // Как в <head> прототипа (app/index.html): иконки, манифест, вид на экране «Домой».
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1, viewport-fit=cover" },
      { title: "Ursa App" },
      { name: "apple-mobile-web-app-capable", content: "yes" },
      { name: "mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-title", content: "Ursa" },
      { name: "apple-mobile-web-app-status-bar-style", content: "default" },
      { name: "theme-color", content: THEME_COLOR },
    ],
    links: [
      { rel: "manifest", href: "/manifest.webmanifest" },
      { rel: "apple-touch-icon", href: "/apple-touch-icon.png?v=4" },
      { rel: "icon", href: "/favicon.png?v=4" },
      { rel: "stylesheet", href: appCss },
      { rel: "stylesheet", href: messagesCss },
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
        <Scripts />
      </body>
    </html>
  );
}
