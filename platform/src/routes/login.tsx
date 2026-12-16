import { createFileRoute } from "@tanstack/react-router";
import {
  configuredPassword,
  createSession,
  isHttps,
  passwordMatches,
  sessionCookie,
} from "~/server/auth";
import { clientIp, loginGuard } from "~/server/login-guard";

// Sign-in page matching prototype 1:1.
// Plain HTML form without JavaScript: browser submits password directly via POST.

const MESSAGES = {
  wrong: "Incorrect password.",
  many: "Too many attempts. Wait 15 minutes.",
  fail: "Something went wrong.",
  off: "Sign-in is not configured: no password on the server.",
} as const;
type MessageCode = keyof typeof MESSAGES;

const MAX_BODY = 10_000;
const FAIL_PAUSE_MS = 800;

// Post-login redirect target: allowed only for agent OAuth flow (#177), never arbitrary URLs.
const NEXT = /^\/oauth\/login\?[\x21-\x7e]*$/;
const safeNext = (value: unknown): string | undefined =>
  typeof value === "string" && NEXT.test(value) ? value : undefined;
const nextParam = (next: string | undefined) => (next ? `next=${encodeURIComponent(next)}` : "");

function back(code: MessageCode, next: string | undefined): Response {
  const location = ["/login?e=" + code, nextParam(next)].filter(Boolean).join("&");
  return new Response(null, {
    status: 303,
    headers: { Location: location, "Cache-Control": "no-store" },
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
  validateSearch: (search: Record<string, unknown>): { e?: MessageCode; next?: string } => ({
    e: typeof search.e === "string" && search.e in MESSAGES ? (search.e as MessageCode) : undefined,
    next: safeNext(search.next),
  }),
  head: () => ({
    meta: [{ title: "Ursa App" }],
  }),
  server: {
    handlers: {
      POST: async ({ request }) => {
        const ip = clientIp(request);
        const next = safeNext(new URL(request.url).searchParams.get("next"));
        if (loginGuard().blocked(ip)) return back("many", next);

        const expected = configuredPassword();
        if (!expected) {
          console.error(
            "URSA_PASSWORD is not set or shorter than 10 characters — sign-in is disabled.",
          );
          return back("off", next);
        }

        const password = await readPassword(request);
        if (password === null) return back("fail", next);

        if (!passwordMatches(password, expected)) {
          loginGuard().fail(ip);
          await new Promise((r) => setTimeout(r, FAIL_PAUSE_MS));
          return back("wrong", next);
        }

        loginGuard().success(ip);
        const token = await createSession(request.headers.get("user-agent"));
        return new Response(null, {
          status: 303,
          headers: {
            Location: next ?? "/",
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
  const { e, next } = Route.useSearch();
  return (
    <main
      data-slot="auth-screen"
      className="grid min-h-screen place-items-center p-sp-9 font-login text-input text-ink"
    >
      <form
        method="post"
        action={next ? `/login?${nextParam(next)}` : "/login"}
        data-slot="auth-card"
        className="w-full max-w-login-width rounded-card px-sp-9 py-login-pad text-center"
      >
        <img src="/icon-192.png?v=5" alt="" className="size-login-icon rounded-md" />
        <h1 className="mt-sp-6 mb-sp-8 text-login-title font-bold tracking-[-0.015em]">Ursa App</h1>
        {e ? <p className="mt-0 mb-sp-6 text-body text-login-error">{MESSAGES[e]}</p> : null}
        <input
          type="password"
          name="password"
          placeholder="Password"
          autoComplete="current-password"
          autoFocus
          required
          className="w-full rounded-sm border border-login-line bg-login-field px-sp-7 py-login-field-pad text-ink outline-none [font:inherit] placeholder:text-ink3 focus:border-accent focus:bg-field-focus"
        />
        <button
          type="submit"
          className="mt-sp-6 w-full rounded-sm bg-sel-strong p-login-field-pad font-semibold text-sel-ink"
        >
          Sign in
        </button>
      </form>
    </main>
  );
}
