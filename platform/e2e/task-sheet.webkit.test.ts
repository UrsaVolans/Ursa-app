// П5.5 / #193: шторка дела — создать, править, удалить; календарь «С датой» (#94).
import { afterAll, beforeAll, expect, test } from "bun:test";
import { type Browser, type Page, webkit } from "playwright";
import { fmtMin } from "../src/lib/format";

const BASE = process.env.E2E_URL ?? "http://127.0.0.1:3000";
const PASSWORD = process.env.URSA_PASSWORD ?? "";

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

  await page.goto(BASE + "/");
  await page.waitForLoadState("networkidle");
  await page.getByPlaceholder("Пароль").fill(PASSWORD);
  await page.getByRole("button", { name: "Войти" }).click();
  await page.waitForURL(BASE + "/");
  await page.waitForLoadState("networkidle");
  await page.locator('[data-slot="parts"]').waitFor();
}, 60_000);

afterAll(async () => {
  await browser?.close();
});

// Ждём всю шторку, а не только форму: форма пропадает сразу, затемнение — через 0,25 с,
// сама шторка — через 0,32 с. Тап в этот зазор проверяет отдельный тест (#277).
async function sheetClosed() {
  await page.locator('[data-slot="sheet"]').waitFor({ state: "detached" });
}

async function openCard(title: string) {
  const wrap = page.locator(`[data-slot="twrap"]`).filter({ hasText: title }).first();
  await wrap.scrollIntoViewIfNeeded();
  await wrap.getByRole("button", { name: title, exact: true }).tap();
  await page.locator('[data-slot="task-ed"]').waitFor({ timeout: 10_000 });
  return wrap;
}

test("создать дело из «Добавить задачу»", async () => {
  const morning = page.locator('[data-slot="part"][data-g="morning"]');
  await morning.locator('[data-slot="part-new"]').first().tap();
  await page.locator('[data-slot="task-ed"]').waitFor();
  expect(await page.getByRole("button", { name: "Дело", pressed: true }).count()).toBe(1);
  await page.getByPlaceholder("Что сделать?").fill("Выдуманная прополка");
  await page.getByRole("button", { name: "Готово" }).tap();
  await sheetClosed();
  await page.getByText("Выдуманная прополка").first().waitFor();
}, 45_000);

test("«Когда»: у выбранного чипа отступ как у остальных, название не жирное (#294)", async () => {
  await page.locator('[data-slot="part"][data-g="morning"] [data-slot="part-new"]').first().tap();
  const ed = page.locator('[data-slot="task-ed"]');
  await ed.waitFor();
  const m = await ed.evaluate((root) => {
    const css = getComputedStyle(document.documentElement);
    const chips = root.querySelector('[data-slot="whenrow"]')!.children;
    const today = chips[0] as HTMLElement;
    const tomorrow = chips[1] as HTMLElement;
    return {
      pressed: today.getAttribute("aria-pressed"),
      pad: getComputedStyle(today).paddingLeft,
      sp5: css.getPropertyValue("--sp-5").trim(),
      gap: tomorrow.getBoundingClientRect().left - today.getBoundingClientRect().right,
      sp4: parseFloat(css.getPropertyValue("--sp-4")),
      title: getComputedStyle(root.querySelector('[placeholder="Что сделать?"]')!).fontWeight,
    };
  });
  expect(m.pressed).toBe("true");
  // В прототипе .chips .chip.icchip (padding --sp-5) сильнее .icchip[aria-pressed] — «Сегодня» 106,9 px, не 118,9.
  expect(m.pad).toBe(m.sp5);
  expect(Math.abs(m.gap - m.sp4)).toBeLessThan(0.5);
  // В прототипе .field { font: inherit } перебивает .tt-in { font-weight: 600 }.
  expect(m.title).toBe("400");
  await page.keyboard.press("Escape");
  await sheetClosed();
}, 45_000);

test("тап по «Добавить задачу», пока прошлая шторка уезжает: новая не закрывается (#277)", async () => {
  await openCard("Полить рассаду");
  // Зазор, когда затемнения уже нет, а шторка ещё уезжает, — 0,07 с, и тяжёлая отрисовка
  // его то открывает, то склеивает. Поэтому останавливаем шторку в самом конце закрытия
  // (0,3 с из 0,32): она уже внизу, но ещё на странице, и тап точно попадает в зазор.
  const freeze = await page.addStyleTag({
    content:
      '[data-slot="sheet"][data-state="closed"] { animation-delay: -0.3s; animation-play-state: paused; }',
  });
  await page.getByRole("button", { name: "Готово" }).tap();
  await page.locator('[data-slot="task-ed"]').waitFor({ state: "detached" });
  const morning = page.locator('[data-slot="part"][data-g="morning"]');
  await morning.locator('[data-slot="part-new"]').first().tap();
  await page.waitForTimeout(600); // дольше, чем уезжает шторка
  const opened = await page.locator('[data-slot="task-ed"]').count();
  await freeze.evaluate((el) => (el as HTMLStyleElement).remove());
  expect(opened).toBe(1);
  await page.keyboard.press("Escape");
  await sheetClosed();
}, 45_000);

test("заметка новой шторки: фокус не прыгает в название (#273)", async () => {
  const morning = page.locator('[data-slot="part"][data-g="morning"]');
  await morning.locator('[data-slot="part-new"]').first().tap();
  await page.locator('[data-slot="task-ed"]').waitFor();
  const note = page.getByPlaceholder("Заметка — ссылка, подробности…");
  await page.waitForTimeout(500); // первый фокус в название уже случился
  await note.tap();
  await note.pressSequentially("выдуманная заметка", { delay: 40 });
  await page.waitForTimeout(500); // дольше задержки первого фокуса
  expect(await note.evaluate((el) => el === document.activeElement)).toBe(true);
  expect(await note.inputValue()).toBe("выдуманная заметка");
  await page.keyboard.press("Escape");
  await sheetClosed();
}, 45_000);

test("править время −15м/+15м в шторке и сохранить", async () => {
  const wrap = await openCard("Полить рассаду");
  expect(await page.getByRole("button", { name: /Затрачено/ }).textContent()).toContain(fmtMin(30));
  await page.getByRole("button", { name: "+15м" }).tap();
  expect(await page.getByRole("button", { name: /Затрачено/ }).textContent()).toContain(fmtMin(45));
  await page.getByRole("button", { name: "Готово" }).tap();
  await sheetClosed();
  await page.waitForFunction(
    (want) =>
      [...document.querySelectorAll('[data-slot="twrap"]')]
        .find((el) => el.textContent?.includes("Полить рассаду"))
        ?.querySelector('[data-slot="tm"]')?.textContent === want,
    fmtMin(45),
  );
  expect(await wrap.locator('[data-slot="tm"]').textContent()).toBe(fmtMin(45));
}, 45_000);

test("ручной ввод времени: под «ч / мин» отступ как в прототипе (#295)", async () => {
  await openCard("Полить рассаду");
  await page.getByRole("button", { name: /Затрачено/ }).tap();
  const row = page.locator('[data-slot="ttime"]');
  await row.waitFor();
  const m = await row.evaluate((el) => {
    const s = getComputedStyle(el);
    return {
      padTop: s.paddingTop,
      padBottom: s.paddingBottom,
      marginBottom: s.marginBottom,
      sp2: getComputedStyle(document.documentElement).getPropertyValue("--sp-2").trim(),
      sp3: getComputedStyle(document.documentElement).getPropertyValue("--sp-3").trim(),
      gap: el.nextElementSibling!.getBoundingClientRect().top - el.getBoundingClientRect().bottom,
    };
  });
  // .hm в прототипе: padding --sp-2 сверху, --sp-3 снизу, без внешнего отступа — иначе шторка выше на 4 px.
  expect(m.padTop).toBe(m.sp2);
  expect(m.padBottom).toBe(m.sp3);
  expect(m.marginBottom).toBe("0px");
  expect(Math.abs(m.gap)).toBeLessThan(0.5);
  await page.keyboard.press("Escape");
  await sheetClosed();
}, 45_000);

test("календарь «С датой»: поле есть и showPicker доступен (#94)", async () => {
  // Карточка утром — не кнопка «добавить» вечером под нижней панелью (замечание Халти).
  await openCard("Полить рассаду");
  const input = page.locator('[data-slot="date-input"]');
  expect(await input.count()).toBe(1);
  const hasPicker = await input.evaluate(
    (el) => typeof (el as HTMLInputElement).showPicker === "function",
  );
  expect(hasPicker).toBe(true);
  await input.fill("2026-12-20");
  await page.waitForTimeout(150);
  expect(await page.locator('[data-slot="whenline"]').count()).toBe(1);
  await page.keyboard.press("Escape");
  await sheetClosed();
}, 45_000);

test("удалить дело из меню «…»", async () => {
  await openCard("Выдуманная прополка");
  await page
    .locator('[data-slot="task-ed"]')
    .getByRole("button", { name: "Ещё", exact: true })
    .tap();
  await page.getByRole("menuitem", { name: "Удалить" }).tap();
  await page.getByRole("button", { name: "Удалить", exact: true }).tap();
  await page.waitForFunction(() => !document.body.innerText.includes("Выдуманная прополка"));
}, 45_000);

test("нет ошибок страницы", () => {
  expect(errors).toEqual([]);
});
