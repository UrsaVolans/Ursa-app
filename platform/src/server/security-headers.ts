// Security headers for responses (#328): baseline + HSTS behind HTTPS
// and CSP as Report-Only for now (does not block anything yet).
import { isHttps } from "./auth";

/** Baseline headers — both locally and in production. */
const BASE_HEADERS: Record<string, string> = {
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "same-origin",
  "X-Frame-Options": "DENY",
};

/**
 * Draft CSP: Report-Only, non-blocking. What would break if enforced (#328, PR #373):
 * inline TanStack Start hydration scripts (`script-src 'self'` without nonce) and returning to an agent
 * after connection consent (`form-action 'self'`, redirect to an external URL).
 * `font-src data:` — Manrope font, part of which the build inlines into CSS.
 */
export const CSP_REPORT_ONLY =
  "default-src 'self'; base-uri 'self'; object-src 'none'; frame-ancestors 'none'; form-action 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self'; worker-src 'self'; manifest-src 'self'";

/** HSTS for one year, without includeSubDomains or preload (owner decision, #328). */
export const HSTS_VALUE = "max-age=31536000";

/** Response headers: HSTS only behind HTTPS (leave local http untouched). */
export function securityHeaders(request: Request): Record<string, string> {
  const headers: Record<string, string> = {
    ...BASE_HEADERS,
    "Content-Security-Policy-Report-Only": CSP_REPORT_ONLY,
  };
  if (isHttps(request)) headers["Strict-Transport-Security"] = HSTS_VALUE;
  return headers;
}
