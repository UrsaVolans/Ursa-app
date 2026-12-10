import { describe, expect, test } from "bun:test";
import { looksLikeAgentKey, newAgentKey, requestAgentKey } from "./agent-keys";
import { RateLimit } from "./rate-limit";

const withHeaders = (headers: Record<string, string>) => new Request("http://x/mcp", { headers });

describe("ключ агента", () => {
  test("новый ключ — случайный и нужного вида", () => {
    const a = newAgentKey();
    expect(looksLikeAgentKey(a)).toBe(true);
    expect(newAgentKey()).not.toBe(a);
  });

  test("чужие строки отклоняются сразу", () => {
    for (const s of ["", "пароль", "ursa_", "ursa_коротко", newAgentKey() + "x"]) {
      expect(looksLikeAgentKey(s)).toBe(false);
    }
  });

  test("берётся из Authorization или x-api-key", () => {
    expect(requestAgentKey(withHeaders({ authorization: "Bearer abc" }))).toBe("abc");
    expect(requestAgentKey(withHeaders({ authorization: "abc" }))).toBe("abc");
    expect(requestAgentKey(withHeaders({ "x-api-key": "abc" }))).toBe("abc");
    expect(requestAgentKey(withHeaders({ cookie: "ursa_session=abc" }))).toBe("");
  });
});

describe("не больше N запросов в минуту", () => {
  test("лишние отклоняются, через минуту снова можно", () => {
    const limit = new RateLimit(2);
    expect(limit.allow("a", 0)).toBe(true);
    expect(limit.allow("a", 1)).toBe(true);
    expect(limit.allow("a", 2)).toBe(false);
    expect(limit.allow("b", 2)).toBe(true);
    expect(limit.allow("a", 60_000)).toBe(true);
  });
});
