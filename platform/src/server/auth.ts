// Authentication: single user, password from env (URSA_PASSWORD), 1-year session.
// Cookie holds random token only; DB stores SHA-256 hash. Passwords and tokens are never logged.
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { and, eq, gt, lt } from "drizzle-orm";
import { appDb } from "~/db/client";
import { sessions } from "~/db/schema";

export const SESSION_COOKIE = "ursa_session";
export const SESSION_DAYS = 365;
export const MIN_PASSWORD = 10;
const MAX_TOKEN = 200;

const sha256 = (s: string) => createHash("sha256").update(s).digest();
export const hashToken = (token: string) => sha256(token).toString("hex");
export const newToken = () => randomBytes(32).toString("base64url");

// Env password is accepted only if at least 10 characters (matches prototype).
export function configuredPassword(): string | null {
  const p = process.env.URSA_PASSWORD ?? "";
  return p.length >= MIN_PASSWORD ? p : null;
}

// Constant-time comparison: compare equal-length hashes.
export function passwordMatches(input: string, expected: string): boolean {
  return timingSafeEqual(sha256(input), sha256(expected));
}

export function readCookie(header: string | null, name: string): string | undefined {
  for (const part of (header ?? "").split(";")) {
    const i = part.indexOf("=");
    if (i > 0 && part.slice(0, i).trim() === name) {
      try {
        return decodeURIComponent(part.slice(i + 1).trim());
      } catch {
        return undefined;
      }
    }
  }
  return undefined;
}

// Secure flag only behind HTTPS: local dev and LAN Wi-Fi mobile testing use http,
// where browsers would drop a Secure cookie.
export function sessionCookie(token: string, secure: boolean): string {
  return cookie(token, SESSION_DAYS * 86400, secure);
}
export function clearedCookie(secure: boolean): string {
  return cookie("", 0, secure);
}
function cookie(value: string, maxAge: number, secure: boolean): string {
  const flags = [`Path=/`, `Max-Age=${maxAge}`, "HttpOnly", "SameSite=Lax"];
  if (secure) flags.push("Secure");
  return `${SESSION_COOKIE}=${value}; ${flags.join("; ")}`;
}

export function isHttps(request: Request): boolean {
  return (
    new URL(request.url).protocol === "https:" ||
    request.headers.get("x-forwarded-proto") === "https"
  );
}

export async function createSession(userAgent: string | null, now = new Date()) {
  const token = newToken();
  const expiresAt = new Date(now.getTime() + SESSION_DAYS * 86_400_000);
  const db = appDb();
  await db.delete(sessions).where(lt(sessions.expiresAt, now)); // prune expired sessions too
  await db.insert(sessions).values({
    tokenHash: hashToken(token),
    createdAt: now,
    expiresAt,
    userAgent: userAgent ? userAgent.slice(0, 200) : null,
  });
  return token;
}

export async function sessionIsValid(token: string | undefined, now = new Date()) {
  if (!token || token.length > MAX_TOKEN) return false;
  const rows = await appDb()
    .select({ h: sessions.tokenHash })
    .from(sessions)
    .where(and(eq(sessions.tokenHash, hashToken(token)), gt(sessions.expiresAt, now)))
    .limit(1);
  return rows.length > 0;
}

export async function deleteSession(token: string | undefined) {
  if (!token || token.length > MAX_TOKEN) return;
  await appDb()
    .delete(sessions)
    .where(eq(sessions.tokenHash, hashToken(token)));
}

export function requestToken(request: Request): string | undefined {
  return readCookie(request.headers.get("cookie"), SESSION_COOKIE);
}
