// Shared WebKit launch and sign-in helpers for end-to-end screen tests.
import {
  type Browser,
  type BrowserContext,
  type BrowserContextOptions,
  type Locator,
  type Page,
  webkit,
} from "playwright";
import { copy } from "./copy";

export const E2E_URL = process.env.E2E_URL ?? "http://127.0.0.1:3000";
export const E2E_PASSWORD = process.env.URSA_PASSWORD ?? "";

export const DEFAULT_VIEWPORT = { width: 390, height: 844 } as const;

export type SignInOptions = {
  baseUrl?: string;
  password?: string;
  waitForPath?: string;
};

export type OpenAppOptions = BrowserContextOptions &
  SignInOptions & {
    onPageError?: (message: string) => void;
    /** Optional selector to wait for once sign-in lands on the target page. */
    waitForSelector?: string;
  };

export type AppSession = {
  browser: Browser;
  context: BrowserContext;
  page: Page;
  errors: string[];
  close: () => Promise<void>;
};

/** Fills the login form using `copy.login` and clicks submit. */
export async function submitLoginForm(page: Page, password: string = E2E_PASSWORD): Promise<void> {
  await page.getByPlaceholder(copy.login.passwordPlaceholder).fill(password);
  await page.getByRole("button", { name: copy.login.submit }).click();
}

/**
 * Navigates to `waitForPath` (default `"/"`), signs in when redirected to `/login`,
 * and waits for the landing route to finish loading.
 */
export async function signIn(page: Page, options: SignInOptions = {}): Promise<void> {
  const baseUrl = options.baseUrl ?? E2E_URL;
  const password = options.password ?? E2E_PASSWORD;
  const waitForPath = options.waitForPath ?? "/";

  if (!page.url().includes("/login")) {
    await page.goto(baseUrl + waitForPath);
    await page.waitForLoadState("networkidle");
  }
  if (page.url().includes("/login")) {
    await submitLoginForm(page, password);
    await page.waitForURL(baseUrl + waitForPath);
    await page.waitForLoadState("networkidle");
  }
}

/**
 * Launches WebKit at iPhone 390x844 (overridable via context options), attaches a
 * `pageerror` collector, signs in, and returns `{ browser, context, page, errors, close }`.
 */
export async function openApp(options: OpenAppOptions = {}): Promise<AppSession> {
  const { baseUrl, password, waitForPath, onPageError, waitForSelector, ...contextOptions } =
    options;
  const browser = await webkit.launch();
  const context = await browser.newContext({
    viewport: DEFAULT_VIEWPORT,
    ...contextOptions,
  });
  const page = await context.newPage();
  const errors: string[] = [];
  page.on("pageerror", (error) => {
    errors.push(error.message);
    onPageError?.(error.message);
  });

  try {
    await signIn(page, { baseUrl, password, waitForPath });
    if (waitForSelector) {
      await page.locator(waitForSelector).waitFor();
    }
  } catch (error) {
    await browser.close();
    throw error;
  }

  return {
    browser,
    context,
    page,
    errors,
    close: () => browser.close(),
  };
}

/**
 * Computed color of a design token in the active theme (#532), so screen tests follow
 * tokens.css instead of hard-coding one theme's numbers. `prop` picks how the token is applied.
 */
export async function tokenColor(
  page: Page,
  token: string,
  prop: "backgroundColor" | "color" = "backgroundColor",
): Promise<string> {
  return page.evaluate(
    ({ token, prop }) => {
      const probe = document.createElement("div");
      probe.style[prop] = `var(${token})`;
      (document.querySelector('[data-slot="app"]') ?? document.body).append(probe);
      const value = getComputedStyle(probe)[prop];
      probe.remove();
      return value;
    },
    { token, prop },
  );
}

/**
 * Opens Settings from the gear in the Menu header (#536). A tap before hydration is lost, so it
 * retries; a navigation the app started a moment earlier can interrupt this one, so that retries too.
 */
export async function openSettings(page: Page): Promise<void> {
  for (let i = 0; i < 3; i++) {
    const ok = await page.goto(E2E_URL + "/menu").then(
      () => true,
      () => false,
    );
    if (ok && new URL(page.url()).pathname === "/menu") break;
    await page.waitForLoadState("load").catch(() => {});
  }
  const sheet = page.locator('[data-slot="sheet"][data-state="open"]');
  for (let i = 0; i < 10 && !(await sheet.isVisible()); i++) {
    await page.getByRole("button", { name: copy.settings.openButton }).click();
    await sheet.waitFor({ timeout: 1000 }).catch(() => {});
  }
}

/** A sheet slides in for 0.32 s; taps and measurements wait until it stands in its place (#281). */
export async function sheetSettled(inner: Locator): Promise<void> {
  await inner.evaluate((el) =>
    Promise.all((el.closest('[data-slot="sheet"]')?.getAnimations() ?? []).map((a) => a.finished)),
  );
}

/**
 * Opens the sheet of a new task, habit or note for the day shown on Today and returns its form.
 * The list itself has only "+ Note"; the switch in that sheet leads to a task and a habit.
 */
export async function openNew(page: Page, kind: "task" | "habit" | "note"): Promise<Locator> {
  await page.getByRole("button", { name: copy.dayLogs.newButton, exact: true }).click();
  const note = page.locator('[data-slot="daylog-ed"]');
  await note.waitFor();
  await sheetSettled(note);
  if (kind === "note") return note;
  await page
    .getByRole("group", { name: copy.taskSheet.createKindGroup })
    .getByRole("button", { name: copy.taskSheet.kinds[kind], exact: true })
    .click();
  const form = page.locator(`[data-slot="${kind}-ed"]`);
  await form.waitFor();
  await sheetSettled(form);
  return form;
}

/** From another day the "Today" tab of the bottom bar returns to today. */
export async function showToday(page: Page): Promise<void> {
  await page
    .getByRole("navigation", { name: copy.nav.label })
    .getByRole("link", { name: copy.nav.today })
    .click();
  await page.locator('[data-slot="days"] [data-slot="day"].today.sel').waitFor();
}

/** Switches the Today grouping with one tap in the row under the panel handle. */
export async function setMode(page: Page, name: string): Promise<void> {
  const button = page
    .getByRole("group", { name: copy.today.groupingsLabel })
    .getByRole("button", { name, exact: true });
  for (let i = 0; i < 10 && (await button.getAttribute("aria-pressed")) !== "true"; i++) {
    await button.click();
    await page.waitForTimeout(200);
  }
}

/**
 * Picks a theme in Settings (copy.settings.themeFrosted / themeAtlas) and leaves the page on Menu.
 * The theme is stored in the database and shared by every test file: return only once the server
 * renders the new theme, or a closing browser cancels the save and the theme leaks into the files
 * that follow.
 */
export async function pickTheme(page: Page, name: string): Promise<void> {
  await openSettings(page);
  const button = page.getByRole("button", { name, exact: true });
  await button.click();
  await page.keyboard.press("Escape");
  // Done only when the server renders the new theme: a fresh page load reads it from the database
  const skin = name === copy.settings.themeAtlas ? "atlas" : "frosted";
  for (let i = 0; i < 40; i++) {
    const html = await (await page.request.get(E2E_URL + "/")).text();
    if (html.includes(`data-skin="${skin}"`)) return;
    await page.waitForTimeout(250);
  }
  throw new Error(`Theme ${skin} was not saved`);
}
