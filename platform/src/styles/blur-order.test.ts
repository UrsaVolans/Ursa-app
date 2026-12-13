// Сборка (lightningcss) оставляет из пары только «-webkit-», если он написан вторым: тогда в Chrome
// стекло не размывается. На дев-сервере этого не видно, поэтому проверяем порядок в исходниках.
import { expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

test("-webkit-backdrop-filter стоит перед backdrop-filter", () => {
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
