// Заголовки безопасности для ответов (#328): базовые + HSTS за HTTPS
// и CSP только как Report-Only (пока ничего не блокирует).
import { isHttps } from "./auth";

/** Базовые заголовки — и локально, и на боевом. */
const BASE_HEADERS: Record<string, string> = {
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "same-origin",
  "X-Frame-Options": "DENY",
};

/**
 * Черновик CSP: Report-Only, без блокировки. Что сломалось бы при включении всерьёз (#328, PR #373):
 * встроенные скрипты гидратации TanStack Start (`script-src 'self'` без nonce) и возврат к агенту
 * после согласия на подключение (`form-action 'self'`, перенаправление на чужой адрес).
 * `font-src data:` — шрифт Manrope, часть которого сборка встраивает в CSS.
 */
export const CSP_REPORT_ONLY =
  "default-src 'self'; base-uri 'self'; object-src 'none'; frame-ancestors 'none'; form-action 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self'; worker-src 'self'; manifest-src 'self'";

/** HSTS на год, без includeSubDomains и preload (owner decision, #328). */
export const HSTS_VALUE = "max-age=31536000";

/** Заголовки для ответа: HSTS только за HTTPS (локальный http не трогаем). */
export function securityHeaders(request: Request): Record<string, string> {
  const headers: Record<string, string> = {
    ...BASE_HEADERS,
    "Content-Security-Policy-Report-Only": CSP_REPORT_ONLY,
  };
  if (isHttps(request)) headers["Strict-Transport-Security"] = HSTS_VALUE;
  return headers;
}
