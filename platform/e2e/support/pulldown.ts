// Shared helpers for the summary panel of Today, Projects and Spheres (components/shell/pulldown.tsx).
import type { Page } from "playwright";

/** The panel stands at one of its ends: over the list (closed) or below the summary (open). */
export async function waitPanel(page: Page, open: boolean): Promise<void> {
  await page.waitForFunction((open) => {
    const main = document.querySelector("[data-main]");
    const grip = main?.querySelector('[data-slot="summary-grip"]');
    const panel = main?.querySelector<HTMLElement>('[data-slot="panel"]');
    return (
      !!panel &&
      !main!.hasAttribute("data-moving") &&
      grip?.getAttribute("aria-expanded") === String(open) &&
      (panel.style.transform !== "") === open
    );
  }, open);
}

/** How far the panel has moved down from its closed place, in pixels. */
export const pulledBy = (page: Page): Promise<number> =>
  page
    .locator('[data-main] [data-slot="panel"]')
    .evaluate((el) => new DOMMatrixReadOnly(getComputedStyle(el).transform).m42);

/** Closed panel and nothing remembered on the device. */
export async function closePanel(page: Page): Promise<void> {
  const grip = page.locator('[data-slot="summary-grip"]');
  if ((await grip.getAttribute("aria-expanded")) === "true") await grip.click();
  await waitPanel(page, false);
}
