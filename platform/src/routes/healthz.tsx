import { createFileRoute } from "@tanstack/react-router";

// Healthcheck endpoint for the deployment platform, unauthenticated (matching prototype).
export const Route = createFileRoute("/healthz")({
  server: {
    handlers: {
      GET: () => new Response("ok", { headers: { "Cache-Control": "no-store" } }),
    },
  },
});
