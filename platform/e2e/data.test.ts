// Сквозная проверка слоя данных (запуск — см. login.test.ts).
// Выдуманные данные кладёт e2e/run.ts (db:seed в тестовую базу).
import { expect, test } from "bun:test";

const BASE = process.env.E2E_URL ?? "http://127.0.0.1:3000";
const PASSWORD = process.env.URSA_PASSWORD ?? "";

test("после входа «Сферы» показывают сферы из базы — уже в HTML с сервера", async () => {
  const login = await fetch(BASE + "/login", {
    method: "POST",
    redirect: "manual",
    headers: { Origin: BASE, "X-Forwarded-For": "e2e-data" },
    body: new URLSearchParams({ password: PASSWORD }),
  });
  const cookie = (login.headers.get("set-cookie") ?? "").split(";")[0] ?? "";
  expect(cookie).toStartWith("ursa_session=");

  const html = await (
    await fetch(BASE + "/spheres", { headers: { Accept: "text/html", cookie } })
  ).text();
  expect(html).toContain('aria-label="Название сферы"');
  expect(html).toContain('value="Карьера"');
  expect(html).not.toContain('class="notice"');

  await fetch(BASE + "/logout", {
    method: "POST",
    redirect: "manual",
    headers: { Origin: BASE, cookie },
  });
});
