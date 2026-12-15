// Security headers in real server responses (#328): bun run test:e2e.
// HSTS is only behind HTTPS (in production Traefik sets x-forwarded-proto); CSP is Report-Only.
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
  // Report-Only does not block anything; enforcing CSP is a separate task.
  expect(res.headers.get("content-security-policy")).toBeNull();
}

describe("security headers", () => {
  test("page over http — no HSTS, CSP is Report-Only", async () => {
    const res = await get("/login");
    expect(res.status).toBe(200);
    expectBase(res);
    expect(res.headers.get("strict-transport-security")).toBeNull();
  });

  test("behind HTTPS proxy — 1-year HSTS without includeSubDomains or preload", async () => {
    const res = await get("/login", { "x-forwarded-proto": "https" });
    expect(res.status).toBe(200);
    expectBase(res);
    expect(res.headers.get("strict-transport-security")).toBe("max-age=31536000");
  });

  test("login redirect carries the same headers", async () => {
    const res = await get("/", { "x-forwarded-proto": "https" });
    expect(res.status).toBe(303);
    expectBase(res);
    expect(res.headers.get("strict-transport-security")).toBe("max-age=31536000");
  });
});
