// Settings sheet (#201, #661): theme, Moving light, Menu items, Task notes, the way to Data &
// backups and Sign out. Erase is not run here — it would wipe the shared test database; the
// download → erase → upload round-trip is in snapshot.test.ts.
import { afterAll, beforeAll, expect, test } from "bun:test";
import { type Page } from "playwright";
import { copy } from "./support/copy";
import { type AppSession, E2E_URL, openApp, openSettings } from "./support/session";

let session: AppSession;
let page: Page;

beforeAll(async () => {
  session = await openApp();
  page = session.page;
}, 60_000);

afterAll(async () => {
  await session?.close();
});

const button = (name: string | RegExp) => page.getByRole("button", { name, exact: true });
const sheet = () => page.getByRole("dialog");

test("themes, Moving light, and no motion with Reduce Motion", async () => {
  await openSettings(page);
  await page.getByRole("heading", { level: 3, name: copy.settings.title }).waitFor();
  await button(copy.settings.themeFrosted).waitFor();
  await button(copy.settings.themeAtlas).waitFor();

  const moving = page.getByRole("switch", { name: copy.settings.movingLight });
  expect(await moving.getAttribute("aria-checked")).toBe("true");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.waitForFunction(() => document.querySelector('[role="switch"]:disabled'));
  expect(await moving.getAttribute("aria-checked")).toBe("false");
  await page.emulateMedia({ reducedMotion: "no-preference" });
}, 45_000);

test("Menu items hide and show; Task notes has a live preview", async () => {
  await openSettings(page);
  await button(copy.settings.menuItems).click();
  const showAll = button(copy.settings.showAll);
  expect(await showAll.isDisabled()).toBe(true);
  const inbox = page.getByRole("switch", { name: copy.menu.inbox });
  await inbox.click();
  expect(await inbox.getAttribute("aria-checked")).toBe("false");
  await showAll.click();
  expect(await inbox.getAttribute("aria-checked")).toBe("true");

  await button(copy.settings.back).click();
  await button(copy.settings.taskNotes).click();
  const preview = sheet().locator("[data-preview]");
  await preview.getByText(copy.settings.preview).waitFor();
  expect(await preview.getAttribute("inert")).not.toBeNull();
  await page.getByRole("radio", { name: copy.variants.taskNotes.show }).click();
  await preview.locator('[data-note-mode="show"]').waitFor();
  await page.getByRole("radio", { name: copy.variants.taskNotes.icon }).click();
  await preview.locator('[data-note-mode="icon"]').waitFor();
  await button(copy.common.done).click();
}, 45_000);

test("Data & backups: download, upload preview, wrong file, ERASE in any case", async () => {
  await openSettings(page);
  await button(copy.settings.data).click();
  await page.waitForURL(E2E_URL + "/data");
  await page.getByRole("heading", { level: 1, name: copy.data.title }).waitFor();
  await page.waitForLoadState("networkidle");

  const [download] = await Promise.all([
    page.waitForEvent("download"),
    button(copy.data.download).click(),
  ]);
  expect(download.suggestedFilename()).toMatch(/^ursa-app-\d{4}-\d{2}-\d{2}\.json$/);
  const text = await Bun.file((await download.path())!).text();
  const dump = JSON.parse(text) as { app: string; data: { spheres: { title: string }[] } };
  expect(dump.app).toBe("Ursa App");
  expect(dump.data.spheres.length).toBeGreaterThan(0);

  const upload = async (body: string) => {
    const [chooser] = await Promise.all([
      page.waitForEvent("filechooser"),
      button(copy.data.upload).click(),
    ]);
    await chooser.setFiles({
      name: "backup.json",
      mimeType: "application/json",
      buffer: Buffer.from(body),
    });
    await page.getByRole("dialog", { name: copy.data.uploadTitle }).waitFor();
  };
  const closed = () => page.getByRole("dialog").waitFor({ state: "detached" });

  await upload(text);
  await page.getByText(copy.data.unchanged).waitFor();
  await button(copy.common.done).click();
  await closed();

  dump.data.spheres[0]!.title += " (edited)";
  (dump.data.spheres[0] as { updatedAt?: string }).updatedAt = new Date().toISOString();
  await upload(JSON.stringify(dump));
  await button(copy.data.uploadPattern).waitFor();
  await button(copy.common.cancel).click();
  await closed();

  await upload("not a backup");
  await page.getByText(copy.data.wrongFile).waitFor();
  await page.keyboard.press("Escape");
  await closed();

  await button(copy.data.erase).click();
  const erase = button(copy.data.eraseAllPattern);
  expect(await erase.isDisabled()).toBe(true);
  await page.getByLabel(copy.data.eraseField).fill(copy.data.eraseWord);
  expect(await erase.isDisabled()).toBe(false);
  await button(copy.common.cancel).click();
  await closed();

  await page.getByRole("link", { name: copy.common.back, exact: true }).click();
  await page.getByRole("heading", { name: copy.settings.title, exact: true }).waitFor();
  await button(copy.common.done).click();
  await closed();
}, 60_000);

test("Sign out leaves at once, without a question", async () => {
  await openSettings(page);
  await button(copy.settings.signOut).click();
  await page.waitForURL(/\/login/);
}, 45_000);
