// End-to-end check of the data layer (see login.test.ts for running).
// Fictitious data is seeded by e2e/run.ts (db:seed into the test database).
import { expect, test } from "bun:test";
import { copy } from "./support/copy";
import { E2E_PASSWORD, E2E_URL } from "./support/session";

test("after login, Spheres shows spheres from the database — already in server HTML", async () => {
  const login = await fetch(E2E_URL + "/login", {
    method: "POST",
    redirect: "manual",
    headers: { Origin: E2E_URL, "X-Forwarded-For": "e2e-data" },
    body: new URLSearchParams({ password: E2E_PASSWORD }),
  });
  const cookie = (login.headers.get("set-cookie") ?? "").split(";")[0] ?? "";
  expect(cookie).toStartWith("ursa_session=");

  const html = await (
    await fetch(E2E_URL + "/spheres", { headers: { Accept: "text/html", cookie } })
  ).text();
  // Seeded sphere cards are already in HTML (P5.2); editing is in a sheet, not inline
  expect(html).toContain('data-sphere-card="true"');
  expect(html).toContain(copy.seed.spheres.career);
  expect(html).toContain(copy.spheres.addButton);
  expect(html).not.toContain('class="notice"');

  await fetch(E2E_URL + "/logout", {
    method: "POST",
    redirect: "manual",
    headers: { Origin: E2E_URL, cookie },
  });
});
