// Правило дизайн-системы: числа в px и цвета #RRGGBB живут только в tokens.css.
// В классах и стилях — только токены (text-body, p-sp-7, bg-card, var(--sp-4) …).
// Нужен новый размер или цвет — сначала спросить Марину и завести токен (docs/design-system.md).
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

// 1px и 2px — служебные толщины рамок и обводки фокуса, как в прототипе.
const RAW_PX = /(?<![\w-])(?!(?:0|1|2)px)\d+(?:\.\d+)?px/g;
const RAW_HEX = /#[0-9a-fA-F]{3,8}\b/g;
const stripComments = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");

test("нет «голых» px и цветов вне tokens.css", () => {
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
