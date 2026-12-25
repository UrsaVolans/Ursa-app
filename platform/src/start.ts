// Global rules for every server request: cross-site origins cannot mutate state (CSRF),
// and only the login screen is accessible while signed out.
import {
  type CustomFetch,
  createCsrfMiddleware,
  createMiddleware,
  createStart,
} from "@tanstack/react-start";
import { securityHeaders } from "~/server/security-headers";
import { requestToken, sessionIsValid } from "~/server/auth";
import { handleConsentRequest, handleOAuth, handleOAuthLogin } from "~/server/oauth";
import { loginLocation } from "~/lib/auth-redirect";

// Public routes when signed out: login, logout, health check, icons, and manifest —
// mobile OS fetches icons without cookies (matches prototype).
const PUBLIC = new Set([
  "/login",
  "/logout",
  "/healthz",
  "/manifest.webmanifest",
  "/icon-180.png",
  "/icon-192.png",
  "/icon-512.png",
  "/apple-touch-icon.png",
  "/favicon.png",
]);

function withSecurityHeaders(request: Request, response: Response): Response {
  // Redirect responses can have immutable headers — clone before mutating.
  const res = new Response(response.body, response);
  for (const [k, v] of Object.entries(securityHeaders(request))) res.headers.set(k, v);
  return res;
}

// Agent access endpoint (#177). Agent servers authenticate via bearer token rather than cookies,
// so session login and CSRF protection do not apply to these routes.
const AGENT_PATH = "/mcp";
const AGENT_POSTS = new Set([
  AGENT_PATH,
  "/auth/oauth2/token",
  "/auth/oauth2/revoke",
  "/auth/oauth2/register",
]);

// Server functions and state mutations (POST, etc.) are allowed only from same-origin pages.
const csrfMiddleware = createCsrfMiddleware({
  filter: ({ handlerType, request }) =>
    handlerType === "serverFn" ||
    (request.method !== "GET" &&
      request.method !== "HEAD" &&
      !AGENT_POSTS.has(new URL(request.url).pathname)),
});

const authMiddleware = createMiddleware().server(
  async ({ request, pathname, handlerType, next }) => {
    const isPage = handlerType === "router";
    const isRead = request.method === "GET" || request.method === "HEAD";

    if (isPage) {
      if (pathname === AGENT_PATH) return withSecurityHeaders(request, (await next()).response);
      // Agent OAuth flow: discovery, authorization, token issue and refresh.
      if (pathname.startsWith("/auth/") || pathname.startsWith("/.well-known/")) {
        return withSecurityHeaders(request, await handleOAuth(request));
      }
      if (pathname === "/oauth/login") {
        return withSecurityHeaders(request, await handleOAuthLogin(request));
      }
      if (pathname === "/oauth/consent-request") {
        return withSecurityHeaders(request, handleConsentRequest(request));
      }
    }

    const signedIn = await sessionIsValid(requestToken(request));

    // Already signed in — skip login screen.
    if (signedIn && isPage && isRead && pathname === "/login") return redirect(request, "/");

    if (signedIn || (isPage && PUBLIC.has(pathname))) {
      return withSecurityHeaders(request, (await next()).response);
    }

    if (!isPage) return Response.json({ code: "unauthenticated" }, { status: 401 });
    if (isRead)
      return redirect(request, loginLocation(`${pathname}${new URL(request.url).search}`));
    return new Response("Sign in required", { status: 401 });
  },
);

function redirect(request: Request, location: string): Response {
  return new Response(null, {
    status: 303,
    headers: {
      Location: location,
      "Cache-Control": "no-store",
      ...securityHeaders(request),
    },
  });
}

// Browser client: if server returns 401 (session expired or signed out elsewhere), redirect to login
// and return to the same screen after signing in.
const serverFnFetch: CustomFetch = async (input, init) => {
  const res = await fetch(input, init);
  if (res.status === 401 && typeof window !== "undefined") {
    window.location.assign(loginLocation(`${window.location.pathname}${window.location.search}`));
  }
  return res;
};

export const startInstance = createStart(() => ({
  requestMiddleware: [csrfMiddleware, authMiddleware],
  serverFns: { fetch: serverFnFetch },
}));
