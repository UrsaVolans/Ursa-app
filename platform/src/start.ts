// Общие правила для каждого запроса к серверу: чужие сайты не могут ничего
// поменять (CSRF), и без входа открывается только страница входа.
import {
  type CustomFetch,
  createCsrfMiddleware,
  createMiddleware,
  createStart,
} from "@tanstack/react-start";
import { requestToken, sessionIsValid } from "~/server/auth";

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

const SECURITY_HEADERS: Record<string, string> = {
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "same-origin",
  "X-Frame-Options": "DENY",
};

function withSecurityHeaders(response: Response): Response {
  // У ответов-перенаправлений заголовки бывают неизменяемыми — тогда делаем копию.
  const res = new Response(response.body, response);
  for (const [k, v] of Object.entries(SECURITY_HEADERS)) res.headers.set(k, v);
  return res;
}

// Вход для агентов (#177): свой пропуск — ключ в заголовке, cookie там не действуют,
// поэтому ни вход по паролю, ни защита от чужих сайтов к нему не относятся.
const AGENT_PATH = "/mcp";

// Серверные функции и любые изменения (POST и т. п.) — только со своей страницы.
const csrfMiddleware = createCsrfMiddleware({
  filter: ({ handlerType, request }) =>
    handlerType === "serverFn" ||
    (request.method !== "GET" &&
      request.method !== "HEAD" &&
      new URL(request.url).pathname !== AGENT_PATH),
});

const authMiddleware = createMiddleware().server(
  async ({ request, pathname, handlerType, next }) => {
    const isPage = handlerType === "router";
    const isRead = request.method === "GET" || request.method === "HEAD";

    if (isPage && pathname === AGENT_PATH) return withSecurityHeaders((await next()).response);
    // Агенты ищут здесь вход через OAuth. Его нет — честное «не найдено», а не страница входа.
    if (isPage && pathname.startsWith("/.well-known/")) {
      return new Response("Not found", { status: 404, headers: SECURITY_HEADERS });
    }

    const signedIn = await sessionIsValid(requestToken(request));

    // Уже вошли — страница входа не нужна.
    if (signedIn && isPage && isRead && pathname === "/login") return redirect("/");

    if (signedIn || (isPage && PUBLIC.has(pathname))) {
      return withSecurityHeaders((await next()).response);
    }

    if (!isPage) return Response.json({ code: "unauthenticated" }, { status: 401 });
    if (isRead) return redirect("/login");
    return new Response("Нужно войти", { status: 401 });
  },
);

function redirect(location: string): Response {
  return new Response(null, {
    status: 303,
    headers: { Location: location, "Cache-Control": "no-store", ...SECURITY_HEADERS },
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
