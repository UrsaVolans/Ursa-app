// Sign-in screen (#661): Bear constellation over the lake (Frosted) or engraved Bear (Atlas),
// one password field, plain HTML POST so password managers and non-JS clients work cleanly.
import { createFileRoute } from "@tanstack/react-router";
import { createIsomorphicFn } from "@tanstack/react-start";
import { useEffect, useRef } from "react";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/field";
import { useKeyboard } from "~/components/ui/use-keyboard";
import { safeNext } from "~/lib/auth-redirect";
import {
  configuredPassword,
  createSession,
  isHttps,
  passwordMatches,
  sessionCookie,
} from "~/server/auth";
import { clientIp, loginGuard } from "~/server/login-guard";

const MESSAGES = {
  wrong: "Incorrect password.",
  many: "Too many attempts. Wait 15 minutes.",
  fail: "Something went wrong. Try again.",
  off: "Sign-in is not configured: no password on the server.",
} as const;
type MessageCode = keyof typeof MESSAGES;

const MAX_BODY = 10_000;
const FAIL_PAUSE_MS = 800;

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

// Runs directly during SSR without calling a protected serverFn endpoint.
const isSignInConfigured = createIsomorphicFn()
  .server(async () => Boolean((await import("~/server/auth")).configuredPassword()))
  .client(() => true);

export const Route = createFileRoute("/login")({
  validateSearch: (search: Record<string, unknown>): { e?: MessageCode; next?: string } => ({
    e: typeof search.e === "string" && search.e in MESSAGES ? (search.e as MessageCode) : undefined,
    next: safeNext(search.next),
  }),
  loader: async () => ({ configured: await isSignInConfigured() }),
  head: () => ({
    meta: [{ title: "Ursa" }],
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
  const { configured } = Route.useLoaderData();
  const inputRef = useRef<HTMLInputElement>(null);
  const disabled = !configured || e === "off";
  const code: MessageCode | undefined = !configured ? "off" : e;

  useKeyboard(true);

  // Open keyboard automatically only on desktop pointers; on phones wait for a tap.
  useEffect(() => {
    if (disabled) return;
    if (window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
      inputRef.current?.focus();
    }
  }, [disabled]);

  return (
    <main data-slot="auth-screen">
      <div data-slot="auth-bg" aria-hidden="true">
        <i data-slot="auth-shore" />
      </div>
      <div data-slot="auth-col">
        <div data-slot="auth-mark" aria-hidden="true">
          <i data-slot="auth-mark-bear" />
          <i data-slot="auth-mark-stars" />
        </div>
        <h1 data-slot="auth-title">Ursa</h1>
        <form
          method="post"
          action={next ? `/login?${nextParam(next)}` : "/login"}
          data-slot="auth-card"
        >
          <Input
            ref={inputRef}
            type="password"
            name="password"
            placeholder="Password"
            aria-label="Password"
            autoComplete="current-password"
            aria-invalid={code ? true : undefined}
            disabled={disabled}
            required
          />
          {code ? (
            <p data-slot="auth-error" role="alert">
              {MESSAGES[code]}
            </p>
          ) : null}
          <Button type="submit" disabled={disabled}>
            Sign in
          </Button>
        </form>
      </div>
    </main>
  );
}
