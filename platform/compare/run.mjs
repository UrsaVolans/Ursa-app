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
      // Прототип помнит раздел в sessionStorage — иначе после «Проектов» снова открываются они.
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
  // Явно на «Сегодня» (и ссылка next, и кнопка proto).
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
  // Новая версия при возврате на «Сегодня» возвращает прежнюю прокрутку, прототип — наверх (расхождение
  // заведено отдельной задачей). Чтобы сценарии начинались с одного и того же места, ставим наверх сами.
  await p.evaluate(() => window.scrollTo(0, 0));
  await p.waitForTimeout(900);
}

for (const dir of THEMES) fs.mkdirSync(`${S}/out/${which}/${dir}`, { recursive: true });
for (const [name, steps, after] of SCENARIOS) {
  if (filter && !filter.test(name)) continue;
  // Не сравниваются и не снимаются: тап по привычке меняет данные, а повторные прогоны накапливали бы правки.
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
    // Метрики DOM — в тот же момент, что и снимок: diff.mjs сравнивает их для всех сценариев.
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
