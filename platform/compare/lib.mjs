import fs from "node:fs";
import { webkit } from "playwright";
// Рабочая папка (данные, состояние входа, снимки) — не в git: platform/compare/.work
export const S = process.env.SHOTS_DIR || new URL("./.work", import.meta.url).pathname;
fs.mkdirSync(S, { recursive: true });
export const PASS = "ursa-shots-password"; // выдуманный, только для этих тестовых серверов
export const APPS = { proto: "http://127.0.0.1:3200", next: "http://127.0.0.1:3300" };
export const THEMES = ["A", "B", "C"];
export async function open(which) {
  const b = await webkit.launch();
  const ctx = await b.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    reducedMotion: "reduce",
    storageState: `${S}/state-${which}.json`,
  });
  const p = await ctx.newPage();
  const errs = [];
  p.on("pageerror", (e) => errs.push(String(e)));
  p.on("console", (m) => {
    if (m.type() === "error" && !/hydrat/i.test(m.text()))
      errs.push("console: " + m.text().slice(0, 160));
  });
  await p.goto(APPS[which] + "/", { waitUntil: "networkidle" });
  await p.getByRole("navigation", { name: "Разделы" }).waitFor({ timeout: 20000 });
  await p.waitForTimeout(1200);
  return { b, ctx, p, errs };
}
