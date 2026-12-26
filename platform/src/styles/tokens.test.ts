// Design-system token checks (prototype CSS parity check lives in git history, #434).
import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { SPHERE_COLORS } from "../lib/spheres";

const here = import.meta.dir;
const tokens = readFileSync(join(here, "tokens.css"), "utf8");

test("sphere colors in tokens.css match SPHERE_COLORS", () => {
  const palette = [...tokens.matchAll(/--sphere-(\d+)\s*:\s*(#[0-9a-fA-F]{6})/g)].map(
    ([, index, hex]) => [Number(index), hex!.toLowerCase()] as const,
  );
  expect(palette).toHaveLength(SPHERE_COLORS.length);
  for (const [index, hex] of palette) {
    expect(hex).toBe(SPHERE_COLORS[index - 1]!.toLowerCase());
  }
});

test("refined Night Glass typography scale and input >= 16px floor", () => {
  const expected: Record<string, string> = {
    display: "44px",
    title: "24px",
    h2: "18px",
    h3: "16px",
    input: "16px",
    body: "14px",
    ui: "13px",
    small: "12px",
    tiny: "11px",
  };
  for (const [name, size] of Object.entries(expected)) {
    const match = tokens.match(new RegExp(`--fs-${name}\\s*:\\s*([^;]+);`));
    expect(match?.[1]?.trim()).toBe(size);
  }
});

test("legacy Theme A, B, and C skin blocks are retired from tokens.css", () => {
  expect(tokens).not.toMatch(/\[data-skin="[ABC]"\]/);
});

// A color name must not collide with a text size name: otherwise text-input becomes a color.
test("color names and text size names do not overlap", () => {
  const app = readFileSync(join(here, "app.css"), "utf8");
  const names = (ns: string) =>
    new Set([...app.matchAll(new RegExp(`--${ns}-([\\w-]+):`, "g"))].map((m) => m[1]!));
  const colors = names("color");
  const clash = [...names("text")].filter((n) => colors.has(n));
  expect(clash).toEqual([]);
});

test("Frosted Light has one source: no haze and no shadow has a direction of its own (#701)", () => {
  const frosted = tokens
    .slice(0, tokens.indexOf('[data-skin="atlas"] {'))
    .replace(/\/\*[\s\S]*?\*\//g, "");
  // A shadow that falls aside takes its offset from --wl-cast, a haze its angle from --wl-haze
  expect(frosted.match(/(?<![\w.-])-?(?!0px)[\d.]+px -?[\d.]+px [\d.]+px rgba/g) ?? []).toEqual([]);
  expect(frosted.match(/linear-gradient\(\s*(?!9\ddeg|100deg|180deg)[\d.]+deg/g) ?? []).toEqual([]);
});
