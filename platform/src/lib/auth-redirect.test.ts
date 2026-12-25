import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { loginLocation, safeNext } from "./auth-redirect";

describe("auth redirect", () => {
  test("accepts relative app and OAuth paths", () => {
    expect(safeNext("/")).toBe("/");
    expect(safeNext("/projects")).toBe("/projects");
    expect(safeNext("/projects/demo?tab=history")).toBe("/projects/demo?tab=history");
    expect(safeNext("/oauth/login?client_id=abc&state=1")).toBe(
      "/oauth/login?client_id=abc&state=1",
    );
  });

  test("rejects external URLs, protocol-relative paths, backslashes, and auth loops", () => {
    for (const bad of [
      "",
      null,
      undefined,
      42,
      "https://evil.example/projects",
      "http://evil.example",
      "//evil.example/projects",
      "/\\evil.example",
      "/projects\\evil",
      "javascript:alert(1)",
      "/login",
      "/login?e=wrong",
      "/logout",
      "/projects with space",
    ]) {
      expect(safeNext(bad)).toBeUndefined();
    }
  });

  test("loginLocation omits next for root and preserves other screens", () => {
    expect(loginLocation("/")).toBe("/login");
    expect(loginLocation("/login")).toBe("/login");
    expect(loginLocation("/projects")).toBe("/login?next=%2Fprojects");
    expect(loginLocation("/spheres/s1?tab=activity")).toBe(
      "/login?next=%2Fspheres%2Fs1%3Ftab%3Dactivity",
    );
  });
});

test("root document sets page language to English (#651)", () => {
  const root = readFileSync(join(import.meta.dir, "..", "routes", "__root.tsx"), "utf8");
  expect(root).toContain('<html lang="en"');
  expect(root).not.toContain('lang="ru"');
});
