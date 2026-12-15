import { describe, expect, test } from "bun:test";
import { BLOCK_MS, LoginGuard, MAX_FAILS, clientIp } from "./login-guard";

const T0 = 1_000_000;

describe("LoginGuard", () => {
  test("5 failures block that IP while another IP stays open", () => {
    const g = new LoginGuard();
    for (let i = 0; i < MAX_FAILS - 1; i++) g.fail("a", T0);
    expect(g.blocked("a", T0)).toBe(false);
    g.fail("a", T0);
    expect(g.blocked("a", T0)).toBe(true);
    expect(g.blocked("b", T0)).toBe(false);
  });

  test("resets after 15 minutes", () => {
    const g = new LoginGuard();
    for (let i = 0; i < MAX_FAILS; i++) g.fail("a", T0);
    expect(g.blocked("a", T0 + BLOCK_MS - 1)).toBe(true);
    expect(g.blocked("a", T0 + BLOCK_MS)).toBe(false);
    g.fail("a", T0 + BLOCK_MS);
    expect(g.blocked("a", T0 + BLOCK_MS)).toBe(false);
  });

  test("successful login clears failure counter", () => {
    const g = new LoginGuard();
    for (let i = 0; i < MAX_FAILS - 1; i++) g.fail("a", T0);
    g.success("a");
    g.fail("a", T0);
    expect(g.blocked("a", T0)).toBe(false);
  });
});

describe("clientIp", () => {
  const req = (headers: Record<string, string>) => new Request("http://x/", { headers });

  test("uses last IP in X-Forwarded-For appended by proxy", () => {
    expect(clientIp(req({ "x-forwarded-for": "1.2.3.4, 10.0.0.9" }))).toBe("10.0.0.9");
    expect(clientIp(req({ "x-forwarded-for": "10.0.0.9" }))).toBe("10.0.0.9");
  });

  test("falls back to shared key without proxy header", () => {
    expect(clientIp(req({}))).toBe("local");
  });
});
