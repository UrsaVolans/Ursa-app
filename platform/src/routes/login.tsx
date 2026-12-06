import { createFileRoute } from "@tanstack/react-router";
import {
  configuredPassword,
  createSession,
  isHttps,
  passwordMatches,
  sessionCookie,
} from "~/server/auth";
import { clientIp, loginGuard } from "~/server/login-guard";
import loginCss from "~/styles/login.css?url";

// Страница входа — один в один с прототипом (server/login.html).
// Форма обычная, без JavaScript: браузер сам отправляет пароль POST-запросом.

const MESSAGES = {
  wrong: "Пароль не подошёл.",
  many: "Слишком много попыток. Подожди 15 минут.",
  fail: "Не получилось.",
  off: "Вход не настроен: на сервере нет пароля.",
} as const;
type MessageCode = keyof typeof MESSAGES;

const MAX_BODY = 10_000;
const FAIL_PAUSE_MS = 800;

function back(code: MessageCode): Response {
  return new Response(null, {
    status: 303,
    headers: { Location: `/login?e=${code}`, "Cache-Control": "no-store" },
  });
}

async function readPassword(request: Request): Promise<string | null> {
  if (Number(request.headers.get("content-length") ?? 0) > MAX_BODY) return null;
  try {
    const value = (await request.formData()).get("password");
    return typeof value === "string" ? value : "";
  } catch {
    return null;
  }
}

export const Route = createFileRoute("/login")({
  validateSearch: (search: Record<string, unknown>): { e?: MessageCode } => ({
    e: typeof search.e === "string" && search.e in MESSAGES ? (search.e as MessageCode) : undefined,
  }),
  head: () => ({
    meta: [{ title: "Ursa App" }],
    links: [{ rel: "stylesheet", href: loginCss }],
  }),
  server: {
    handlers: {
      POST: async ({ request }) => {
        const ip = clientIp(request);
        if (loginGuard().blocked(ip)) return back("many");

        const expected = configuredPassword();
        if (!expected) {
          console.error("URSA_PASSWORD не задан или короче 10 символов — вход закрыт.");
          return back("off");
        }

        const password = await readPassword(request);
        if (password === null) return back("fail");

        if (!passwordMatches(password, expected)) {
          loginGuard().fail(ip);
          await new Promise((r) => setTimeout(r, FAIL_PAUSE_MS));
          return back("wrong");
        }

        loginGuard().success(ip);
        const token = await createSession(request.headers.get("user-agent"));
        return new Response(null, {
          status: 303,
          headers: {
            Location: "/",
            "Set-Cookie": sessionCookie(token, isHttps(request)),
            "Cache-Control": "no-store",
          },
        });
      },
    },
  },
  component: LoginPage,
});

function LoginPage() {
  const { e } = Route.useSearch();
  return (
    <main className="login">
      <form method="post" action="/login">
        <img src="/icon-192.png?v=4" alt="" />
        <h1>Ursa App</h1>
        {e ? <p className="msg">{MESSAGES[e]}</p> : null}
        <input
          type="password"
          name="password"
          placeholder="Пароль"
          autoComplete="current-password"
          autoFocus
          required
        />
        <button type="submit">Войти</button>
      </form>
    </main>
  );
}
