// Micro-interactions (#534): sliding segmented thumb, flick-to-dismiss sheet, press glint,
// and instant changes under reduced motion. WebKit, iPhone 390 width.
import { afterAll, beforeAll, expect, test } from "bun:test";
import { type Page } from "playwright";
import { copy } from "./support/copy";
import { type AppSession, openApp } from "./support/session";

let session: AppSession;
let page: Page;

beforeAll(async () => {
  session = await openApp();
  page = session.page;
}, 60_000);

afterAll(async () => {
  await session?.close();
});

/** Bug / Idea switch of the feedback sheet: a segmented control with a sliding thumb. */
const kindSwitch = () => page.locator('[data-slot="sheet"] [data-slot="segmented"]');
/** Opens that sheet from its Menu tile. Nothing is ever sent from here. */
async function openKindSwitch(on: Page) {
  await on
    .getByRole("navigation", { name: copy.nav.label })
    .getByRole("link", { name: copy.nav.menu })
    .click();
  await on.locator('[data-menu-tile="feedback"]').click();
  await on.locator('[data-slot="sheet"] [data-slot="segmented"]').waitFor();
}
const openSheet = () => page.locator('[data-slot="sheet"][data-state="open"]');

/** Thumb offset and the selected button offset inside the switch. */
async function thumbAndPressed() {
  return kindSwitch().evaluate((el) => {
    const thumb = el.querySelector<HTMLElement>('[data-slot="seg-thumb"]');
    const on = el.querySelector<HTMLElement>('button[aria-pressed="true"]')!;
    return {
      thumbX: thumb ? new DOMMatrix(getComputedStyle(thumb).transform).m41 : null,
      thumbW: thumb?.getBoundingClientRect().width ?? null,
      onX: on.offsetLeft,
      onW: on.getBoundingClientRect().width,
      onBg: getComputedStyle(on).backgroundColor,
    };
  });
}

test("segmented thumb slides under the selected option and carries the fill", async () => {
  await openKindSwitch(page);
  expect(await kindSwitch().getAttribute("data-thumb")).toBe("");
  await kindSwitch().getByRole("button").last().click();
  // Wait for the spring to settle on the new option
  await page.waitForFunction(() => {
    const el = document.querySelector('[data-slot="seg-thumb"]');
    return el && el.getAnimations().length === 0;
  });
  const look = await thumbAndPressed();
  expect(Math.abs(look.thumbX! - look.onX)).toBeLessThan(1);
  expect(Math.abs(look.thumbW! - look.onW)).toBeLessThan(1);
  expect(look.onBg).toBe("rgba(0, 0, 0, 0)");
  await page.keyboard.press("Escape");
  await openSheet().waitFor({ state: "detached" });
}, 30_000);

/** Drag the open sheet's handle down by `dy` in `steps`, pausing `pause` ms between steps. */
async function dragHandle(dy: number, steps: number, pause: number) {
  const box = (await openSheet().locator("[data-grab]").first().boundingBox())!;
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  for (let i = 1; i <= steps; i++) {
    await page.mouse.move(x, y + (dy * i) / steps);
    if (pause) await page.waitForTimeout(pause);
  }
  await page.mouse.up();
}

test("a slow short drag springs back; a fast flick of the same length dismisses", async () => {
  const launch = page.getByRole("button", { name: copy.nav.quickAddButton });
  await launch.click();
  await openSheet().waitFor();
  await page.waitForTimeout(400);

  await dragHandle(70, 7, 70);
  await page.waitForTimeout(450);
  expect(await openSheet().count()).toBe(1);

  await dragHandle(70, 3, 0);
  await page.locator('[data-slot="sheet"]').waitFor({ state: "detached" });
}, 30_000);

test("primary button glints once on press and clears afterwards", async () => {
  await page.getByRole("button", { name: copy.nav.quickAddButton }).click();
  await openSheet().waitFor();
  await openSheet().locator("textarea, input[type=text]").first().fill("Fictitious glint check");
  const primary = openSheet().locator('[data-slot="button"][data-variant="primary"]');
  expect(await primary.count()).toBe(1);
  await primary.dispatchEvent("pointerdown");
  expect(await primary.getAttribute("data-glint")).toBe("");
  await page.waitForFunction(
    () => !document.querySelector('[data-slot="button"][data-glint]'),
    undefined,
    { timeout: 3000 },
  );
  await page.keyboard.press("Escape");
  await page.locator('[data-slot="sheet"]').waitFor({ state: "detached" });
}, 30_000);

test("reduced motion: thumb and switches change instantly", async () => {
  const calm = await openApp({ reducedMotion: "reduce" });
  try {
    await openKindSwitch(calm.page);
    await calm.page.locator('[data-slot="seg-thumb"]').first().waitFor();
    const durations = await calm.page.evaluate(() => {
      const thumb = document.querySelector('[data-slot="seg-thumb"]')!;
      return getComputedStyle(thumb).transitionDuration;
    });
    expect(durations.split(",").every((d) => parseFloat(d) === 0)).toBe(true);
  } finally {
    await calm.close();
  }
}, 60_000);
