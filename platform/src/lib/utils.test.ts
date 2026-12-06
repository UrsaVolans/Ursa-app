import { expect, test } from "bun:test";
import { cn } from "./utils";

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
});
