import { afterEach, describe, expect, test } from "bun:test";
import {
  SESSION_COOKIE,
  clearedCookie,
  configuredPassword,
  hashToken,
  isHttps,
  newToken,
  passwordMatches,
  readCookie,
  sessionCookie,
} from "./auth";

describe("пароль", () => {
  const saved = process.env.URSA_PASSWORD;
  afterEach(() => {
    process.env.URSA_PASSWORD = saved;
  });

  test("короче 10 символов — вход закрыт", () => {
    process.env.URSA_PASSWORD = "короткий";
    expect(configuredPassword()).toBeNull();
    process.env.URSA_PASSWORD = "";
    expect(configuredPassword()).toBeNull();
    process.env.URSA_PASSWORD = "выдуманный-пароль";
    expect(configuredPassword()).toBe("выдуманный-пароль");
  });

  test("сравнение", () => {
    expect(passwordMatches("выдуманный-пароль", "выдуманный-пароль")).toBe(true);
    expect(passwordMatches("выдуманный-парол", "выдуманный-пароль")).toBe(false);
    expect(passwordMatches("", "выдуманный-пароль")).toBe(false);
  });
});

describe("токен и cookie", () => {
  test("токен случайный, в базу — хеш", () => {
    const a = newToken();
    expect(a).not.toBe(newToken());
    expect(a.length).toBeGreaterThanOrEqual(43);
    expect(hashToken(a)).toMatch(/^[0-9a-f]{64}$/);
    expect(hashToken(a)).not.toContain(a);
  });

  test("cookie: HttpOnly, SameSite, Secure только за HTTPS", () => {
    const local = sessionCookie("t", false);
    expect(local).toBe(`${SESSION_COOKIE}=t; Path=/; Max-Age=31536000; HttpOnly; SameSite=Lax`);
    expect(sessionCookie("t", true)).toEndWith("; Secure");
    expect(clearedCookie(true)).toContain("Max-Age=0");
  });

  test("читаем свою cookie среди чужих", () => {
    expect(readCookie(`a=1; ${SESSION_COOKIE}=abc; b=2`, SESSION_COOKIE)).toBe("abc");
    expect(readCookie("a=1", SESSION_COOKIE)).toBeUndefined();
    expect(readCookie(null, SESSION_COOKIE)).toBeUndefined();
    expect(readCookie(`${SESSION_COOKIE}=%E0`, SESSION_COOKIE)).toBeUndefined();
  });

  test("HTTPS: по адресу или по заголовку прокси", () => {
    expect(isHttps(new Request("https://x/"))).toBe(true);
    expect(isHttps(new Request("http://x/"))).toBe(false);
    expect(isHttps(new Request("http://x/", { headers: { "x-forwarded-proto": "https" } }))).toBe(
      true,
    );
  });
});
