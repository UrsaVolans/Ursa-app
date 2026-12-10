import { createFileRoute } from "@tanstack/react-router";
import { clearedCookie, deleteSession, isHttps, requestToken } from "~/server/auth";
import { endOwnerSessions } from "~/server/oauth";

// Выход: стираем сессию в базе и cookie в браузере, дальше — снова вход.
// Только POST, как в прототипе: обычная ссылка не должна выкидывать из приложения.
export const Route = createFileRoute("/logout")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        await deleteSession(requestToken(request));
        await endOwnerSessions();
        return new Response(null, {
          status: 303,
          headers: {
            Location: "/",
            "Set-Cookie": clearedCookie(isHttps(request)),
            "Cache-Control": "no-store",
          },
        });
      },
      GET: () => new Response(null, { status: 303, headers: { Location: "/" } }),
    },
  },
});
