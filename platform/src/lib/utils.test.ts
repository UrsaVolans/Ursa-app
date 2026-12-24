import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { THEME_NAMES, cn } from "./utils";

test("cn: text size and color belong to different groups, both stay", () => {
  expect(cn("text-body", "text-ink2")).toBe("text-body text-ink2");
  expect(cn("text-login-title", "text-ink")).toBe("text-login-title text-ink");
});

test("cn: last class wins within the same group", () => {
  expect(cn("text-body", "text-small")).toBe("text-small");
  expect(cn("p-sp-4", "p-sp-7")).toBe("p-sp-7");
  expect(cn("rounded-card", "rounded-pill")).toBe("rounded-pill");
  expect(cn("bg-card", "bg-soft")).toBe("bg-soft");
  expect(cn("size-btn-m", "size-btn-l")).toBe("size-btn-l");
  expect(cn("size-btn-l", "size-ms-more")).toBe("size-ms-more");
  expect(cn("shadow-card", "shadow-lift")).toBe("shadow-lift");
  expect(cn("w-menu-w", "w-login-width")).toBe("w-login-width");
  expect(cn("rounded-ctl", "rounded-xs")).toBe("rounded-xs");
  expect(cn("mt-sp-5", "mt-mspop-offset-y")).toBe("mt-mspop-offset-y");
});

test("cn recognizes all custom token classes in app.css", () => {
  const app = readFileSync(join(import.meta.dir, "../styles/app.css"), "utf8");
  const names = (ns: string) =>
    [...app.matchAll(new RegExp(`--${ns}-([\\w-]+):`, "g"))].map((m) => m[1]!).sort();
  expect(names("text")).toEqual([...THEME_NAMES.text].sort());
  expect(names("spacing")).toEqual([...THEME_NAMES.spacing].sort());
  expect(names("radius")).toEqual([...THEME_NAMES.radius].sort());
  expect(names("shadow")).toEqual([...THEME_NAMES.shadow].sort());
});
