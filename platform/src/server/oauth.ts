// Вход для агентов по OAuth 2.1 (#177), как в Tonaris: Урса сама выдаёт доступ через библиотеку
// Better Auth. Агент знает только адрес /mcp. Он сам находит, куда идти, открывает в браузере
// страницу Урсы, владелец входит своим паролем и выбирает: только читать или читать и менять.
// Пароль агенту не достаётся — только токен на час, который он обновляет, пока доступ не отозван.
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

/** Настройки из окружения. Без секрета вход для агентов выключен, само приложение работает. */
export function oauthConfig() {
  const secret = process.env.URSA_AUTH_SECRET ?? "";
  if (secret.length < MIN_SECRET) return null;
  const fallback =
    process.env.NODE_ENV === "production" ? "https://ursa.sansart.me" : "http://localhost:3000";
  const url = new URL(process.env.URSA_URL || fallback).origin;
  return { url, secret, resource: `${url}/mcp` };
}

// Пользователь у Урсы один, и входит он паролем. Better Auth нужна своя сессия — открываем её
// из кода и только после проверки обычного входа. Снаружи по HTTP этого адреса нет.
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
    // Свои ограничения — ниже (регистрация) и в mcp.ts (запросы агента).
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
        // Токен всегда действует от имени человека, входа «машина с машиной» нет.
        grantTypes: ["authorization_code", "refresh_token"],
        accessTokenExpiresIn: HOUR,
        refreshTokenExpiresIn: 30 * DAY,
        allowDynamicClientRegistration: true,
        allowUnauthenticatedClientRegistration: true,
        clientRegistrationDefaultApplicationType: "infer",
      }),
      // Claude, ChatGPT и Codex представляются ссылкой на описание себя (CIMD).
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

// Из всего, что умеет библиотека, наружу открыто только нужное для подключения агента.
const ENDPOINTS = new Set([
  "GET /auth/oauth2/authorize",
  "POST /auth/oauth2/token",
  "POST /auth/oauth2/revoke",
  "POST /auth/oauth2/register",
  "GET /auth/jwks",
]);

// По этим адресам агент узнаёт, где тут вход (RFC 9728 и RFC 8414).
const DISCOVERY = new Map([
  ["/.well-known/oauth-protected-resource", "/.well-known/oauth-protected-resource"],
  ["/.well-known/oauth-protected-resource/mcp", "/.well-known/oauth-protected-resource/mcp"],
  ["/.well-known/oauth-authorization-server", "/.well-known/oauth-authorization-server/auth"],
  ["/.well-known/oauth-authorization-server/auth", "/.well-known/oauth-authorization-server/auth"],
]);

/** Регистрация открыта всем (так устроен MCP), поэтому не больше 20 в час с одного адреса. */
const registrations = new RateLimit(20, HOUR * 1000);

const notFound = () => new Response("Not found", { status: 404 });

function redirect(location: string): Response {
  return new Response(null, {
    status: 303,
    headers: { Location: location, "Cache-Control": "no-store" },
  });
}

/** Всё под /auth/ и /.well-known/. */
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
  // Вышла из Урсы — короткая сессия подключения тоже не считается.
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

/** Сюда библиотека отправляет человека «войти», когда агент просит доступ. */
export async function handleOAuthLogin(request: Request): Promise<Response> {
  const oauth = ursaOAuth();
  const { search } = new URL(request.url);
  if (!oauth || !new URLSearchParams(search).has("client_id")) return redirect("/");

  // Не вошла — сначала обычная страница с паролем, потом обратно сюда.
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
 * Библиотека присылает на согласие запрос с подписью, и его надо вернуть ей буква в букву.
 * Роутер страниц переписывает адреса по-своему, поэтому прячем весь запрос в один параметр.
 */
export function handleConsentRequest(request: Request): Response {
  const { search } = new URL(request.url);
  const packed = Buffer.from(search.slice(1)).toString("base64url");
  return redirect(`/oauth/consent?q=${packed}`);
}

/** Ответ со страницы согласия: «Подключить» с выбранным режимом или «Отмена». */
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
  // Запрос живёт 10 минут и годится один раз.
  if (!result.ok || !body?.url) return redirect("/oauth/consent");
  return redirect(body.url);
}

/** При выходе из Урсы закрываем и сессии подключения. Сами подключения агентов остаются. */
export async function endOwnerSessions() {
  await appDb().delete(schema.oauthSessions);
}
