// Logs into both apps and uploads the same "Download everything" file via each app's "Загрузить из файла" button.
import { webkit } from "playwright";
import { S, PASS, APPS } from "./lib.mjs";
const which = process.argv[2];
const base = APPS[which];
const b = await webkit.launch();
const ctx = await b.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
});
const p = await ctx.newPage();
const errs = [];
p.on("pageerror", (e) => errs.push(String(e)));
p.on("console", (m) => {
  if (m.type() === "error") errs.push("console: " + m.text().slice(0, 200));
});
// Prototype server sets Secure cookies, which WebKit does not store over http, so we fetch the cookie via request and inject it manually.
if (which === "proto") {
  const r = await fetch(base + "/login", {
    method: "POST",
    redirect: "manual",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: "password=" + encodeURIComponent(PASS),
  });
  const m = /ursa_session=([^;]+)/.exec(r.headers.get("set-cookie") || "");
  if (!m) throw new Error("Вход в прототип не удался: " + r.status);
  await ctx.addCookies([{ name: "ursa_session", value: m[1], domain: "127.0.0.1", path: "/" }]);
  await p.goto(base + "/", { waitUntil: "networkidle" });
} else {
  await p.goto(base + "/", { waitUntil: "networkidle" });
  await p.getByPlaceholder("Пароль").fill(PASS);
  await p.getByRole("button", { name: "Войти" }).click();
}
await p.getByRole("navigation", { name: "Разделы" }).waitFor({ timeout: 20000 });
await p.waitForLoadState("networkidle");
await p.waitForTimeout(1500);
await p.screenshot({ path: `${S}/setup-${which}-1-after-login.png` });
const skip = p.getByRole("button", { name: "Без сфер пока" });
if (await skip.count()) {
  await skip.click();
  await p.waitForTimeout(800);
}
await p
  .getByRole("button", { name: "Настройки" })
  .first()
  .click()
  .catch(async () => {
    await p.locator("#openSettings").click();
  });
await p.waitForTimeout(600);
await p.locator("input[type=file]").first().setInputFiles(`${S}/snapshot.json`);
await p.waitForTimeout(800);
await p.screenshot({ path: `${S}/setup-${which}-2-upload-confirm.png` });
// confirmation — or "уже есть" toast if data is already loaded
const yes = p.getByRole("button", { name: /^(Да|Загрузить)$/ }).last();
const already = p.getByText(/уже есть|загружено \d+ из \d+/);
try {
  await yes.waitFor({ state: "visible", timeout: 4000 });
  await yes.click();
  await p.waitForTimeout(2500);
} catch {
  await already.first().waitFor({ state: "visible", timeout: 6000 });
  await p.waitForTimeout(800);
}
await p.screenshot({ path: `${S}/setup-${which}-3-after-upload.png` });
await ctx.storageState({ path: `${S}/state-${which}.json` });
console.log(which, "ошибки:", errs.length ? errs.slice(0, 5) : "нет");
await b.close();
