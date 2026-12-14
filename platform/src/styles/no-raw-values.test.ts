// Design system rule: px numbers and #RRGGBB colors live only in tokens.css.
// Classes and styles use tokens only (text-body, p-sp-7, bg-card, var(--sp-4) …).
// Need a new size or color — first ask the owner and add a token (docs/design-system.md).
import { expect, test } from "bun:test";
import { readFileSync, readdirSync } from "node:fs";
import { join, relative } from "node:path";

const src = join(import.meta.dir, "..");
const TOKENS = "styles/tokens.css";

function files(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = join(dir, e.name);
    if (e.isDirectory()) return files(p);
    return /\.(tsx|css)$/.test(e.name) ? [p] : [];
  });
}

// 1px and 2px are utility widths for borders and focus outlines, matching the prototype.
const RAW_PX = /(?<![\w-])(?!(?:0|1|2)px)\d+(?:\.\d+)?px/g;
const RAW_HEX = /#[0-9a-fA-F]{3,8}\b/g;
const stripComments = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");

test("no raw px or colors outside tokens.css", () => {
  const found: string[] = [];
  for (const f of files(src)) {
    const rel = relative(src, f);
    if (rel === TOKENS) continue;
    const text = stripComments(readFileSync(f, "utf8"));
    for (const m of text.matchAll(RAW_PX)) found.push(`${rel}: ${m[0]}`);
    for (const m of text.matchAll(RAW_HEX)) found.push(`${rel}: ${m[0]}`);
  }
  expect(found).toEqual([]);
});
