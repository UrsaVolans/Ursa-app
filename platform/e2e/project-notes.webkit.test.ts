// П5.11 / #199: заметки, ссылки, фото и ленивая загрузка. WebKit, iPhone 390×844.
// Все проекты, заметки и изображения здесь выдуманные.
import { afterAll, beforeAll, expect, test } from "bun:test";
import { type Browser, type BrowserContext, type Page, webkit } from "playwright";
import { addDays, today } from "~/lib/dates";

const BASE = process.env.E2E_URL ?? "http://127.0.0.1:3000";
const PASSWORD = process.env.URSA_PASSWORD ?? "";
const PROJECT = "Выдуманный проект для проверки заметок";
const OBSIDIAN = "obsidian://open?file=Test%2F%D0%97%D0%B0%D0%BC%D0%B5%D1%82%D0%BA%D0%B0.md";
const PHOTO = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAIAAACQkWg2AAAAFklEQVR4nGN4/+IOSYhhVMOohuGrAQBsDrMf9OsywwAAAABJRU5ErkJggg==",
  "base64",
);
// Вертикальное фото 20×50 — чтобы проверить обрезку по центру, а не только 16:10.
const VERTICAL_PHOTO = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAABQAAAAyCAIAAADTHmxxAAAA6UlEQVR4nJ3CMSsEAACG4e/nGAwGSpEoRaKuSNQViboiUVfeRF2RqCsSdUWiFIm6IlFXJMpgMBgMBoPB4Ef4D+/TkyZe9TTzoqeFJz2tPOhpp6Gnk3s93dzq6eVaTz91PYNc6SlwoWeEMz1jnOopcqJnkiM90xzoKVHTM8e+ngV29ZTZ1gNVPSts6amwoWedNT2bVPRUWdWzw7KePZb01CjrOWRRzzHzek6Z1XNOSc8lM3rqTOm5YULPHUU9Dcb1PDKq55lhPa8U9LwxpOedAT0f9On5pFfPFz16vunS80OHnl/a9fzRpv8DkkXeQOsDSlMAAAAASUVORK5CYII=",
  "base64",
);

let browser: Browser;
let context: BrowserContext;
let page: Page;

beforeAll(async () => {
  browser = await webkit.launch();
  context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    deviceScaleFactor: 2,
  });
  page = await context.newPage();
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

test("создать, заменить фото, открыть фото, удалить и проверить ленту", async () => {
  const pageErrors: string[] = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));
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

  const dataTab = page.getByRole("button", { name: "Данные", exact: true });
  const notesTab = page.getByRole("button", { name: "Заметки", exact: true });
  expect(await dataTab.getAttribute("aria-pressed")).toBe("true");
  await notesTab.click();
  const feed = page.locator('[data-slot="project-notes-feed"]');
  await feed.waitFor();
  await feed.getByText("Пока заметок нет", { exact: true }).waitFor();
  expect(await page.locator('[data-slot="pjstats"]').count()).toBe(0);
  expect(await page.locator("[data-milestone-section]").count()).toBe(0);

  const addNote = async (title: string, date: string, text: string, withPhoto: boolean) => {
    await feed.getByRole("button", { name: "Записать заметку…" }).click();
    const sheet = page.locator('[data-slot="sheet"][data-state="open"]');
    await sheet.getByRole("heading", { name: "Новая заметка" }).waitFor();
    expect(await sheet.getByLabel("Дата").inputValue()).toBe(today());
    await sheet.getByLabel("Дата").fill(date);
    await sheet.getByLabel("Заметка").fill(text);
    if (withPhoto) {
      await sheet.getByLabel("Загрузить фото").setInputFiles({
        name: "выдуманное-фото.png",
        mimeType: "image/png",
        buffer: PHOTO,
      });
      await sheet.locator('[data-slot="project-note-photo-preview"] img').waitFor();
    }
    await sheet.getByRole("button", { name: "Сохранить" }).click();
    await sheet.waitFor({ state: "hidden" });
    await feed.getByText(title, { exact: false }).waitFor();
  };

  const date = today();
  await addNote(
    "Первая выдуманная заметка",
    date,
    `Первая выдуманная заметка: ссылка ${OBSIDIAN}`,
    true,
  );
  await addNote(
    "Вторая выдуманная заметка",
    addDays(date, -1),
    "Вторая выдуманная заметка: запись без фото",
    false,
  );
  await addNote("Третья выдуманная заметка", date, "Третья выдуманная заметка: с фото", true);
  await addNote("Четвёртая выдуманная заметка", date, "Четвёртая выдуманная заметка: с фото", true);

  const cards = () => feed.locator('[data-slot="project-note-card"]');
  expect(await cards().count()).toBe(4);
  const switchBox = await page.locator("[data-project-screen] .project-notes-tabs").boundingBox();
  const addButton = feed.getByRole("button", { name: "Записать заметку…" });
  const addBox = await addButton.boundingBox();
  expect(switchBox && addBox).toBeTruthy();
  // 348: у стеклянной панели темы D обводка по 1 px
  expect(switchBox!.width).toBe(348);
  expect(switchBox!.height).toBe(50);
  expect(Math.abs(addBox!.y - switchBox!.y - switchBox!.height - 16)).toBeLessThan(1);
  const addStyle = await addButton.evaluate((button) => {
    const style = getComputedStyle(button);
    return {
      height: button.getBoundingClientRect().height,
      size: style.fontSize,
      weight: style.fontWeight,
    };
  });
  expect(addStyle).toEqual({ height: 48, size: "15px", weight: "400" });

  const first = cards().filter({ hasText: "Первая выдуманная заметка" });
  await first.scrollIntoViewIfNeeded();
  const cardBox = await first.boundingBox();
  const firstPhoto = first.locator('[data-slot="project-note-photo"]');
  await firstPhoto.waitFor();
  const cardStyle = await first.evaluate((card) => {
    const style = getComputedStyle(card);
    const more = card.querySelector('[data-slot="project-note-top"] [data-slot="round"]')!;
    const moreBox = more.getBoundingClientRect();
    const photo = card.querySelector('[data-slot="project-note-photo"]')!.getBoundingClientRect();
    return {
      padding: style.padding,
      radius: style.borderRadius,
      more: { width: moreBox.width, height: moreBox.height },
      photo: { width: photo.width, height: photo.height },
    };
  });
  expect(cardBox).toBeTruthy();
  expect(cardBox!.width).toBe(348);
  expect(cardStyle.padding).toBe("16px");
  expect(cardStyle.radius).toBe("24px");
  expect(cardStyle.more).toEqual({ width: 40, height: 40 });
  expect(Math.abs(cardStyle.photo.width / cardStyle.photo.height - 1.6)).toBeLessThan(0.01);
  expect(await first.locator('[data-slot="project-note-date"]').textContent()).toBe(
    new Date(`${date}T12:00:00Z`).toLocaleDateString("ru-RU", {
      day: "numeric",
      month: "long",
    }),
  );
  const link = first.getByRole("link", { name: "Заметка" });
  expect(await link.getAttribute("href")).toBe(OBSIDIAN);
  await link.evaluate((el) =>
    el.addEventListener("click", (event) => event.preventDefault(), { once: true }),
  );
  await link.click();
  expect(await page.locator('[data-slot="sheet"][data-state="open"]').count()).toBe(0);

  // Фото открывается крупно и закрывается тапом; повторное открытие — Escape.
  const fourth = cards().filter({ hasText: "Четвёртая выдуманная заметка" });
  const fourthPhoto = fourth.locator('[data-slot="project-note-photo"]');
  await fourthPhoto.scrollIntoViewIfNeeded();
  await fourthPhoto.locator("img").waitFor();
  await fourthPhoto.click();
  const viewer = page.getByRole("dialog", { name: "Фото" });
  await viewer.waitFor();
  expect(
    await viewer.locator("img").evaluate((img) => (img as HTMLImageElement).naturalWidth),
  ).toBeGreaterThan(0);
  await viewer.click({ position: { x: 10, y: 10 } });
  await viewer.waitFor({ state: "hidden" });
  await fourthPhoto.click();
  await viewer.waitFor();
  await page.keyboard.press("Escape");
  await viewer.waitFor({ state: "hidden" });

  // Правка меняет текст и дату, а новое фото заменяет старое.
  const firstPhotoId = await first
    .locator('[data-slot="project-note-photo"]')
    .getAttribute("data-photo-id");
  await first.locator('[data-slot="project-note-text"]').click();
  const editSheet = page.locator('[data-slot="sheet"][data-state="open"]');
  await editSheet.getByRole("heading", { name: "Заметка", exact: true }).waitFor();
  const editorGeometry = await editSheet.evaluate((sheet) => {
    const sheetBox = sheet.getBoundingClientRect();
    const box = (el: Element | null) => {
      const rect = el!.getBoundingClientRect();
      return { top: rect.top - sheetBox.top, height: rect.height, width: rect.width };
    };
    return {
      sheetHeight: sheetBox.height,
      date: box(sheet.querySelector('[data-slot="input"][type="date"]')),
      text: box(sheet.querySelector('[data-slot="textarea"]')),
      links: box(sheet.querySelector('[data-slot="chips"]')),
      photo: box(sheet.querySelector('[data-slot="project-note-photo-preview"]')),
      save: box(sheet.querySelector('[data-slot="button"][type="submit"]')),
    };
  });
  // +1 ко всему: в теме D у шторки сверху обводка стекла
  expect(Math.abs(editorGeometry.sheetHeight - 673)).toBeLessThan(1);
  expect(Math.abs(editorGeometry.date.top - 122.3)).toBeLessThan(1);
  expect(Math.abs(editorGeometry.text.top - 207.8)).toBeLessThan(1);
  expect(Math.abs(editorGeometry.links.top - 340.1)).toBeLessThan(1);
  expect(editorGeometry.photo.height).toBe(120);
  expect(Math.abs(editorGeometry.photo.top - 417)).toBeLessThan(1);
  expect(Math.abs(editorGeometry.save.top - 601)).toBeLessThan(1);
  expect(await editSheet.getByLabel("Заметка").inputValue()).toContain(OBSIDIAN);
  const oldDate = "2025-12-08";
  await editSheet.getByLabel("Дата").fill(oldDate);
  await editSheet
    .getByLabel("Заметка")
    .fill("Исправленная заметка с выдуманной ссылкой https://github.com/example/demo");
  expect(await editSheet.getByRole("link", { name: "GitHub" }).count()).toBe(1);
  await editSheet.getByLabel("Загрузить фото").setInputFiles({
    name: "заменённое-фото.png",
    mimeType: "image/png",
    buffer: VERTICAL_PHOTO,
  });
  await editSheet.locator('[data-slot="project-note-photo-preview"] img').waitFor();
  const previewSizes = await editSheet
    .locator('[data-slot="project-note-photo-preview"]')
    .evaluate((block) => {
      const img = block.querySelector("img")!.getBoundingClientRect();
      const box = block.getBoundingClientRect();
      return {
        img: { width: img.width, height: img.height },
        box: { width: box.width, height: box.height },
      };
    });
  expect(Math.abs(previewSizes.img.height - previewSizes.box.height)).toBeLessThan(1);
  expect(Math.abs(previewSizes.img.width - previewSizes.box.width)).toBeLessThan(1);
  await editSheet.getByRole("button", { name: "Сохранить" }).click();
  await editSheet.waitFor({ state: "hidden" });
  const edited = cards().filter({ hasText: "Исправленная заметка" });
  await edited.waitFor();
  expect(await edited.locator('[data-slot="project-note-date"]').textContent()).toContain("2025");
  const replacementPhotoId = await edited
    .locator('[data-slot="project-note-photo"]')
    .getAttribute("data-photo-id");
  expect(replacementPhotoId).not.toBe(firstPhotoId);

  // Снятие фото сохраняет заметку и убирает медиа-карточку.
  expect(await edited.locator('[data-slot="project-note-photo"]').count()).toBe(1);
  await edited.evaluate((el) => el.scrollIntoView({ block: "center" }));
  await page.waitForTimeout(100);
  await edited.getByRole("button", { name: "Действия с заметкой" }).click();
  await page.getByRole("menuitem", { name: "Изменить" }).click();
  const removeSheet = page.locator('[data-slot="sheet"][data-state="open"]');
  await removeSheet.getByRole("heading", { name: "Заметка", exact: true }).waitFor();
  const removePhoto = removeSheet.getByRole("button", { name: "Убрать фото" });
  await removeSheet.evaluate((sheet) => {
    sheet.scrollTop = sheet.scrollHeight;
  });
  await removePhoto.waitFor({ state: "visible" });
  await removePhoto.click();
  await removeSheet.getByRole("button", { name: "Сохранить" }).click();
  await removeSheet.waitFor({ state: "hidden" });
  await edited.waitFor();
  expect(await edited.locator('[data-slot="project-note-photo"]').count()).toBe(0);

  // Удаление заметки требует подтверждения и оставляет ленту на месте.
  const second = cards().filter({ hasText: "Вторая выдуманная заметка" });
  await second.getByRole("button", { name: "Действия с заметкой" }).click();
  const menu = page.locator('[data-slot="menu"]');
  await menu.waitFor();
  for (const name of ["Изменить", "Удалить"]) {
    const iconBox = await page.getByRole("menuitem", { name }).locator("svg").boundingBox();
    expect(iconBox).toBeTruthy();
    expect(iconBox!.width).toBe(20);
    expect(iconBox!.height).toBe(20);
  }
  const moreButton = second.getByRole("button", { name: "Действия с заметкой" });
  expect(await moreButton.getAttribute("aria-expanded")).toBe("true");
  const moreStyle = await moreButton.evaluate((button) => {
    const style = getComputedStyle(button);
    return { color: style.color, background: style.backgroundColor };
  });
  expect(moreStyle.background).toBe("rgba(0, 0, 0, 0)");
  expect(moreStyle.color).toBe("rgb(151, 158, 167)");
  const menuBox = await menu.boundingBox();
  const secondBox = await second.boundingBox();
  expect(menuBox && secondBox).toBeTruthy();
  expect(menuBox!.width).toBe(220);
  expect(
    Math.abs(menuBox!.x - (secondBox!.x + secondBox!.width - 5 - menuBox!.width)),
  ).toBeLessThan(1);
  expect(Math.abs(menuBox!.y - secondBox!.y - 49)).toBeLessThan(1);
  await page.getByRole("menuitem", { name: "Удалить" }).click();
  const confirmDialog = page.getByRole("alertdialog");
  await confirmDialog.getByRole("heading", { name: "Удалить заметку?" }).waitFor();
  await confirmDialog.getByRole("button", { name: "Удалить" }).click();
  await second.waitFor({ state: "hidden" });
  expect(await cards().count()).toBe(3);

  // Новый таб без TanStack Query-кэша должен загрузить только фото карточек в окне.
  const photoIds = await cards()
    .locator('[data-slot="project-note-photo"]')
    .evaluateAll((els) => els.map((el) => el.getAttribute("data-photo-id")).filter(Boolean));
  const secondPage = await context.newPage();
  const photoResponses: string[] = [];
  const noteListResponses: string[] = [];
  secondPage.on("response", async (response) => {
    try {
      const body = await response.text();
      if (body.includes("data:image/jpeg;base64,")) photoResponses.push(body);
      if (body.includes("Исправленная заметка")) noteListResponses.push(body);
    } catch {
      // Соединение может закрыться при завершении навигации.
    }
  });
  // Фото в ленте — ленивые (IntersectionObserver): networkidle может наступить до запроса (#322).
  const photoLoaded = secondPage.waitForResponse(
    async (response) => {
      try {
        return (await response.text()).includes("data:image/jpeg;base64,");
      } catch {
        return false;
      }
    },
    { timeout: 15_000 },
  );
  await secondPage.goto(page.url());
  await secondPage.waitForLoadState("networkidle");
  await secondPage.getByRole("button", { name: "Заметки", exact: true }).click();
  const secondFeed = secondPage.locator('[data-slot="project-notes-feed"]');
  await secondFeed.waitFor();
  await secondFeed.scrollIntoViewIfNeeded();
  const lazyPhoto = secondFeed.locator('[data-slot="project-note-photo"]').first();
  await lazyPhoto.waitFor();
  await lazyPhoto.scrollIntoViewIfNeeded();
  await photoLoaded;
  const visiblePhotos = await secondFeed.locator('[data-slot="project-note-photo"]').evaluateAll(
    (els) =>
      els.filter((el) => {
        const rect = el.getBoundingClientRect();
        return rect.width > 0 && rect.bottom > 0 && rect.top < innerHeight;
      }).length,
  );
  expect(photoIds.length).toBeGreaterThan(0);
  expect(visiblePhotos).toBeGreaterThan(0);
  expect(noteListResponses.length).toBeGreaterThan(0);
  expect(noteListResponses.join("\n")).not.toContain("data:image/");
  expect(photoResponses.length).toBeGreaterThan(0);
  expect(photoResponses.length).toBeLessThanOrEqual(visiblePhotos);
  await secondPage.close();

  const third = cards().filter({ hasText: "Третья выдуманная заметка" });
  await third.getByRole("button", { name: "Действия с заметкой" }).click();
  await page.getByRole("menuitem", { name: "Удалить" }).click();
  const photoConfirm = page.getByRole("alertdialog");
  await photoConfirm.getByRole("heading", { name: "Удалить заметку?" }).waitFor();
  await photoConfirm.getByRole("button", { name: "Удалить" }).click();
  await third.waitFor({ state: "hidden" });
  expect(await cards().count()).toBe(2);

  // Переключение в «Данные» и повторный вход всегда начинают с «Данные».
  await notesTab.click();
  await dataTab.click();
  expect(await dataTab.getAttribute("aria-pressed")).toBe("true");
  await page.goto(BASE + "/projects");
  await page.waitForLoadState("networkidle");
  await page.locator("[data-project-card]").filter({ hasText: PROJECT }).click();
  await page.getByRole("heading", { level: 2, name: PROJECT, exact: true }).waitFor();
  expect(
    await page.getByRole("button", { name: "Данные", exact: true }).getAttribute("aria-pressed"),
  ).toBe("true");
  expect(await page.locator('[data-slot="project-notes-feed"]').count()).toBe(0);
  expect(pageErrors).toEqual([]);
}, 60_000);
