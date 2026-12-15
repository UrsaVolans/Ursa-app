import { QueryClient } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
import { setupRouterSsrQueryIntegration } from "@tanstack/react-router-ssr-query";
import { routeTree } from "./routeTree.gen";

export function getRouter() {
  // Isolated cache per server request and one shared instance per browser tab.
  const queryClient = new QueryClient();
  // Disable scrollRestoration so returning to a section via the bottom bar opens it at top,
  // matching prototype behavior (#253).
  const router = createRouter({ routeTree, context: { queryClient }, scrollRestoration: false });
  // SSR-fetched query data hydrates the browser cache immediately without refetching.
  setupRouterSsrQueryIntegration({ router, queryClient });
  return router;
}
