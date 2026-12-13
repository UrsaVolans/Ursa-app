// П5.10 / #198: этапы проекта (в коде — milestones, #96). WebKit, iPhone 390×844; все записи выдуманные.
import { afterAll, beforeAll, expect, test } from "bun:test";
import { type Browser, type Page, webkit } from "playwright";

const BASE = process.env.E2E_URL ?? "http://127.0.0.1:3000";
const PASSWORD = process.env.URSA_PASSWORD ?? "";
const PROJECT = "Проект для проверки этапов";
const HOLD_MS = 500;

let browser: Browser;
let page: Page;

beforeAll(async () => {
  browser = await webkit.launch();
  page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
    deviceScaleFactor: 2,
    reducedMotion: "no-preference",
  });
  await page.goto(BASE + "/");
  await page.waitForLoadState("networkidle");
  if (page.url().endsWith("/login")) {
    await page.getByPlaceholder("Пароль").fill(PASSWORD);
    await page.getByRole("button", { name: "Войти" }).click();
    await page.waitForURL(BASE + "/");
    await page.waitForLoadState("networkidle");
  }
}, 60_000);

afterAll(async () => {
  await browser?.close();
});

test("создать, отметить, переименовать, удалить и перетащить этапы; карточка на полосе", async () => {
  await page.goto(BASE + "/projects");
  await page.waitForLoadState("networkidle");
  await page.getByRole("heading", { level: 1, name: "Проекты", exact: true }).waitFor();

  await page.getByRole("button", { name: "Добавить проект" }).click();
  await page.getByPlaceholder("Название проекта").fill(PROJECT);
  await page.getByRole("button", { name: "Сохранить" }).click();
  const projectCard = page.locator("[data-project-card]").filter({ hasText: PROJECT });
  await projectCard.waitFor();
  await projectCard.click();
  await page.getByRole("heading", { level: 2, name: PROJECT, exact: true }).waitFor();

  const section = page.locator("[data-milestone-section]");
  await section.getByRole("button", { name: "Добавить этапы" }).click();
  const editor = page.locator('[data-slot="milestone-editor"]');
  await page.waitForTimeout(400);
  const drawer = page.locator('[data-slot="sheet"][data-state="open"]');
  expect(await drawer.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
  await editor.getByText("Этапы", { exact: true }).waitFor({ state: "visible" });

  const addMilestone = async (title: string) => {
    await editor.getByRole("button", { name: "Добавить этап" }).click();
    const input = editor.getByRole("textbox", { name: "Название этапа" });
    await input.fill(title);
    await input.press("Enter");
    await editor.getByText(title, { exact: true }).waitFor();
  };
  await editor.getByRole("button", { name: "Добавить этап" }).click();
  const cancelledInput = editor.getByRole("textbox", { name: "Название этапа" });
  await cancelledInput.fill("Отменённый выдуманный этап");
  await cancelledInput.press("Escape");
  expect(await editor.locator("[data-milestone-id]").count()).toBe(0);

  await editor.getByRole("button", { name: "Добавить этап" }).click();
  const emptyInput = editor.getByRole("textbox", { name: "Название этапа" });
  await emptyInput.fill("   ");
  await emptyInput.press("Enter");
  expect(await editor.locator("[data-milestone-id]").count()).toBe(0);

  await addMilestone("Выдуманный этап Альфа");
  await addMilestone("Выдуманный этап Бета");
  await addMilestone("Выдуманный этап Гамма");

  let rows = editor.locator("[data-milestone-id]");
  expect(await rows.count()).toBe(3);
  const rowMetrics = await rows.first().evaluate((row) => {
    const box = (el: Element | null) => {
      const rect = el!.getBoundingClientRect();
      return { width: rect.width, height: rect.height };
    };
    const check = row.querySelector('[data-slot="milestone-check"]');
    const more = row.querySelector('[data-slot="round"]');
    const icon = more!.querySelector("svg")!;
    return {
      row: box(row),
      check: box(check),
      more: box(more),
      moreIcon: {
        radii: [...icon.querySelectorAll("circle")].map((circle) => circle.getAttribute("r")),
        fill: icon.getAttribute("fill"),
        stroke: icon.getAttribute("stroke"),
        strokeWidth: icon.getAttribute("stroke-width"),
        linecap: icon.getAttribute("stroke-linecap"),
      },
    };
  });
  expect(rowMetrics.row.height).toBe(40);
  expect(rowMetrics.check).toEqual({ width: 22, height: 22 });
  expect(rowMetrics.more).toEqual({ width: 30, height: 30 });
  expect(rowMetrics.moreIcon).toEqual({
    radii: ["1.4", "1.4", "1.4"],
    fill: "none",
    stroke: "currentColor",
    strokeWidth: "2",
    linecap: "round",
  });
  expect(await editor.getByRole("textbox", { name: "Название этапа" }).count()).toBe(0);
  const addStyle = await editor
    .getByRole("button", { name: "Добавить этап" })
    .evaluate((button) => {
      const style = getComputedStyle(button);
      return {
        height: button.getBoundingClientRect().height,
        fontWeight: style.fontWeight,
        fontSize: style.fontSize,
      };
    });
  expect(addStyle.height).toBe(48);
  expect(addStyle.fontWeight).toBe("400");
  expect(addStyle.fontSize).toBe("15px");

  const betaRow = rows.filter({ hasText: "Выдуманный этап Бета" });
  await betaRow.getByRole("checkbox").click();
  expect(await betaRow.textContent()).toMatch(/\d+ дек\./);
  expect(
    await betaRow.locator('[data-slot="milestone-title"]').evaluate((el) => {
      return getComputedStyle(el).textDecorationLine;
    }),
  ).not.toContain("line-through");

  // Перетаскивание мышью: захват начинается только после долгого нажатия.
  const gammaRow = rows.filter({ hasText: "Выдуманный этап Гамма" });
  const alphaRow = rows.filter({ hasText: "Выдуманный этап Альфа" });
  const gammaBox = await gammaRow.boundingBox();
  const alphaBox = await alphaRow.boundingBox();
  expect(gammaBox && alphaBox).toBeTruthy();
  const x = gammaBox!.x + gammaBox!.width / 2;
  const y0 = gammaBox!.y + gammaBox!.height / 2;
  const y1 = alphaBox!.y + alphaBox!.height / 2;
  await gammaRow.evaluate((row) => {
    row.addEventListener(
      "pointerdown",
      (event) => {
        const pointer = event as PointerEvent;
        row.setAttribute("data-test-pointer-id", String(pointer.pointerId));
        row.setAttribute(
          "data-test-captured-on-down",
          String(row.hasPointerCapture(pointer.pointerId)),
        );
      },
      { once: true },
    );
  });
  await page.mouse.move(x, y0);
  await page.mouse.down();
  expect(await gammaRow.getAttribute("data-test-captured-on-down")).toBe("false");
  await page.waitForTimeout(HOLD_MS);
  await page.waitForFunction(
    () => document.querySelector("[data-milestone-id].is-drag") !== null,
    undefined,
    { timeout: 3000 },
  );
  expect(
    await gammaRow.evaluate((row) =>
      row.hasPointerCapture(Number(row.getAttribute("data-test-pointer-id"))),
    ),
  ).toBe(true);
  for (let i = 1; i <= 8; i += 1) {
    await page.mouse.move(x, y0 + ((y1 - y0) * i) / 8);
    await page.waitForTimeout(30);
  }
  await page.mouse.up();
  await page.waitForFunction(
    () =>
      document
        .querySelector<HTMLElement>("[data-milestone-id]")
        ?.textContent?.includes("Выдуманный этап Гамма") ?? false,
    undefined,
    { timeout: 5000 },
  );

  // Переименовать — строка инлайн, Enter сохраняет.
  rows = editor.locator("[data-milestone-id]");
  const betaAfterDrag = rows.filter({ hasText: "Выдуманный этап Бета" });
  await betaAfterDrag.getByRole("button", { name: "Действия с этапом" }).click();
  const menuBox = await page.locator('[data-slot="menu"]').boundingBox();
  const rowBox = await betaAfterDrag.boundingBox();
  expect(menuBox).toBeTruthy();
  expect(rowBox).toBeTruthy();
  expect(menuBox!.width).toBe(220);
  expect(Math.abs(menuBox!.x - (rowBox!.x + rowBox!.width - menuBox!.width))).toBeLessThan(1);
  expect(Math.abs(menuBox!.y - rowBox!.y - 36)).toBeLessThan(1);
  await page.getByRole("menuitem", { name: "Переименовать" }).click();
  const renameInput = editor.getByRole("textbox", { name: "Название этапа" });
  await renameInput.fill("Выдуманный этап Дельта");
  await renameInput.press("Enter");
  await editor.getByText("Выдуманный этап Дельта", { exact: true }).waitFor();

  // Удаление подтверждается, затем мягко исчезает из списка.
  const alphaAfterRename = editor.locator("[data-milestone-id]").filter({
    hasText: "Выдуманный этап Альфа",
  });
  await alphaAfterRename.getByRole("button", { name: "Действия с этапом" }).click();
  await page.getByRole("menuitem", { name: "Удалить" }).click();
  const confirm = page.getByRole("alertdialog");
  await confirm
    .getByRole("heading", { name: "Удалить этап «Выдуманный этап Альфа»?" })
    .waitFor({ state: "visible" });
  const confirmBox = await page.locator('[data-slot="sheet"][role="alertdialog"]').boundingBox();
  expect(confirmBox).toBeTruthy();
  expect(confirmBox!.width).toBe(390);
  // 240: в теме D у шторки сверху обводка стекла 1 px
  expect(Math.abs(confirmBox!.height - 240)).toBeLessThan(0.5);
  await confirm.getByRole("button", { name: "Удалить" }).click();
  await editor.getByText("Выдуманный этап Альфа", { exact: true }).waitFor({ state: "hidden" });

  await page.getByRole("button", { name: "Закрыть" }).click();
  await page.locator('[data-slot="sheet"][data-state="open"]').waitFor({ state: "hidden" });
  const ticks = section.locator('[data-slot="milestone-tick"]');
  expect(await ticks.count()).toBe(2);
  expect(await section.locator(".count").textContent()).toBe("1 из 2");

  // Тап по делению показывает карточку, достижение toggles с полосы.
  const completedTick = section.getByRole("button", { name: /Выдуманный этап Дельта/ });
  await completedTick.click();
  const card = section.locator('[data-slot="milestone-card"]');
  await card.waitFor({ state: "visible" });
  expect(await card.textContent()).toContain("Выдуманный этап Дельта");
  const cardBox = await card.boundingBox();
  const barBox = await section.locator('[data-slot="milestone-bar-wrap"]').boundingBox();
  expect(cardBox && barBox).toBeTruthy();
  expect(cardBox!.width).toBe(240);
  expect(cardBox!.x).toBeGreaterThanOrEqual(barBox!.x - 0.5);
  expect(cardBox!.x + cardBox!.width).toBeLessThanOrEqual(barBox!.x + barBox!.width + 0.5);

  const tickMetrics = await completedTick.boundingBox();
  expect(tickMetrics).toBeTruthy();
  expect(tickMetrics!.height).toBe(22);
  expect(await card.textContent()).toMatch(/\d+ декабря 20\d\d/);
  const completedColor = await completedTick.evaluate((el) => {
    const expected = document.createElement("div");
    expected.style.backgroundColor = (el as HTMLElement).style.getPropertyValue(
      "--milestone-color",
    );
    document.body.append(expected);
    const color = getComputedStyle(expected).backgroundColor;
    expected.remove();
    return { actual: getComputedStyle(el).backgroundColor, expected: color };
  });
  expect(completedColor.actual).toBe(completedColor.expected);

  await card.getByRole("button", { name: "Снять отметку" }).click();
  await section.locator(".count").filter({ hasText: "0 из 2" }).waitFor();
  await expectTickPressed(completedTick, "false");
  expect(await card.textContent()).not.toMatch(/\d+ декабря 20\d\d/);
  await card.getByRole("button", { name: "✓ Достигнут" }).click();
  await expectTickPressed(completedTick, "true");
  expect(await card.textContent()).toMatch(/\d+ декабря 20\d\d/);
  await card.getByRole("button", { name: "Снять отметку" }).click();
  await section.locator(".count").filter({ hasText: "0 из 2" }).waitFor();
  await completedTick.click();
  await card.waitFor({ state: "hidden" });
  await completedTick.click();
  await card.waitFor({ state: "visible" });
  await page.getByRole("heading", { level: 2, name: PROJECT }).click();
  await card.waitFor({ state: "hidden" });

  // Ещё раз открыть настройки с полосы и убедиться, что список сохранён.
  await page.getByRole("button", { name: "Настройки проекта" }).click();
  await editor.getByText("Выдуманный этап Дельта", { exact: true }).waitFor({ state: "visible" });
  await editor.getByText("Выдуманный этап Гамма", { exact: true }).waitFor({ state: "visible" });
}, 60_000);

async function expectTickPressed(tick: import("playwright").Locator, value: string) {
  const until = Date.now() + 5000;
  while (Date.now() < until) {
    if ((await tick.getAttribute("aria-pressed")) === value) return;
    await page.waitForTimeout(20);
  }
  expect(await tick.getAttribute("aria-pressed")).toBe(value);
}
