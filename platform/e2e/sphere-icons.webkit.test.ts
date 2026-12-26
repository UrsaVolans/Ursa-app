// The icon of a sphere: its ten pictograms, the full set behind "All icons" and the old keys that
// are drawn as pictograms (#95, #553). The test sphere is fictitious.
import { afterAll, beforeAll, expect, test } from "bun:test";
import { type Browser, type Page, webkit } from "playwright";
import { SPHERE_PICTOGRAMS } from "../src/components/icons/paths";
import { copy } from "./support/copy";
import { signIn } from "./support/session";

const BASE = process.env.E2E_URL ?? "http://127.0.0.1:3000";
const NAME = "Fictitious sphere icons e2e";
const ICON = "stethoscope";
/** First path of that icon in lucide.ts */
const STETHOSCOPE_D = "M11 2v2";
let browser: Browser;
let page: Page;
const errors: string[] = [];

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

const sheet = () => page.getByRole("dialog", { name: copy.spheres.sheet.newTitle });
const look = () => sheet().getByRole("group", { name: copy.spheres.sheet.iconCard });
const card = () => page.locator("[data-sphere-card]").filter({ hasText: NAME });

test("the form offers twelve icons, then the pictograms and the full set", async () => {
  await page.getByRole("button", { name: copy.spheres.addButton }).click();
  await look().waitFor();
  // Twelve icons and "All icons" before the colors
  expect(await look().locator('[data-slot="hf-icons"] button').count()).toBe(12);
  await look().getByRole("button", { name: copy.spheres.sheet.allIcons }).click();
  expect(await look().locator('[data-slot="hf-icons"] button').count()).toBeGreaterThanOrEqual(264);
  const group = (name: string) => look().locator(`section[aria-label="${name}"] button`);
  expect(await group(copy.spheres.sheet.pictogramGroup).count()).toBe(
    Object.keys(SPHERE_PICTOGRAMS).length,
  );
  expect(await group(copy.seed.spheres.health).count()).toBeGreaterThan(0);
}, 45_000);

test("a chosen Lucide icon is saved and drawn in the list after a reload", async () => {
  await look()
    .locator(`section[aria-label="${copy.seed.spheres.health}"] button[aria-label="${ICON}"]`)
    .click();
  await sheet().getByLabel(copy.spheres.sheet.titleField, { exact: true }).fill(NAME);
  await sheet().getByRole("button", { name: copy.forms.save, exact: true }).click();
  await sheet().waitFor({ state: "detached" });

  const path = () => card().locator('[data-slot="sphere-icon"] svg path').first();
  await path().waitFor({ state: "attached" });
  expect(await path().getAttribute("d")).toBe(STETHOSCOPE_D);
  await page.waitForLoadState("networkidle");
  await page.reload();
  await path().waitFor({ state: "attached" });
  expect(await path().getAttribute("d")).toBe(STETHOSCOPE_D);
  // The next test taps the list: it has to be live, not only rendered
  await page.waitForLoadState("networkidle");
}, 45_000);

test("removing the test sphere leaves the list without it after a reload", async () => {
  await card()
    .getByRole("button", { name: copy.spheres.list.actionsButton(NAME) })
    .click();
  await page.getByRole("button", { name: copy.spheres.list.remove, exact: true }).click();
  await card().waitFor({ state: "detached" });
  // The row leaves at once: reload only after the removal has reached the server
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(1500);
  await page.reload();
  await page.locator("[data-sphere-card]").first().waitFor();
  expect(await card().count()).toBe(0);
}, 45_000);

test("no page errors", () => {
  expect(errors).toEqual([]);
});
