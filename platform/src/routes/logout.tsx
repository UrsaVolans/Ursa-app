import { createFileRoute } from "@tanstack/react-router";
import { clearedCookie, deleteSession, isHttps, requestToken } from "~/server/auth";
import { endOwnerSessions } from "~/server/oauth";

// Sign-out: deletes DB session and clears cookie, then redirects to login.
// POST-only matching prototype so regular link prefetches cannot sign out the user.
export const Route = createFileRoute("/logout")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        await deleteSession(requestToken(request));
        await endOwnerSessions();
        return new Response(null, {
          status: 303,
          headers: {
            Location: "/login",
            "Set-Cookie": clearedCookie(isHttps(request)),
            "Cache-Control": "no-store",
          },
        });
      },
      GET: () => new Response(null, { status: 303, headers: { Location: "/" } }),
    },
  },
});
