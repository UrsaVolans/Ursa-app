// Today visual layer of the Wave 1 themes (#538): sky artwork per theme, day strip with the
// weekday above the number, and the day-summary time dial. WebKit, iPhone 390 width.
import { afterAll, beforeAll, expect, test } from "bun:test";
import { type Page } from "playwright";
import { redChannel } from "./support/pixels";
import { copy } from "./support/copy";
import { type AppSession, openApp, E2E_URL, pickTheme } from "./support/session";

let session: AppSession;
let page: Page;

beforeAll(async () => {
  session = await openApp();
  page = session.page;
}, 60_000);

afterAll(async () => {
  await session?.close();
});

/** Which artwork layers are displayed in the current theme. */
async function shownArt() {
  return page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>('[data-slot="sky-art"] > [data-art]')]
      .filter((el) => getComputedStyle(el).display !== "none")
      .map((el) => el.dataset.art),
  );
}

test("Frosted Light shows the treeline; the art never takes taps", async () => {
  expect(await shownArt()).toEqual(["treeline"]);
  const pe = await page
    .locator('[data-slot="sky-art"]')
    .evaluate((el) => getComputedStyle(el).pointerEvents);
  expect(pe).toBe("none");
});

test("Frosted landscape: trees stand on the waterline, the lake continues below (#555)", async () => {
  const at = await page.evaluate(() => {
    const land = document.querySelector<HTMLElement>('[data-slot="landscape"]')!;
    const trees = document.querySelector<HTMLElement>('[data-art="treeline"]')!;
    const cs = getComputedStyle(land);
    const unit = land.getBoundingClientRect().width / 390;
    return {
      display: cs.display,
      image: cs.backgroundImage,
      height: land.getBoundingClientRect().height,
      waterline: parseFloat(cs.backgroundPositionY) + 487 * unit,
      treesEnd: trees.getBoundingClientRect().bottom,
    };
  });
  expect(at.display).toBe("block");
  expect(at.image).toContain("frosted-landscape.webp");
  expect(at.height).toBe(844);
  expect(Math.abs(at.treesEnd - at.waterline)).toBeLessThan(1);
});

test("the landscape stays still while the calendar slides in (#555)", async () => {
  const box = () =>
    page.locator('[data-slot="landscape"]').evaluate((el) => {
      const { left, top, width, height } = el.getBoundingClientRect();
      return { left, top, width, height };
    });
  const before = await box();
  await page.locator('[data-slot="sky"] button[aria-expanded]').first().click();
  await page.locator('[data-slot="today-screen"][data-cal="open"]').waitFor({ state: "attached" });
  expect(await box()).toEqual(before);
  await page.reload();
  await page.waitForLoadState("networkidle");
});

/** Fingerprint of what a canvas shows right now. */
const drawn = (slot: string, on: Page = page) =>
  on.locator(`[data-slot="${slot}"]`).evaluate((el) => {
    const c = el as HTMLCanvasElement;
    const d = c.getContext("2d")!.getImageData(0, 0, c.width, c.height).data;
    let sum = 0;
    for (let i = 0; i < d.length; i += 4) sum = (sum * 31 + d[i + 3]! * (i + 1)) % 1e9;
    return sum;
  });
const ready = async (on: Page = page) => {
  for (const slot of ["sky-aurora", "sky-plants", "sky-lights", "sky-front"])
    await on.locator(`[data-slot="${slot}"][data-ready]`).waitFor({ state: "attached" });
};

test("aurora, plants and lights are separate layers; they rest under a sheet (#558)", async () => {
  await ready();
  const aurora = await drawn("sky-aurora");
  const lights = await drawn("sky-lights");
  expect(await drawn("sky-plants")).toBeGreaterThan(0);
  await page.waitForTimeout(600);
  expect(await drawn("sky-aurora")).not.toBe(aurora);
  expect(await drawn("sky-lights")).not.toBe(lights);

  await page.locator('[data-slot="inbox-btn"]').click();
  await page.locator('[data-slot="sheet"]').waitFor();
  await page.waitForTimeout(200);
  const covered = await drawn("sky-aurora");
  await page.waitForTimeout(500);
  expect(await drawn("sky-aurora")).toBe(covered);
  await page.reload();
  await page.waitForLoadState("networkidle");
});

test("reduced motion keeps one still frame of the landscape (#558)", async () => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.reload();
  await ready();
  const still = [await drawn("sky-aurora"), await drawn("sky-plants"), await drawn("sky-lights")];
  await page.waitForTimeout(500);
  expect([await drawn("sky-aurora"), await drawn("sky-plants"), await drawn("sky-lights")]).toEqual(
    still,
  );
  await page.emulateMedia({ reducedMotion: null });
  await page.reload();
  await page.waitForLoadState("networkidle");
});

/** Slots of the picture in the order they are painted: later ones lie on top. */
const painted = (names: string[]) =>
  page.evaluate((slots) => {
    const depth = (el: Element) => {
      let z = 0;
      for (let at: Element | null = el; at; at = at.parentElement)
        z = Number.parseInt(getComputedStyle(at).zIndex, 10) || z;
      return z;
    };
    return slots
      .map((name) => ({ name, el: document.querySelector(`[data-slot="${name}"]`) }))
      .filter((s): s is { name: string; el: Element } => s.el !== null)
      .sort(
        (a, b) =>
          depth(a.el) - depth(b.el) ||
          (a.el.compareDocumentPosition(b.el) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1),
      )
      .map((s) => s.name);
  }, names);

test("Frosted layers of Today: light over the landscape, the nearest stem before the glass (#678)", async () => {
  const sky = [
    "sky-front",
    "cloud-shadow",
    "window-light",
    "sky-plants",
    "sky-lights",
    "sky-aurora",
  ];
  expect(await painted(sky)).toEqual([...sky].reverse());
  const glass = ["glass-front", "glass-edge", "glass-body", "glass-near", "glass-far"];
  expect(await painted(glass)).toEqual([...glass].reverse());
});

/** Where the brightest point of the bent edge stands, 0-1 of the width; null while nothing is drawn. */
const edgeLight = () =>
  page.locator('[data-slot="glass-edge"]').evaluate((el) => {
    const canvas = el as HTMLCanvasElement;
    const row = canvas.getContext("2d")!.getImageData(0, 0, canvas.width, 1).data;
    let best = 0;
    // Several adjacent pixels can saturate to white. Measure their centre.
    let sum = 0;
    let count = 0;
    for (let i = 0; i < row.length; i += 4) {
      const light = row[i + 3]! ? row[i]! + row[i + 1]! + row[i + 2]! : 0;
      if (light > best) [best, sum, count] = [light, 0, 0];
      if (light && light === best) {
        sum += i / row.length;
        count++;
      }
    }
    return count ? sum / count : null;
  });

test("the list reflection stays at the shore and the summary mask follows both corners (#725)", async () => {
  for (const [path, y] of [
    ["/projects", 128],
    ["/spheres", 113],
  ] as const) {
    await page.goto(E2E_URL + path);
    await page.waitForLoadState("networkidle");
    const reflection = page.locator('[data-slot="lake-reflection"]');
    expect((await reflection.boundingBox())?.y).toBe(y);
    expect(await reflection.evaluate((e) => getComputedStyle(e).backgroundImage)).toContain(
      "reflection-" + path.slice(1) + ".webp",
    );
    const handle = page.locator('[data-slot="summary-grip"]');
    await handle.click();
    await page.waitForFunction(
      () =>
        document.querySelector('[data-slot="summary-grip"]')?.getAttribute("aria-expanded") ===
          "true" && !document.querySelector("[data-moving]"),
    );
    expect((await reflection.boundingBox())?.y).toBe(y);
    const mask = await page
      .locator('[data-slot="summary-box"]')
      .evaluate((e) => getComputedStyle(e).maskImage);
    expect(mask.match(/radial-gradient/g)?.length).toBe(2);
    // Mark the veil, keeping its actual bounds, mask and stacking order.
    const marker = await page.addStyleTag({
      content: '[data-slot="sky-air"] {--pd-veil:red;--sph-veil:red}',
    });
    try {
      const panel = (await page.locator('[data-slot="panel"]').boundingBox())!;
      const row = await redChannel(page, {
        x: Math.round(panel.x),
        y: Math.round(panel.y) + 5,
        width: Math.round(panel.width),
        height: 1,
      });
      expect(row[2]!).toBeGreaterThan(165);
      expect(row.at(-3)!).toBeGreaterThan(165);
      expect(row[45]!).toBeLessThan(165);
      expect(row.at(-46)!).toBeLessThan(165);
    } finally {
      await marker.evaluate((el) => el.parentNode?.removeChild(el));
    }
    await handle.click();
  }
}, 45000);

test("the edge of the glass bends the lake and shines at the source of light of its screen (#701)", async () => {
  for (const [path, from, to] of [
    ["/projects", 0.35, 0.7],
    ["/spheres", 0.35, 0.7],
    ["/", 0.6, 0.95],
  ] as const) {
    await page.goto(E2E_URL + path);
    await page.waitForLoadState("networkidle");
    let at: number | null = null;
    for (let i = 0; i < 50 && at === null; i++) {
      at = await edgeLight();
      if (at === null) await page.waitForTimeout(100);
    }
    expect(at).toBeGreaterThan(from);
    expect(at).toBeLessThan(to);
  }
});

test("Today grain is attenuated over the whole view (#730)", async () => {
  const today = page.locator('[data-main="today"]');
  expect(await today.evaluate((el) => getComputedStyle(el, "::after").opacity)).toBe("0.28");
  expect(
    await page
      .locator('[data-slot="landscape"]')
      .evaluate((el) => getComputedStyle(el, "::before").filter),
  ).toBe("blur(4px)");
  // Put a uniform swatch immediately under the real grain, independent of the day's tasks.
  const swatch = await page.addStyleTag({
    content:
      '[data-main="today"]::before {content:"";position:absolute;inset:0;background:gray;z-index:6}',
  });
  try {
    const contrast = async () => {
      const values = await redChannel(page, { x: 40, y: 310, width: 120, height: 60 });
      const mean = values.reduce((sum, v) => sum + v, 0) / values.length;
      return values.reduce((sum, v) => sum + Math.abs(v - mean), 0) / values.length;
    };
    const quiet = await contrast();
    const full = await page.addStyleTag({
      content: '[data-main="today"]::after {opacity:1!important}',
    });
    try {
      expect(quiet).toBeGreaterThan(0);
      expect(quiet).toBeLessThan((await contrast()) * 0.5);
    } finally {
      await full.evaluate((el) => el.parentNode?.removeChild(el));
    }
  } finally {
    await swatch.evaluate((el) => el.parentNode?.removeChild(el));
  }
});

test("no shade lies under the day strip (owner, 26 Dec, #701)", async () => {
  const layers = await page
    .locator('[data-slot="sky-air"] > div')
    .evaluate((el) => [
      getComputedStyle(el, "::before").content,
      getComputedStyle(el, "::after").content,
    ]);
  expect(layers).toEqual(["none", "none"]);
  expect(
    await page.locator('[data-slot="days"]').evaluate((el) => getComputedStyle(el).backgroundImage),
  ).toBe("none");
});

test("the light of the window and the cloud shadow belong to Today only (#678)", async () => {
  for (const path of ["/projects", "/spheres", "/menu", "/habits"]) {
    await page.goto(E2E_URL + path);
    await page.waitForLoadState("networkidle");
    for (const slot of ["window-light", "cloud-shadow"])
      expect(await page.locator(`[data-slot="${slot}"]`).count()).toBe(0);
  }
  await page.goto(E2E_URL + "/");
  await page.waitForLoadState("networkidle");
  expect(await page.locator('[data-slot="window-light"]').isVisible()).toBe(true);
});

test("day strip puts the weekday above the number", async () => {
  const order = await page.locator('[data-slot="sky"] .day.today').evaluate((el) => {
    const b = el.querySelector("b")!.getBoundingClientRect();
    const small = el.querySelector("small")!.getBoundingClientRect();
    return { numberTop: b.top, weekdayTop: small.top };
  });
  expect(order.weekdayTop).toBeLessThan(order.numberTop);
});

test("day summary: a bar of light in Frosted Light, one row per sphere", async () => {
  const sum = page.locator('[data-slot="day-summary"]');
  await sum.waitFor({ state: "attached" });
  expect(await sum.locator('[data-slot="dial"]').isVisible()).toBe(false);
  const parts = await sum.locator('[data-slot="sum-light"] i:not([data-empty])').count();
  const rows = await sum.locator('[data-slot="sphere-time"]').count();
  expect(rows).toBe(parts > 3 ? 2 : parts);
  expect(await sum.locator('[data-ring="arc"]').count()).toBe(parts);
});

test("Celestial Atlas shows the Bear over the night coast instead", async () => {
  await pickTheme(page, copy.settings.themeAtlas);
  await page.goto(E2E_URL + "/");
  await page.waitForLoadState("networkidle");
  expect(await shownArt()).toEqual(["chart"]);
  for (const art of ["bear", "coast"])
    expect(await page.locator(`[data-slot="sky-art"] [data-art="${art}"]`).isVisible()).toBe(true);
  for (const slot of [
    "landscape",
    "sky-plants",
    "sky-lights",
    "sky-front",
    "window-light",
    "glass-edge",
  ])
    expect(await page.locator(`[data-slot="${slot}"]`).isVisible()).toBe(false);
  // Engraved lines lie on the grain of the paper, the grain lies on the paper (#678)
  for (const [path, name] of [
    ["/", "today"],
    ["/projects", "projects"],
    ["/spheres", "spheres"],
  ]) {
    await page.goto(E2E_URL + path);
    await page.waitForLoadState("networkidle");
    const layers = await page
      .locator('[data-main] > [data-slot="panel"]')
      .evaluate((el) => getComputedStyle(el).backgroundImage);
    const order = [`atlas-lines-${name}.svg`, "/art/grain.png", "linear-gradient"].map((layer) =>
      layers.indexOf(layer),
    );
    expect(order[0]).toBeGreaterThanOrEqual(0);
    expect(order).toEqual([...order].sort((a, b) => a - b));
  }
  await pickTheme(page, copy.settings.themeFrosted);
  await page.goto(E2E_URL + "/");
  await page.waitForLoadState("networkidle");
  expect(await shownArt()).toEqual(["treeline"]);
});
