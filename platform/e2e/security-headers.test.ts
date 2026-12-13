// Заголовки безопасности в настоящих ответах сервера (#328): bun run test:e2e.
// HSTS — только за HTTPS (на бою Traefik ставит x-forwarded-proto), CSP — только Report-Only.
import { describe, expect, test } from "bun:test";

const BASE = process.env.E2E_URL ?? "http://127.0.0.1:3000";

function get(path: string, headers: Record<string, string> = {}) {
  return fetch(BASE + path, { redirect: "manual", headers: { Accept: "text/html", ...headers } });
}

function expectBase(res: Response) {
  expect(res.headers.get("x-content-type-options")).toBe("nosniff");
  expect(res.headers.get("referrer-policy")).toBe("same-origin");
  expect(res.headers.get("x-frame-options")).toBe("DENY");
  expect(res.headers.get("content-security-policy-report-only")).toContain("default-src 'self'");
  // Report-Only ничего не блокирует; настоящий CSP — отдельной задачей.
  expect(res.headers.get("content-security-policy")).toBeNull();
}

describe("заголовки безопасности", () => {
  test("страница по http — без HSTS, CSP только Report-Only", async () => {
    const res = await get("/login");
    expect(res.status).toBe(200);
    expectBase(res);
    expect(res.headers.get("strict-transport-security")).toBeNull();
  });

  test("за HTTPS-прокси — HSTS на год, без includeSubDomains и preload", async () => {
    const res = await get("/login", { "x-forwarded-proto": "https" });
    expect(res.status).toBe(200);
    expectBase(res);
    expect(res.headers.get("strict-transport-security")).toBe("max-age=31536000");
  });

  test("перенаправление на вход — с теми же заголовками", async () => {
    const res = await get("/", { "x-forwarded-proto": "https" });
    expect(res.status).toBe(303);
    expectBase(res);
    expect(res.headers.get("strict-transport-security")).toBe("max-age=31536000");
  });
});
