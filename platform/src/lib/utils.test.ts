import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { THEME_NAMES, cn } from "./utils";

test("cn: размер текста и цвет — разные группы, оба остаются", () => {
  expect(cn("text-body", "text-ink2")).toBe("text-body text-ink2");
  expect(cn("text-login-title", "text-ink")).toBe("text-login-title text-ink");
});

test("cn: в одной группе побеждает последний", () => {
  expect(cn("text-body", "text-small")).toBe("text-small");
  expect(cn("p-sp-4", "p-sp-7")).toBe("p-sp-7");
  expect(cn("rounded-card", "rounded-pill")).toBe("rounded-pill");
  expect(cn("bg-card", "bg-soft")).toBe("bg-soft");
  expect(cn("size-btn-m", "size-btn-l")).toBe("size-btn-l");
  expect(cn("shadow-card", "shadow-lift")).toBe("shadow-lift");
  expect(cn("w-menu-w", "w-menu-w-s")).toBe("w-menu-w-s");
});

test("cn знает все наши названия из app.css", () => {
  const app = readFileSync(join(import.meta.dir, "../styles/app.css"), "utf8");
  const names = (ns: string) =>
    [...app.matchAll(new RegExp(`--${ns}-([\\w-]+):`, "g"))].map((m) => m[1]!).sort();
  expect(names("text")).toEqual([...THEME_NAMES.text].sort());
  expect(names("spacing")).toEqual([...THEME_NAMES.spacing].sort());
  expect(names("radius")).toEqual([...THEME_NAMES.radius].sort());
  expect(names("shadow")).toEqual([...THEME_NAMES.shadow].sort());
});
