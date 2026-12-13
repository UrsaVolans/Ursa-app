import { describe, expect, test } from "bun:test";
import { CSP_REPORT_ONLY, HSTS_VALUE, securityHeaders } from "./security-headers";

describe("securityHeaders", () => {
  test("базовые заголовки и CSP Report-Only всегда", () => {
    const h = securityHeaders(new Request("http://localhost:3000/"));
    expect(h["X-Content-Type-Options"]).toBe("nosniff");
    expect(h["Referrer-Policy"]).toBe("same-origin");
    expect(h["X-Frame-Options"]).toBe("DENY");
    expect(h["Content-Security-Policy-Report-Only"]).toBe(CSP_REPORT_ONLY);
    expect(h["Content-Security-Policy"]).toBeUndefined();
  });

  test("HSTS нет на локальном http", () => {
    const h = securityHeaders(new Request("http://127.0.0.1:3000/login"));
    expect(h["Strict-Transport-Security"]).toBeUndefined();
  });

  test("HSTS за https по адресу", () => {
    const h = securityHeaders(new Request("https://ursa.sansart.me/"));
    expect(h["Strict-Transport-Security"]).toBe(HSTS_VALUE);
    expect(h["Strict-Transport-Security"]).not.toContain("includeSubDomains");
    expect(h["Strict-Transport-Security"]).not.toContain("preload");
  });

  test("HSTS за прокси с x-forwarded-proto: https", () => {
    const h = securityHeaders(
      new Request("http://ursa.sansart.me/", {
        headers: { "x-forwarded-proto": "https" },
      }),
    );
    expect(h["Strict-Transport-Security"]).toBe(HSTS_VALUE);
  });

  test("CSP только Report-Only, не enforcing", () => {
    const https = securityHeaders(new Request("https://ursa.sansart.me/"));
    expect(https["Content-Security-Policy-Report-Only"]).toContain("default-src 'self'");
    expect(https["Content-Security-Policy-Report-Only"]).toContain("font-src 'self' data:");
    expect(https["Content-Security-Policy"]).toBeUndefined();
  });
});
