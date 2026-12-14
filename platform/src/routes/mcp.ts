import { createFileRoute } from "@tanstack/react-router";
import { handleMcp } from "~/server/mcp";

// MCP entrypoint for agents (#177). Authentication checked in handleMcp via Bearer token rather than cookie.
export const Route = createFileRoute("/mcp")({
  server: {
    handlers: {
      GET: ({ request }) => handleMcp(request),
      POST: ({ request }) => handleMcp(request),
      DELETE: ({ request }) => handleMcp(request),
    },
  },
});
