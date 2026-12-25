// Safe post-login redirect paths (#661): only same-origin relative paths, never open redirects
// or login/logout loops. Allows both app screens (e.g. /projects) and agent OAuth (/oauth/login?... ).

const SAFE_PATH = /^\/[\x21-\x7e]*$/;
const LOOP_PATHS = new Set(["/login", "/logout"]);

/** Returns a safe relative path (pathname + search) or undefined when untrusted. */
export function safeNext(value: unknown): string | undefined {
  if (typeof value !== "string" || !SAFE_PATH.test(value)) return undefined;
  if (value.startsWith("//") || value.startsWith("/\\") || value.includes("\\")) return undefined;
  let parsed: URL;
  try {
    parsed = new URL(value, "http://local.invalid");
  } catch {
    return undefined;
  }
  if (parsed.origin !== "http://local.invalid") return undefined;
  if (LOOP_PATHS.has(parsed.pathname)) return undefined;
  return `${parsed.pathname}${parsed.search}`;
}

/** Redirect URL to Sign in, keeping the requested screen when it is not Today ("/"). */
export function loginLocation(target: string): string {
  const next = safeNext(target);
  if (!next || next === "/") return "/login";
  return `/login?next=${encodeURIComponent(next)}`;
}
