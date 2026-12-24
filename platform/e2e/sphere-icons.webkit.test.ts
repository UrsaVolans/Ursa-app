// #95: spheres share the full project icon set in the same groups plus new Lucide icons;
// picker uses the same icon picker sheet as projects. WebKit, iPhone 390×844.
// Data from db:seed (fictitious); test sphere is fictitious.
import { afterAll, beforeAll, expect, test } from "bun:test";
import { type Browser, type Locator, type Page, webkit } from "playwright";
import { ICON_GROUPS } from "../src/components/icons/paths";
import { copy } from "./support/copy";
import { signIn } from "./support/session";

const BASE = process.env.E2E_URL ?? "http://127.0.0.1:3000";
const NAME = "Fictitious sphere icons e2e";
/** First path of stethoscope icon from Lucide (lucide.ts) */
const STETHOSCOPE_D = "M11 2v2";
// This path is a short zero-width stroke: Playwright considers it hidden, wait for "attached".

let browser: Browser;
let page: Page;
const errors: string[] = [];

/** Wait for sheet to settle: while sliding in, WebKit may miss taps (as in #281). */
async function settled(el: Locator) {
  await el.evaluate((node) =>
    Promise.all(
      (node.closest('[data-slot="sheet"]')?.getAnimations() ?? []).map((a) => a.finished),
    ),
  );
}

beforeAll(async () => {
  browser = await webkit.launch();
  page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
    deviceScaleFactor: 2,
  });
  page.on("pageerror", (e) => errors.push(e.message));

  await signIn(page);
  await page.goto(BASE + "/spheres");
  await page.waitForLoadState("networkidle");
  await page.locator("[data-sphere-card]").first().waitFor();
}, 60_000);

afterAll(async () => {
  await browser?.close();
});

const newSphere = () => page.getByRole("dialog", { name: copy.spheres.sheet.newTitle });
const picker = () => page.getByRole("dialog", { name: copy.spheres.icons.pickerTitle });

test("sphere sheet opens Icon picker: project groups and new icons", async () => {
  await page.getByRole("button", { name: copy.spheres.addButton }).first().click();
  const sheet = newSphere();
  await sheet.waitFor();
  await settled(sheet.getByRole("button", { name: copy.spheres.sheet.pickIcon }));
  await sheet.getByRole("button", { name: copy.spheres.sheet.pickIcon }).click();
  const pick = picker();
  await pick.waitFor();
  await settled(pick.getByRole("button").first());

  // All icons from all groups — buttons carry group label, matching prototype
  for (const [group, keys] of ICON_GROUPS) {
    expect(await pick.getByRole("button", { name: group, exact: true }).count()).toBe(keys.length);
  }
  // Health group: six prototype icons and six new ones
  expect(
    await pick.getByRole("button", { name: copy.seed.spheres.health, exact: true }).count(),
  ).toBe(12);
}, 45_000);

test("new Lucide icon saves on sphere and appears in list after reload", async () => {
  const pick = picker();
  // Seventh in health — first of the new icons, stethoscope
  await pick.getByRole("button", { name: copy.seed.spheres.health, exact: true }).nth(6).click();
  await pick.waitFor({ state: "detached" });

  const sheet = newSphere();
  const btn = sheet.getByRole("button", { name: copy.spheres.sheet.pickIcon });
  expect(await btn.locator("svg path").first().getAttribute("d")).toBe(STETHOSCOPE_D);

  await sheet.getByRole("textbox", { name: copy.spheres.sheet.titleField }).fill(NAME);
  await sheet.getByRole("button", { name: copy.forms.save, exact: true }).click();
  await sheet.waitFor({ state: "detached", timeout: 15_000 });

  const iconPath = () =>
    page
      .locator("[data-sphere-card]")
      .filter({ hasText: NAME })
      .locator('[data-slot="sphere-icon"] svg path')
      .first();
  await iconPath().waitFor({ state: "attached" });
  expect(await iconPath().getAttribute("d")).toBe(STETHOSCOPE_D);

  await page.waitForLoadState("networkidle");
  await page.reload();
  await page.waitForLoadState("networkidle");
  await iconPath().waitFor({ state: "attached" });
  expect(await iconPath().getAttribute("d")).toBe(STETHOSCOPE_D);
}, 45_000);

test("row menu removes a sphere after a confirmation (#620)", async () => {
  const card = page.locator("[data-sphere-card]").filter({ hasText: NAME });
  await card.getByRole("button", { name: copy.spheres.list.actionsButton(NAME) }).click();
  await page.getByRole("menuitem", { name: copy.spheres.list.remove }).click();
  // The row leaves the list at once: reload only after the server has answered
  const saved = page.waitForResponse((r) => r.request().method() === "POST");
  await page
    .getByRole("alertdialog")
    .getByRole("button", { name: copy.spheres.list.removeConfirm, exact: true })
    .click();
  await card.waitFor({ state: "detached" });
  await saved;
  await page.reload();
  await page.locator("[data-sphere-card]").first().waitFor();
  expect(await card.count()).toBe(0);
}, 45_000);

test("no page errors", () => {
  expect(errors).toEqual([]);
});
