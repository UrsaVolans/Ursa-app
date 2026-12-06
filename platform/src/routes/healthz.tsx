import { createFileRoute } from "@tanstack/react-router";

// «Жив ли сервер» — для Dokploy, без входа (как в прототипе).
export const Route = createFileRoute("/healthz")({
  server: {
    handlers: {
      GET: () => new Response("ok", { headers: { "Cache-Control": "no-store" } }),
    },
  },
});
