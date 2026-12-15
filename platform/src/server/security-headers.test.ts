import { describe, expect, test } from "bun:test";
import { CSP_REPORT_ONLY, HSTS_VALUE, securityHeaders } from "./security-headers";

describe("securityHeaders", () => {
  test("baseline headers and CSP Report-Only are always set", () => {
    const h = securityHeaders(new Request("http://localhost:3000/"));
    expect(h["X-Content-Type-Options"]).toBe("nosniff");
    expect(h["Referrer-Policy"]).toBe("same-origin");
    expect(h["X-Frame-Options"]).toBe("DENY");
    expect(h["Content-Security-Policy-Report-Only"]).toBe(CSP_REPORT_ONLY);
    expect(h["Content-Security-Policy"]).toBeUndefined();
  });

  test("no HSTS on local http", () => {
    const h = securityHeaders(new Request("http://127.0.0.1:3000/login"));
    expect(h["Strict-Transport-Security"]).toBeUndefined();
  });

  test("HSTS over https by URL", () => {
    const h = securityHeaders(new Request("https://ursa.sansart.me/"));
    expect(h["Strict-Transport-Security"]).toBe(HSTS_VALUE);
    expect(h["Strict-Transport-Security"]).not.toContain("includeSubDomains");
    expect(h["Strict-Transport-Security"]).not.toContain("preload");
  });

  test("HSTS behind a proxy with x-forwarded-proto: https", () => {
    const h = securityHeaders(
      new Request("http://ursa.sansart.me/", {
        headers: { "x-forwarded-proto": "https" },
      }),
    );
    expect(h["Strict-Transport-Security"]).toBe(HSTS_VALUE);
  });

  test("CSP is Report-Only, not enforcing", () => {
    const https = securityHeaders(new Request("https://ursa.sansart.me/"));
    expect(https["Content-Security-Policy-Report-Only"]).toContain("default-src 'self'");
    expect(https["Content-Security-Policy-Report-Only"]).toContain("font-src 'self' data:");
    expect(https["Content-Security-Policy"]).toBeUndefined();
  });
});
