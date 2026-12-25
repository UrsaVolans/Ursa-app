// P5.14 / #202: Feedback ("Idea or bug") sheet, opened from its Menu tile (#494). WebKit, iPhone 390 width.
// GitHub submission is not exercised here: test DB has no token and external requests are disallowed.
import { afterAll, beforeAll, expect, test } from "bun:test";
import { type Page } from "playwright";
import { copy } from "./support/copy";
import { type AppSession, openApp } from "./support/session";

const TEST_TITLE = "Fictitious test idea";
const TEST_DETAILS = "Detailed description without personal data";

let session: AppSession;
let page: Page;
let errors: string[];

beforeAll(async () => {
  session = await openApp();
  page = session.page;
  errors = session.errors;
}, 60_000);

afterAll(async () => {
  await session?.close();
});

test("Idea or bug tile in Menu opens sheet; inputs and toggle match prototype", async () => {
  await page
    .getByRole("navigation", { name: copy.nav.label })
    .getByRole("link", { name: copy.nav.menu })
    .click();
  await page.waitForURL(/\/menu$/);
  const launch = page.locator('[data-menu-tile="feedback"]');
  await launch.waitFor();

  await launch.click();
  await page.getByRole("heading", { level: 3, name: copy.feedback.title }).waitFor();

  const bug = page.getByRole("button", { name: copy.feedback.bug });
  const idea = page.getByRole("button", { name: copy.feedback.idea });
  expect(await bug.getAttribute("aria-pressed")).toBe("true");
  await idea.click();
  expect(await idea.getAttribute("aria-pressed")).toBe("true");
  expect(await bug.getAttribute("aria-pressed")).toBe("false");

  const title = page.getByLabel(copy.feedback.shortLabel);
  const text = page.getByLabel(copy.feedback.detailsLabel);
  expect(await title.getAttribute("maxlength")).toBe("120");
  expect(await text.getAttribute("maxlength")).toBe("4000");
  expect(await title.evaluate((el) => getComputedStyle(el).fontSize)).toBe("16px");
  // The header holds "Cancel" and "Send"; with an empty title nothing can be sent
  const send = page.getByRole("button", { name: copy.feedback.send, exact: true });
  const cancel = page.getByRole("button", { name: copy.common.cancel, exact: true });
  expect(await send.isDisabled()).toBe(true);

  await title.fill(TEST_TITLE);
  await text.fill(TEST_DETAILS);
  await cancel.click();

  // Sheet closed, yet text is preserved
  await launch.click();
  await page.getByRole("heading", { level: 3, name: copy.feedback.title }).waitFor();
  expect(await title.inputValue()).toBe(TEST_TITLE);
  expect(await text.inputValue()).toBe(TEST_DETAILS);

  // A failed send keeps the sheet with its text and says so without a code
  await page.route("**/_serverFn/**", (route) => route.abort());
  await send.click();
  await page.getByText(copy.states.notSent).waitFor();
  expect(await title.inputValue()).toBe(TEST_TITLE);
  expect(await page.getByText(copy.states.errorCodePattern).count()).toBe(0);
  await page.unroute("**/_serverFn/**");

  await cancel.click();
  expect(errors).toEqual([]);
}, 45_000);
