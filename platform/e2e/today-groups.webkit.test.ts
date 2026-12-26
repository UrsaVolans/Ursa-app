// P5.6 / #194: groupings and mouse drag-and-drop. WebKit, iPhone 390×844.
import { afterAll, beforeAll, expect, test } from "bun:test";
import { type Browser, type Page, webkit } from "playwright";
import postgres from "postgres";
import { today } from "../src/lib/dates";
import { copy } from "./support/copy";
import { setMode, signIn } from "./support/session";

const HOLD_MS = 500;

let browser: Browser;
let page: Page;
const errors: string[] = [];

// The seed has an entry without a sphere on weekdays only, and other files may leave theirs (#711)
const db = postgres(process.env.DATABASE_URL ?? "", { max: 1, onnotice: () => {} });
const LOOSE = "e2e-groups-no-sphere";
const clear = () => db`delete from ursa.tasks where id = ${LOOSE}`;

beforeAll(async () => {
  await clear();
  await db`insert into ursa.tasks (id, title, date, day_part)
    values (${LOOSE}, 'Dummy letter without a sphere', ${today()}, 'any')`;
  browser = await webkit.launch();
  page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
    deviceScaleFactor: 2,
    reducedMotion: "no-preference",
  });
  page.on("pageerror", (e) => errors.push(e.message));

  await signIn(page);
  await page.locator('[data-slot="parts"]').waitFor();
}, 60_000);

afterAll(async () => {
  await browser?.close();
  await clear();
  await db.end();
});

test("grouping row: spheres, projects, Now and Later", async () => {
  await setMode(page, copy.today.groupModes.spheres);
  expect(await page.locator('[data-slot="parts"]').getAttribute("data-mode")).toBe("spheres");
  expect(
    await page.getByRole("heading", { name: new RegExp(`^${copy.today.noSphere}`, "i") }).count(),
  ).toBe(1);
  expect(
    await page
      .getByRole("heading", {
        name: new RegExp(`^(${copy.seed.spheres.health}|${copy.seed.spheres.home})`, "i"),
      })
      .count(),
  ).toBeGreaterThan(0);

  await setMode(page, copy.today.groupModes.projects);
  expect(await page.locator('[data-slot="parts"]').getAttribute("data-mode")).toBe("projects");
  expect(
    await page.getByRole("heading", { name: new RegExp(`^${copy.today.noProject}`, "i") }).count(),
  ).toBe(1);

  await setMode(page, copy.today.groupModes.now);
  expect(await page.locator('[data-slot="parts"]').getAttribute("data-mode")).toBe("now");
  expect(
    await page.getByRole("heading", { name: new RegExp(`^${copy.today.nowHeading}`, "i") }).count(),
  ).toBe(1);
  expect(
    await page
      .getByRole("heading", { name: new RegExp(`^${copy.today.laterHeading}`, "i") })
      .count(),
  ).toBe(1);
  expect(await page.getByText(copy.today.nowEmptyHint).count()).toBe(1);

  // "Now" is the card of the theme, 8 px wider than the list on each side; "Later" stays flat
  const look = (key: string) =>
    page.locator(`[data-slot="part"][data-g="${key}"]`).evaluate((el) => {
      const s = getComputedStyle(el);
      const box = el.getBoundingClientRect();
      return {
        bg: s.backgroundColor,
        shadow: s.boxShadow,
        border: s.borderTopWidth,
        x: box.x,
        width: box.width,
      };
    });
  const now = await look("now");
  expect(now.x).toBe(12);
  expect(now.width).toBe(366);
  // A card of Frosted Light has no frame: its light top line lies on the very edge (#678)
  expect(now.border).toBe("0px");
  expect(now.shadow).toContain("inset");
  const later = await look("later");
  expect(later.x).toBe(20);
  expect(later.bg).toBe("rgba(0, 0, 0, 0)");
  expect(later.shadow).toBe("none");

  // No day total under the list: time spent lives in the day-summary pull-down (#505)
  expect(await page.locator('[data-slot="total"]').count()).toBe(0);

  await setMode(page, copy.today.groupModes.parts);
  expect(await page.locator('[data-slot="parts"]').getAttribute("data-mode")).toBe("parts");

  // Outside Now / Later the groups are flat: headings and air keep them apart
  const looks = await page
    .locator('[data-slot="part"][data-g]')
    .evaluateAll((els) => els.map((el) => getComputedStyle(el)).map((c) => c.backgroundColor));
  expect(looks.length).toBeGreaterThan(1);
  expect(new Set(looks)).toEqual(new Set(["rgba(0, 0, 0, 0)"]));
}, 45_000);

test("a part of the day without rows appears only while a row is dragged (owner, 24 Dec)", async () => {
  await setMode(page, copy.today.groupModes.parts);
  const empty = page.locator('[data-slot="part"][data-empty]');
  const row = page.locator('[data-slot="twrap"]').filter({ hasText: copy.seed.tasks.callFriend });
  const parts = page.locator('[data-slot="part"]');
  expect(await parts.count()).toBe(4);
  expect(await empty.count()).toBeLessThan(4);
  for (const part of await empty.all()) expect(await part.isVisible()).toBe(false);

  const box = (await row.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(HOLD_MS);
  await page.locator('[data-slot="twrap"].is-drag').waitFor();
  for (const part of await empty.all()) expect(await part.isVisible()).toBe(true);
  // The row stays under the pointer although the parts above it opened
  const held = (await row.boundingBox())!;
  expect(Math.abs(held.y - box.y)).toBeLessThan(6);
  await page.mouse.up();
  await page.locator('[data-slot="twrap"].is-drag').waitFor({ state: "detached" });
}, 45_000);

test("mouse drag from Later to Now persists", async () => {
  await setMode(page, copy.today.groupModes.now);

  const later = page.locator('[data-slot="part"][data-g="later"]');
  const now = page.locator('[data-slot="part"][data-g="now"]');
  const card = later
    .locator('[data-slot="twrap"]')
    .filter({ hasText: copy.seed.tasks.waterSeedlings });
  expect(await card.count()).toBe(1);
  expect(await now.locator('[data-slot="twrap"]').count()).toBe(0);

  const box = await card.boundingBox();
  const target = await now.boundingBox();
  expect(box && target).toBeTruthy();

  const x = box!.x + box!.width / 2;
  const y0 = box!.y + box!.height / 2;
  const y1 = target!.y + Math.min(48, target!.height / 2);

  await page.mouse.move(x, y0);
  await page.mouse.down();
  await page.waitForTimeout(HOLD_MS);
  await page.waitForFunction(
    () => document.querySelector('[data-slot="twrap"].is-drag') != null,
    undefined,
    { timeout: 3000 },
  );
  for (let i = 1; i <= 10; i++) {
    await page.mouse.move(x, y0 + ((y1 - y0) * i) / 10);
    await page.waitForTimeout(30);
  }
  await page.mouse.up();

  await page.waitForFunction(
    (title) => {
      const n = document.querySelector('[data-slot="part"][data-g="now"]');
      return !!n?.textContent?.includes(title);
    },
    copy.seed.tasks.waterSeedlings,
    { timeout: 8000 },
  );

  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(800);
  await page.reload();
  await page.waitForLoadState("networkidle");
  await page.locator('[data-slot="parts"]').waitFor();
  // "now" mode for today persists — task is in "Now"
  await setMode(page, copy.today.groupModes.now);
  expect(
    await page
      .locator('[data-slot="part"][data-g="now"]')
      .getByText(copy.seed.tasks.waterSeedlings)
      .count(),
  ).toBe(1);

  // A tap on the grip takes it out, another one puts it back
  const row = page
    .locator('[data-slot="twrap"]')
    .filter({ hasText: copy.seed.tasks.waterSeedlings });
  await row.getByRole("button", { name: copy.today.outOfNow }).click();
  await later.filter({ hasText: copy.seed.tasks.waterSeedlings }).waitFor();
  await row.getByRole("button", { name: copy.today.toNow }).click();
  await now.filter({ hasText: copy.seed.tasks.waterSeedlings }).waitFor();

  // The same choice stands in the row as a word in Projects and Spheres
  await setMode(page, copy.today.groupModes.projects);
  const inNow = row.getByRole("button", { name: copy.today.inNow, exact: true });
  await inNow.click();
  await row.getByRole("button", { name: copy.today.addNow, exact: true }).waitFor();

  // Restore day parts: otherwise subsequent e2e tests (today-tasks) see "Now/Later" from settings
  await setMode(page, copy.today.groupModes.parts);
  expect(await page.locator('[data-slot="parts"]').getAttribute("data-mode")).toBe("parts");
}, 60_000);

test("no page errors", () => {
  expect(errors).toEqual([]);
});
