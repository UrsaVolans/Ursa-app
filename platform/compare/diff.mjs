// Compares prototype and new-version snapshot pairs: pixels (pixelmatch) and DOM metrics from run.mjs.
// Run from platform/: bun compare/diff.mjs [pattern]
// Report: compare/.work/diff-report.json (not in git); console prints only pairs with differences.
import fs from "node:fs";
import { PNG } from "pngjs";
import pixelmatch from "pixelmatch";
import { S, THEMES } from "./lib.mjs";
import { NOT_COMPARED, SCENARIOS } from "./scenarios.mjs";
import { compareMetrics } from "./metrics.mjs";

const only = process.argv[2] ? new RegExp(process.argv[2]) : null;
const names = SCENARIOS.map((s) => s[0]).filter(
  (n) => !NOT_COMPARED.has(n) && (!only || only.test(n)),
);
// Pixels at 0.1 threshold miss subtle color differences, so "matched" requires both pixels and metrics to match.
const PIXEL_RATIO = 0.005;

function pixelDiff(aPath, bPath, outPath) {
  const a = PNG.sync.read(fs.readFileSync(aPath));
  const b = PNG.sync.read(fs.readFileSync(bPath));
  const w = Math.min(a.width, b.width);
  const h = Math.min(a.height, b.height);
  const diff = new PNG({ width: w, height: h });
  const mismatched = pixelmatch(a.data, b.data, diff.data, w, h, { threshold: 0.1 });
  fs.mkdirSync(outPath.replace(/\/[^/]+$/, ""), { recursive: true });
  fs.writeFileSync(outPath, PNG.sync.write(diff));
  return { mismatched, total: w * h, ratio: mismatched / (w * h) };
}

const readJson = (path) => (fs.existsSync(path) ? JSON.parse(fs.readFileSync(path, "utf8")) : null);

const report = { pairs: 0, matched: 0, scenarios: [] };

for (const name of names) {
  for (const theme of THEMES) {
    const dir = (which) => `${S}/out/${which}/${theme}`;
    const entry = { scenario: name, theme, status: "match" };
    report.pairs++;
    const failed =
      fs.existsSync(`${dir("proto")}/${name}-FAIL.png`) ||
      fs.existsSync(`${dir("next")}/${name}-FAIL.png`) ||
      !fs.existsSync(`${dir("proto")}/${name}.png`) ||
      !fs.existsSync(`${dir("next")}/${name}.png`);
    if (failed) {
      entry.status = "capture-failed";
    } else {
      entry.pixel = pixelDiff(
        `${dir("proto")}/${name}.png`,
        `${dir("next")}/${name}.png`,
        `${S}/out/diff/${theme}/${name}.png`,
      );
      const a = readJson(`${dir("proto")}/${name}.json`);
      const b = readJson(`${dir("next")}/${name}.json`);
      if (a && b) entry.metrics = compareMetrics(a, b);
      else entry.metricsMissing = true;
      const pixelBad = entry.pixel.ratio >= PIXEL_RATIO;
      const metricsBad = (entry.metrics?.length ?? 0) > 0;
      if (pixelBad || metricsBad)
        entry.status = [pixelBad && "pixel", metricsBad && "metrics"].filter(Boolean).join("+");
    }
    if (entry.status === "match") report.matched++;
    report.scenarios.push(entry);
  }
}

fs.writeFileSync(`${S}/diff-report.json`, JSON.stringify(report, null, 2));

const fmt = (o) => Object.entries(o ?? {}).map(([f, [a, b]]) => `${f} ${a}→${b}`);
const pixelBad = report.scenarios.filter(
  (e) => e.status.includes("pixel") || e.status === "capture-failed",
);
for (const e of pixelBad) {
  const pix = e.pixel ? ` пикселей ${(e.pixel.ratio * 100).toFixed(2)}%` : "";
  console.log(`${e.scenario} [${e.theme}] ${e.status}${pix}`);
  for (const d of (e.metrics ?? []).slice(0, 6)) {
    const what = [...fmt(d.geom), ...fmt(d.style)].join("; ");
    console.log(`    ${d.kind}: ${d.key}${what ? " — " + what : ""}`);
  }
  if ((e.metrics?.length ?? 0) > 6) console.log(`    … и ещё ${e.metrics.length - 6}`);
}
const withMetrics = report.scenarios.filter((e) => e.metrics?.length).length;
if (NOT_COMPARED.size) console.log("не сравниваются:", [...NOT_COMPARED].join(", "));
console.log(
  `пар: ${report.pairs}; пиксели совпали: ${report.pairs - pixelBad.length}; ` +
    `совпали и пиксели, и метрики: ${report.matched}; с расхождениями метрик: ${withMetrics}`,
);
console.log(
  "Метрики шумят: роль и подпись у кнопки-обёртки и вложенной кнопки в двух версиях разные,",
);
console.log(
  "поэтому расхождения метрик читать выборочно (compare/.work/diff-report.json), а не по счётчику.",
);
console.log("отчёт:", `${S}/diff-report.json`);
