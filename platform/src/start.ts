// Общие правила для каждого запроса к серверу: чужие сайты не могут ничего
// поменять (CSRF), и без входа открывается только страница входа.
import {
  type CustomFetch,
  createCsrfMiddleware,
  createMiddleware,
  createStart,
} from "@tanstack/react-start";
import { securityHeaders } from "~/server/security-headers";
import { requestToken, sessionIsValid } from "~/server/auth";
import { handleConsentRequest, handleOAuth, handleOAuthLogin } from "~/server/oauth";

// Без входа доступны только вход, выход, проверка «жив ли сервер», иконки и манифест —
// телефон берёт иконки сам, без cookie (как в прототипе).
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
  // У ответов-перенаправлений заголовки бывают неизменяемыми — тогда делаем копию.
  const res = new Response(response.body, response);
  for (const [k, v] of Object.entries(securityHeaders(request))) res.headers.set(k, v);
  return res;
}

// Вход для агентов (#177). Сюда обращаются серверы агентов: свой пропуск — токен, cookie
// там не действуют, поэтому ни вход по паролю, ни защита от чужих сайтов к ним не относятся.
const AGENT_PATH = "/mcp";
const AGENT_POSTS = new Set([
  AGENT_PATH,
  "/auth/oauth2/token",
  "/auth/oauth2/revoke",
  "/auth/oauth2/register",
]);

// Серверные функции и любые изменения (POST и т. п.) — только со своей страницы.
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
      // Подключение агента по OAuth: где вход, выдача и обновление токенов.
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

    // Уже вошли — страница входа не нужна.
    if (signedIn && isPage && isRead && pathname === "/login") return redirect(request, "/");

    if (signedIn || (isPage && PUBLIC.has(pathname))) {
      return withSecurityHeaders(request, (await next()).response);
    }

    if (!isPage) return Response.json({ code: "unauthenticated" }, { status: 401 });
    if (isRead) return redirect(request, "/login");
    return new Response("Нужно войти", { status: 401 });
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

// В браузере: сервер ответил «нужно войти» (сессия истекла или был выход
// на другом устройстве) — уходим на страницу входа.
const serverFnFetch: CustomFetch = async (input, init) => {
  const res = await fetch(input, init);
  if (res.status === 401 && typeof window !== "undefined") window.location.assign("/login");
  return res;
};

export const startInstance = createStart(() => ({
  requestMiddleware: [csrfMiddleware, authMiddleware],
  serverFns: { fetch: serverFnFetch },
}));
