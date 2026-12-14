import fs from "node:fs";
import { open, S, THEMES, APPS } from "./lib.mjs";
import { NOT_COMPARED, SCENARIOS } from "./scenarios.mjs";
import { collectMetrics } from "./metrics.mjs";
const [which, only] = process.argv.slice(2);
const filter = only ? new RegExp(only) : null;
const { b, p, errs } = await open(which);
const setSkin = (id) =>
  p.evaluate((s) => {
    document.documentElement.dataset.skin = s;
  }, id);
const fails = [];
const home = APPS[which] + "/";

async function reset() {
  await p.keyboard.press("Escape").catch(() => {});
  await p
    .evaluate(() => {
      // Prototype remembers the active section in sessionStorage — otherwise Projects reopens instead of Today.
      try {
        sessionStorage.removeItem("lifeapp.screen");
      } catch {}
      document.querySelectorAll(".sheet.on").forEach((el) => el.classList.remove("on"));
      document.getElementById("scrim")?.classList.remove("on");
      document.querySelectorAll("[data-state=open]").forEach((el) => {
        el.setAttribute("data-state", "closed");
      });
    })
    .catch(() => {});
  await p.goto(home, { waitUntil: "networkidle" });
  await p.getByRole("navigation", { name: "Разделы" }).waitFor({ timeout: 15000 });
  // Explicitly go to Today ("Сегодня" — link in next, button in proto).
  const today = p
    .getByRole("navigation", { name: "Разделы" })
    .getByRole("link", { name: "Сегодня", exact: true })
    .or(
      p
        .getByRole("navigation", { name: "Разделы" })
        .getByRole("button", { name: "Сегодня", exact: true }),
    )
    .first();
  if (await today.count())
    await today.tap({ timeout: 4000 }).catch(() => today.click({ timeout: 4000 }));
  await setSkin("B");
  await p.waitForTimeout(900);
}

for (const dir of THEMES) fs.mkdirSync(`${S}/out/${which}/${dir}`, { recursive: true });
for (const [name, steps, after] of SCENARIOS) {
  if (filter && !filter.test(name)) continue;
  // Neither compared nor captured: tapping a habit mutates data, so repeated runs would accumulate edits.
  if (NOT_COMPARED.has(name)) continue;
  let failed = "";
  try {
    await reset();
    await steps(p);
  } catch (e) {
    failed = String(e.message || e)
      .split("\n")[0]
      .slice(0, 140);
    fails.push(`${name}: ${failed}`);
  }
  await p.waitForTimeout(500);
  for (const t of THEMES) {
    await setSkin(t);
    await p.waitForTimeout(250);
    await p.screenshot({ path: `${S}/out/${which}/${t}/${name}${failed ? "-FAIL" : ""}.png` });
    // DOM metrics captured at the exact moment of the screenshot: diff.mjs compares them for all scenarios.
    if (!failed)
      fs.writeFileSync(
        `${S}/out/${which}/${t}/${name}.json`,
        JSON.stringify(await collectMetrics(p)),
      );
  }
  await setSkin("B");
  if (after && !failed) {
    try {
      await after(p);
    } catch {}
  }
}
console.log(which, "сценариев с ошибкой шага:", fails.length);
fails.forEach((f) => console.log(" -", f));
console.log("ошибки страницы:", errs.length ? [...new Set(errs)].slice(0, 6) : "нет");
await b.close();
