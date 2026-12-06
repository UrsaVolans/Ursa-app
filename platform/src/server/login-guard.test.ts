import { describe, expect, test } from "bun:test";
import { BLOCK_MS, LoginGuard, MAX_FAILS, clientIp } from "./login-guard";

const T0 = 1_000_000;

describe("LoginGuard", () => {
  test("5 неудач — адрес закрыт, другой адрес открыт", () => {
    const g = new LoginGuard();
    for (let i = 0; i < MAX_FAILS - 1; i++) g.fail("a", T0);
    expect(g.blocked("a", T0)).toBe(false);
    g.fail("a", T0);
    expect(g.blocked("a", T0)).toBe(true);
    expect(g.blocked("b", T0)).toBe(false);
  });

  test("через 15 минут снова можно, счёт с нуля", () => {
    const g = new LoginGuard();
    for (let i = 0; i < MAX_FAILS; i++) g.fail("a", T0);
    expect(g.blocked("a", T0 + BLOCK_MS - 1)).toBe(true);
    expect(g.blocked("a", T0 + BLOCK_MS)).toBe(false);
    g.fail("a", T0 + BLOCK_MS);
    expect(g.blocked("a", T0 + BLOCK_MS)).toBe(false);
  });

  test("удачный вход сбрасывает счёт", () => {
    const g = new LoginGuard();
    for (let i = 0; i < MAX_FAILS - 1; i++) g.fail("a", T0);
    g.success("a");
    g.fail("a", T0);
    expect(g.blocked("a", T0)).toBe(false);
  });
});

describe("clientIp", () => {
  const req = (headers: Record<string, string>) => new Request("http://x/", { headers });

  test("берёт последний адрес X-Forwarded-For — его пишет прокси", () => {
    expect(clientIp(req({ "x-forwarded-for": "1.2.3.4, 10.0.0.9" }))).toBe("10.0.0.9");
    expect(clientIp(req({ "x-forwarded-for": "10.0.0.9" }))).toBe("10.0.0.9");
  });

  test("без прокси — общий ключ", () => {
    expect(clientIp(req({}))).toBe("local");
  });
});
