// Сравнение пар снимков (pixelmatch). Опционально --metrics: DOM getBoundingClientRect/getComputedStyle.
// Запуск из platform/: node compare/diff.mjs [шаблон] [--metrics]
// Отчёт: compare/.work/diff-report.json (не в git).
import fs from "node:fs";
import { PNG } from "pngjs";
import pixelmatch from "pixelmatch";
import { open, S, THEMES } from "./lib.mjs";
import { SCENARIOS } from "./scenarios.mjs";

const args = process.argv.slice(2);
const wantMetrics = args.includes("--metrics");
const onlyArg = args.find((a) => a !== "--metrics");
const only = onlyArg ? new RegExp(onlyArg) : null;
const TOL = 1;
const names = SCENARIOS.map((s) => s[0]).filter((n) => !only || only.test(n));

function pixelDiff(aPath, bPath, outPath) {
  if (!fs.existsSync(aPath) || !fs.existsSync(bPath)) return { ok: false, reason: "missing-png" };
  const a = PNG.sync.read(fs.readFileSync(aPath));
  const b = PNG.sync.read(fs.readFileSync(bPath));
  const w = Math.min(a.width, b.width);
  const h = Math.min(a.height, b.height);
  const diff = new PNG({ width: w, height: h });
  const mismatched = pixelmatch(a.data, b.data, diff.data, w, h, { threshold: 0.1 });
  fs.mkdirSync(outPath.replace(/\/[^/]+$/, ""), { recursive: true });
  fs.writeFileSync(outPath, PNG.sync.write(diff));
  return { ok: true, mismatched, total: w * h, ratio: mismatched / (w * h) };
}

async function collectMetrics(p) {
  return p.evaluate(() => {
    const out = [];
    const seen = new Set();
    for (const el of document.querySelectorAll("button, a, [role], h1, h2, h3, [data-slot]")) {
      const role = el.getAttribute("role") || el.tagName.toLowerCase();
      const name =
        el.getAttribute("aria-label") || (el.innerText || "").trim().split("\n")[0].slice(0, 80);
      if (!name) continue;
      const r = el.getBoundingClientRect();
      if (r.width < 2 || r.height < 2 || r.bottom < 0 || r.top > innerHeight) continue;
      const key = role + "|" + name;
      if (seen.has(key)) continue;
      seen.add(key);
      const cs = getComputedStyle(el);
      out.push({
        key,
        x: Math.round(r.x),
        y: Math.round(r.y),
        w: Math.round(r.width),
        h: Math.round(r.height),
        color: cs.color,
        bg: cs.backgroundColor,
        radius: cs.borderRadius,
        shadow: cs.boxShadow === "none" ? "" : cs.boxShadow.slice(0, 60),
        font: `${cs.fontWeight} ${parseFloat(cs.fontSize)}px`,
        text: (el.innerText || "").trim().slice(0, 120),
      });
    }
    return out;
  });
}

function compareMetrics(proto, next) {
  const diffs = [];
  const nextMap = new Map(next.map((m) => [m.key, m]));
  for (const a of proto) {
    const b = nextMap.get(a.key);
    if (!b) {
      diffs.push({ key: a.key, kind: "missing-in-next" });
      continue;
    }
    nextMap.delete(a.key);
    const num = {};
    for (const f of ["x", "y", "w", "h"]) {
      if (Math.abs(a[f] - b[f]) > TOL) num[f] = { proto: a[f], next: b[f] };
    }
    const style = {};
    for (const f of ["color", "bg", "radius", "shadow", "font", "text"]) {
      if (a[f] !== b[f]) style[f] = { proto: a[f], next: b[f] };
    }
    if (Object.keys(num).length || Object.keys(style).length)
      diffs.push({ key: a.key, num, style });
  }
  for (const key of nextMap.keys()) diffs.push({ key, kind: "extra-in-next" });
  return diffs;
}

const report = { scenarios: [], summary: { pairs: 0, matched: 0, mismatched: 0 } };

for (const name of names) {
  for (const theme of THEMES) {
    const protoPath = `${S}/out/proto/${theme}/${name}.png`;
    const nextPath = `${S}/out/next/${theme}/${name}.png`;
    const entry = { scenario: name, theme, pixel: null, status: "ok" };
    report.summary.pairs++;
    if (
      fs.existsSync(`${S}/out/proto/${theme}/${name}-FAIL.png`) ||
      fs.existsSync(`${S}/out/next/${theme}/${name}-FAIL.png`) ||
      !fs.existsSync(protoPath) ||
      !fs.existsSync(nextPath)
    ) {
      entry.status = "capture-failed";
      report.scenarios.push(entry);
      report.summary.mismatched++;
      continue;
    }
    const pix = pixelDiff(protoPath, nextPath, `${S}/out/diff/${theme}/${name}.png`);
    entry.pixel = pix;
    if (pix.ok && pix.ratio < 0.005) report.summary.matched++;
    else {
      entry.status = "pixel-diff";
      report.summary.mismatched++;
    }
    report.scenarios.push(entry);
  }
}

if (wantMetrics) {
  const targets = [
    ...new Set(report.scenarios.filter((s) => s.status === "pixel-diff").map((s) => s.scenario)),
  ].slice(0, 8);
  for (const name of targets) {
    const scenario = SCENARIOS.find((s) => s[0] === name);
    if (!scenario) continue;
    try {
      const out = {};
      for (const which of ["proto", "next"]) {
        const { b, p } = await open(which);
        try {
          await p.evaluate(() => {
            document.documentElement.dataset.skin = "B";
          });
          await p.waitForTimeout(400);
          await scenario[1](p);
          await p.waitForTimeout(500);
          out[which] = await collectMetrics(p);
        } finally {
          await b.close();
        }
      }
      const diffs = compareMetrics(out.proto || [], out.next || []);
      for (const s of report.scenarios.filter((x) => x.scenario === name)) s.metrics = diffs;
    } catch (e) {
      for (const s of report.scenarios.filter((x) => x.scenario === name)) {
        s.metricsError = String(e.message || e).slice(0, 160);
      }
    }
  }
}

fs.writeFileSync(`${S}/diff-report.json`, JSON.stringify(report, null, 2));
console.log(
  "пар:",
  report.summary.pairs,
  "совпало (пиксели <0.5%):",
  report.summary.matched,
  "с отличиями/сбоем:",
  report.summary.mismatched,
);
console.log("отчёт:", `${S}/diff-report.json`);
