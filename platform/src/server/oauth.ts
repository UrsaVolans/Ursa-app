// Agent login via OAuth 2.1 (#177): Ursa issues access directly through Better Auth.
// The agent only knows /mcp; it discovers endpoints, opens Ursa in a browser, the owner signs in
// with their password and picks read-only or read-and-write. The password never reaches the agent —
// only a 1-hour access token refreshed until access is revoked.
import { cimd } from "@better-auth/cimd";
import { fetchClientMetadataResource } from "@better-auth/cimd/node";
import { mcp } from "@better-auth/mcp";
import { type BetterAuthPlugin, betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { createAuthEndpoint } from "better-auth/api";
import { setSessionCookie } from "better-auth/cookies";
import { jwt } from "better-auth/plugins";
import { appDb } from "~/db/client";
import * as schema from "~/db/schema";
import { REQUESTED_SCOPES, scopesFor, unsignedAuthorizeQuery } from "~/lib/agent-access";
import { requestToken, sessionIsValid } from "~/server/auth";
import { clientIp } from "~/server/login-guard";
import { RateLimit } from "~/server/rate-limit";

const OWNER_EMAIL = "owner@ursa.invalid";
const MIN_SECRET = 32;
const HOUR = 60 * 60;
const DAY = 24 * HOUR;

let warnedMissingUrl = false;

/**
 * Env settings. Without URSA_AUTH_SECRET (or URSA_URL in production),
 * agent OAuth is disabled while the app keeps working.
 */
export function oauthConfig() {
  const secret = process.env.URSA_AUTH_SECRET ?? "";
  if (secret.length < MIN_SECRET) return null;
  const rawUrl = process.env.URSA_URL?.trim();
  if (!rawUrl && process.env.NODE_ENV === "production") {
    if (!warnedMissingUrl) {
      warnedMissingUrl = true;
      console.warn("Agent OAuth is disabled: URSA_URL must be set in production.");
    }
    return null;
  }
  const url = new URL(rawUrl || "http://localhost:3000").origin;
  return { url, secret, resource: `${url}/mcp` };
}

// Ursa has a single owner who signs in by password. Better Auth needs its own session — created
// programmatically here only after verifying app login. Not exposed over HTTP.
const ownerSession = {
  id: "ursa-owner",
  endpoints: {
    openOwnerSession: createAuthEndpoint.serverOnly({ method: "POST" }, async (ctx) => {
      const users = ctx.context.internalAdapter;
      const user =
        (await users.findUserByEmail(OWNER_EMAIL))?.user ??
        (await users.createUser(
          { email: OWNER_EMAIL, name: "Владелец", emailVerified: true },
          { method: "ursa-owner" },
        ));
      const session = await users.createSession(user.id);
      await setSessionCookie(ctx, { session, user });
      return ctx.json({ ok: true });
    }),
  },
} satisfies BetterAuthPlugin;

function createOAuth({ url, secret, resource }: NonNullable<ReturnType<typeof oauthConfig>>) {
  return betterAuth({
    appName: "Ursa App",
    baseURL: url,
    basePath: "/auth",
    secret,
    trustedOrigins: [url],
    database: drizzleAdapter(appDb(), {
      provider: "pg",
      transaction: true,
      schema: {
        user: schema.oauthUsers,
        session: schema.oauthSessions,
        account: schema.oauthAccounts,
        verification: schema.oauthVerifications,
        jwks: schema.oauthJwks,
        oauthClient: schema.oauthClients,
        oauthResource: schema.oauthResources,
        oauthClientResource: schema.oauthClientResources,
        oauthConsent: schema.oauthConsents,
        oauthRefreshToken: schema.oauthRefreshTokens,
        oauthAccessToken: schema.oauthAccessTokens,
        oauthClientAssertion: schema.oauthClientAssertions,
      },
    }),
    session: { expiresIn: HOUR },
    emailAndPassword: { enabled: false },
    // Custom rate limits live below (registration) and in mcp.ts (agent requests).
    rateLimit: { enabled: false },
    telemetry: { enabled: false },
    advanced: {
      cookiePrefix: "ursa_oauth",
      ipAddress: { disableIpTracking: true },
      disableOriginCheck: false,
      disableCSRFCheck: false,
    },
    plugins: [
      ownerSession,
      jwt({ disableSettingJwtHeader: true }),
      mcp({
        resource,
        loginPage: `${url}/oauth/login`,
        consentPage: `${url}/oauth/consent-request`,
        scopes: [...REQUESTED_SCOPES],
        clientRegistrationDefaultScopes: [...REQUESTED_SCOPES],
        advertisedMetadata: { scopes_supported: [...REQUESTED_SCOPES] },
        // Tokens always act on behalf of the owner; machine-to-machine client_credentials are disabled.
        grantTypes: ["authorization_code", "refresh_token"],
        accessTokenExpiresIn: HOUR,
        refreshTokenExpiresIn: 30 * DAY,
        allowDynamicClientRegistration: true,
        allowUnauthenticatedClientRegistration: true,
        clientRegistrationDefaultApplicationType: "infer",
      }),
      // Claude, ChatGPT, and Codex identify via Client ID Metadata Documents (CIMD).
      cimd({ fetchClientMetadataResource, metadataProfile: "mcp-2026-07-28" }),
    ],
  });
}

type OAuth = NonNullable<ReturnType<typeof oauthConfig>> & {
  auth: ReturnType<typeof createOAuth>;
};
let cached: OAuth | undefined;

export function ursaOAuth(): OAuth | null {
  const config = oauthConfig();
  if (!config) return null;
  cached ??= { ...config, auth: createOAuth(config) };
  return cached;
}

// Out of everything Better Auth exposes, only endpoints required for agent OAuth are public.
const ENDPOINTS = new Set([
  "GET /auth/oauth2/authorize",
  "POST /auth/oauth2/token",
  "POST /auth/oauth2/revoke",
  "POST /auth/oauth2/register",
  "GET /auth/jwks",
]);

// Discovery endpoints where agents find authorization metadata (RFC 9728 and RFC 8414).
const DISCOVERY = new Map([
  ["/.well-known/oauth-protected-resource", "/.well-known/oauth-protected-resource"],
  ["/.well-known/oauth-protected-resource/mcp", "/.well-known/oauth-protected-resource/mcp"],
  ["/.well-known/oauth-authorization-server", "/.well-known/oauth-authorization-server/auth"],
  ["/.well-known/oauth-authorization-server/auth", "/.well-known/oauth-authorization-server/auth"],
]);

/** Dynamic registration is open per MCP spec, capped at 20 requests/hour per IP. */
const registrations = new RateLimit(20, HOUR * 1000);

const notFound = () => new Response("Not found", { status: 404 });

function redirect(location: string): Response {
  return new Response(null, {
    status: 303,
    headers: { Location: location, "Cache-Control": "no-store" },
  });
}

/** All routes under /auth/ and /.well-known/. */
export async function handleOAuth(request: Request): Promise<Response> {
  const oauth = ursaOAuth();
  if (!oauth) return notFound();
  const { pathname, search } = new URL(request.url);

  const discovery = DISCOVERY.get(pathname);
  if (discovery && request.method === "GET") {
    return oauth.auth.handler(new Request(`${oauth.url}${discovery}`));
  }
  if (!ENDPOINTS.has(`${request.method} ${pathname}`)) return notFound();
  if (pathname === "/auth/oauth2/register" && !registrations.allow(clientIp(request))) {
    return Response.json({ error: "too_many_requests" }, { status: 429 });
  }

  const headers = new Headers(request.headers);
  // Signed out of Ursa — short-lived OAuth consent sessions are invalidated too.
  if (pathname === "/auth/oauth2/authorize" && !(await sessionIsValid(requestToken(request)))) {
    headers.delete("cookie");
  }
  return oauth.auth.handler(
    new Request(`${oauth.url}${pathname}${search}`, {
      method: request.method,
      headers,
      body: request.body,
    }),
  );
}

/** Redirect target where Better Auth sends the owner to sign in when an agent requests access. */
export async function handleOAuthLogin(request: Request): Promise<Response> {
  const oauth = ursaOAuth();
  const { search } = new URL(request.url);
  if (!oauth || !new URLSearchParams(search).has("client_id")) return redirect("/");

  // Not signed in yet — redirect through regular password login first, then return here.
  if (!(await sessionIsValid(requestToken(request)))) {
    return redirect(`/login?next=${encodeURIComponent(`/oauth/login${search}`)}`);
  }
  const { headers } = await oauth.auth.api.openOwnerSession({
    headers: request.headers,
    returnHeaders: true,
  });
  const response = redirect(`/auth/oauth2/authorize?${unsignedAuthorizeQuery(search)}`);
  for (const cookie of headers.getSetCookie()) response.headers.append("Set-Cookie", cookie);
  return response;
}

/**
 * Better Auth sends a signed query to consent and expects it returned verbatim.
 * Page routing rewrites query params on its own, so stash the full query in one parameter.
 */
export function handleConsentRequest(request: Request): Response {
  const { search } = new URL(request.url);
  const packed = Buffer.from(search.slice(1)).toString("base64url");
  return redirect(`/oauth/consent?q=${packed}`);
}

/** Response from the consent page: "Подключить" (Connect) with chosen mode, or "Отмена" (Cancel). */
export async function answerConsent(request: Request): Promise<Response> {
  const oauth = ursaOAuth();
  if (!oauth) return redirect("/");
  const form = await request.formData();
  const query = String(form.get("oauth_query") ?? "");
  const mode = form.get("mode") === "write" ? "write" : "read";
  const accept = form.get("decision") === "allow";
  const requested = (new URLSearchParams(query).get("scope") ?? "").split(" ").filter(Boolean);

  const result = await oauth.auth.handler(
    new Request(`${oauth.url}/auth/oauth2/consent`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        Origin: oauth.url,
        Cookie: request.headers.get("cookie") ?? "",
      },
      body: JSON.stringify({
        accept,
        oauth_query: query,
        ...(accept ? { scope: scopesFor(mode, requested).join(" ") } : {}),
      }),
    }),
  );
  const body = (await result.json().catch(() => null)) as { url?: string } | null;
  // Request expires after 10 minutes and is single-use.
  if (!result.ok || !body?.url) return redirect("/oauth/consent");
  return redirect(body.url);
}

/** Close short-lived OAuth sessions on Ursa logout; existing agent connections stay intact. */
export async function endOwnerSessions() {
  await appDb().delete(schema.oauthSessions);
}
