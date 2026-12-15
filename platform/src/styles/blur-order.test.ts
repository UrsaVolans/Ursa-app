// The bundler (lightningcss) keeps only "-webkit-" from a pair if it is written second: then in Chrome
// glass does not blur. This is invisible on the dev server, so we check the order in source files.
import { expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

test("-webkit-backdrop-filter comes before backdrop-filter", () => {
  const bad: string[] = [];
  for (const file of readdirSync(import.meta.dir).filter((f) => f.endsWith(".css"))) {
    const lines = readFileSync(join(import.meta.dir, file), "utf8").split("\n");
    lines.forEach((line, i) => {
      if (!/^\s*backdrop-filter:/.test(line)) return;
      if (!/^\s*-webkit-backdrop-filter:/.test(lines[i - 1] ?? "")) bad.push(`${file}:${i + 1}`);
    });
  }
  expect(bad).toEqual([]);
});
