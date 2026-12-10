import { createFileRoute } from "@tanstack/react-router";
import { handleMcp } from "~/server/mcp";

// Вход для агентов (#177). Пропуск проверяет handleMcp: ключ в заголовке, не cookie.
export const Route = createFileRoute("/mcp")({
  server: {
    handlers: {
      GET: ({ request }) => handleMcp(request),
      POST: ({ request }) => handleMcp(request),
      DELETE: ({ request }) => handleMcp(request),
    },
  },
});
