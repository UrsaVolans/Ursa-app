// Micro-interactions (#534): sliding segmented thumb, press glint, instant changes under reduced motion;
// movement of a sheet (#723): flick, catch while it comes in, backdrop on the way. WebKit, iPhone 390 width.
import { afterAll, beforeAll, expect, test } from "bun:test";
import { type Page } from "playwright";
import { copy } from "./support/copy";
import { type AppSession, newHabit, openApp } from "./support/session";

let session: AppSession;
let page: Page;

beforeAll(async () => {
  session = await openApp();
  page = session.page;
}, 60_000);

afterAll(async () => {
  await session?.close();
});

/** "Track" of a new habit: a segmented control with a sliding thumb. The habit is never saved. */
const kindSwitch = () => page.locator('[data-slot="sheet"] [data-slot="segmented"]').first();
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
  await newHabit(page);
  expect(await kindSwitch().getAttribute("data-thumb")).toBe("");
  await kindSwitch().getByRole("button").last().click();
  // Wait for the spring to settle on the new option
  await page.waitForFunction(() => {
    const el = document.querySelector('[data-slot="sheet"] [data-slot="seg-thumb"]');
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
  await stands();

  await dragHandle(70, 7, 70);
  await page.waitForTimeout(450);
  expect(await openSheet().count()).toBe(1);

  await dragHandle(70, 3, 0);
  await page.locator('[data-slot="sheet"]').waitFor({ state: "detached" });
}, 30_000);

/** Touches on the handle of the sheet, in one page task per step: [offset in px, pause after it in ms]. */
async function touchHandle(steps: [number, number][], lift = true) {
  return page.evaluate(
    async ({ steps, lift }) => {
      const sheet = document.querySelector<HTMLElement>('[data-slot="sheet"]')!;
      const target = sheet.querySelector<HTMLElement>("[data-grab]")!;
      const y0 = target.getBoundingClientRect().top;
      const fire = (type: string, y: number) => {
        const t = { identifier: 1, target, clientX: 195, clientY: y };
        const e = new Event(type, { bubbles: true, cancelable: true });
        Object.defineProperty(e, "touches", { value: type === "touchend" ? [] : [t] });
        target.dispatchEvent(e);
      };
      fire("touchstart", y0);
      let y = y0;
      for (const [dy, pause] of steps) {
        y = y0 + dy;
        fire("touchmove", y);
        await new Promise((r) => setTimeout(r, pause));
      }
      const seen = {
        top: sheet.getBoundingClientRect().top,
        moving: sheet.getAnimations().length,
        light: Number(getComputedStyle(sheet.previousElementSibling!).opacity),
      };
      if (lift) fire("touchend", y);
      return seen;
    },
    { steps, lift },
  );
}
const stands = () =>
  page.waitForFunction(() => {
    const el = document.querySelector<HTMLElement>('[data-slot="sheet"]');
    return el && el.getAnimations().length === 0 && el.style.transform === "";
  });

test("a sheet is caught while it comes in and goes on from there (#723)", async () => {
  await page.getByRole("button", { name: copy.nav.quickAddButton }).click();
  await openSheet().waitFor({ state: "attached" });
  const caught = await touchHandle([
    [8, 20],
    [10, 150],
  ]);
  // Without a finger it would have arrived by now
  expect(caught.moving).toBe(0);
  await stands();
  const home = (await openSheet().boundingBox())!.y;
  expect(caught.top).toBeGreaterThan(home + 2);
}, 30_000);

test("the backdrop lightens under the finger; a flick back up keeps the sheet (#723)", async () => {
  const pulled = await touchHandle([
    [10, 20],
    [90, 20],
    [180, 100],
    [170, 16],
    [150, 16],
    [130, 0],
  ]);
  expect(pulled.light).toBeLessThan(0.9);
  expect(pulled.light).toBeGreaterThan(0.2);
  await stands();
  expect(await openSheet().count()).toBe(1);
}, 30_000);

test("pulled up, a sheet stretches a little and stays on the bottom edge (#723)", async () => {
  const home = (await openSheet().boundingBox())!;
  await touchHandle(
    [
      [-10, 0],
      [-60, 0],
      [-300, 30],
    ],
    false,
  );
  const box = (await openSheet().boundingBox())!;
  expect(home.y - box.y).toBeGreaterThan(8);
  expect(home.y - box.y).toBeLessThan(32);
  expect(box.y + box.height).toBeCloseTo(home.y + home.height, 0);
  await openSheet().dispatchEvent("touchend");
  await stands();
}, 30_000);

test("a fast pull that stopped before the finger was lifted is not a flick (#723)", async () => {
  await touchHandle([
    [10, 10],
    [80, 150],
  ]);
  await stands();
  expect(await openSheet().count()).toBe(1);
  await page.keyboard.press("Escape");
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
    await newHabit(calm.page);
    await calm.page.locator('[data-slot="sheet"] [data-slot="seg-thumb"]').first().waitFor();
    const durations = await calm.page.evaluate(() => {
      const thumb = document.querySelector('[data-slot="sheet"] [data-slot="seg-thumb"]')!;
      return getComputedStyle(thumb).transitionDuration;
    });
    expect(durations.split(",").every((d) => parseFloat(d) === 0)).toBe(true);
  } finally {
    await calm.close();
  }
}, 60_000);
