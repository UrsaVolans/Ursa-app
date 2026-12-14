import { createFileRoute } from "@tanstack/react-router";

// Healthcheck endpoint for Dokploy, unauthenticated (matching prototype).
export const Route = createFileRoute("/healthz")({
  server: {
    handlers: {
      GET: () => new Response("ok", { headers: { "Cache-Control": "no-store" } }),
    },
  },
});
