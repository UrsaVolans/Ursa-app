// Tokens in the new version match the prototype 1:1 across all three themes.
// The prototype (app/css/base.css) is read-only.
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const here = import.meta.dir;
const proto = readFileSync(join(here, "../../../app/css/base.css"), "utf8");
const ours = readFileSync(join(here, "tokens.css"), "utf8");

type Vars = Record<string, string>;

// Strip comments, whitespace, case, ".30" → "0.3" — compare meaning, not formatting.
function norm(v: string): string {
  return v
    .replace(/\s+/g, "")
    .toLowerCase()
    .replace(/(^|[^\d])\.(\d)/g, "$10.$2")
    .replace(/(\d\.\d*?)0+(?=\D|$)/g, "$1")
    .replace(/\.(?=\D|$)/g, "");
}

function varsOf(block: string): Vars {
  const out: Vars = {};
  const clean = block.replace(/\/\*[\s\S]*?\*\//g, "");
  for (const m of clean.matchAll(/(--[\w-]+)\s*:\s*([^;}]+)/g)) out[m[1]!] = norm(m[2]!);
  return out;
}

function block(css: string, selector: RegExp): Vars {
  const m = css.match(new RegExp(selector.source + String.raw`\s*\{([^}]*)\}`));
  if (!m) throw new Error(`нет блока ${selector}`);
  return varsOf(m[1]!);
}

const protoRoot = block(proto, /:root/);
const oursRoot = { ...block(ours, /:root/), ...block(ours, /:root,\s*\[data-skin="B"\]/) };
const skins = ["A", "B", "C"] as const;
const protoSkin = (s: string) => block(proto, new RegExp(`html\\[data-skin=${s}\\]`));
const oursSkin = (s: string) =>
  s === "B"
    ? block(ours, /:root,\s*\[data-skin="B"\]/)
    : block(ours, new RegExp(`\\[data-skin="${s}"\\]`));

// Same Manrope font, now bundled in the app ("Manrope Variable") rather than loaded from Google.
const DIFFERENT_ON_PURPOSE = new Set(["--font"]);

describe("tokens = prototype", () => {
  for (const s of skins) {
    test(`theme ${s}`, () => {
      const want = { ...protoRoot, ...protoSkin(s) };
      const got = { ...oursRoot, ...oursSkin(s) };
      const diff: string[] = [];
      for (const [k, v] of Object.entries(want)) {
        if (DIFFERENT_ON_PURPOSE.has(k)) continue;
        if (got[k] !== v) diff.push(`${k}: прототип ${v}, у нас ${got[k] ?? "нет"}`);
      }
      expect(diff).toEqual([]);
    });
  }

  test("sphere colors = prototype palette", () => {
    const js = readFileSync(join(here, "../../../app/js/spheres.js"), "utf8");
    const palette = [...js.match(/const COLORS = \[([^\]]+)\]/)![1]!.matchAll(/#[0-9A-Fa-f]{6}/g)];
    palette.forEach((m, i) => expect(oursRoot[`--sphere-${i + 1}`]).toBe(m[0].toLowerCase()));
  });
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
