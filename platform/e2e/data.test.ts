// End-to-end check of the data layer (see login.test.ts for running).
// Fictitious data is seeded by e2e/run.ts (db:seed into the test database).
import { expect, test } from "bun:test";

const BASE = process.env.E2E_URL ?? "http://127.0.0.1:3000";
const PASSWORD = process.env.URSA_PASSWORD ?? "";

test("after login, Spheres shows spheres from the database — already in server HTML", async () => {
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
  // Seeded sphere cards are already in HTML (P5.2); editing is in a sheet, not inline
  expect(html).toContain('data-sphere-card="true"');
  expect(html).toContain("Карьера");
  expect(html).toContain("Добавить сферу");
  expect(html).not.toContain('class="notice"');

  await fetch(BASE + "/logout", {
    method: "POST",
    redirect: "manual",
    headers: { Origin: BASE, cookie },
  });
});
