// P5.11 / #199: notes, links, photos, and lazy loading. WebKit, iPhone 390×844.
// All projects, notes, and images here are fictitious.
import { afterAll, beforeAll, expect, test } from "bun:test";
import { type Browser, type BrowserContext, type Page, webkit } from "playwright";
import { addDays, today } from "../src/lib/dates";
import { copy } from "./support/copy";
import { signIn, tokenColor } from "./support/session";

const BASE = process.env.E2E_URL ?? "http://127.0.0.1:3000";
const PROJECT = "Fictitious notes project";
const NOTE_FIRST = "First fictitious note";
const NOTE_SECOND = "Second fictitious note";
const NOTE_THIRD = "Third fictitious note";
const NOTE_FOURTH = "Fourth fictitious note";
const NOTE_EDITED = "Edited fictitious note";
const OBSIDIAN = "obsidian://open?file=Test%2FNote.md";
const EDITED_NOTE_URL = "https://github.com/example/demo";
const PHOTO = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAIAAACQkWg2AAAAFklEQVR4nGN4/+IOSYhhVMOohuGrAQBsDrMf9OsywwAAAABJRU5ErkJggg==",
  "base64",
);
// Vertical 20×50 photo to test center cropping rather than 16:10 only.
const VERTICAL_PHOTO = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAABQAAAAyCAIAAADTHmxxAAAA6UlEQVR4nJ3CMSsEAACG4e/nGAwGSpEoRaKuSNQViboiUVfeRF2RqCsSdUWiFIm6IlFXJMpgMBgMBoPB4Ef4D+/TkyZe9TTzoqeFJz2tPOhpp6Gnk3s93dzq6eVaTz91PYNc6SlwoWeEMz1jnOopcqJnkiM90xzoKVHTM8e+ngV29ZTZ1gNVPSts6amwoWedNT2bVPRUWdWzw7KePZb01CjrOWRRzzHzek6Z1XNOSc8lM3rqTOm5YULPHUU9Dcb1PDKq55lhPa8U9LwxpOedAT0f9On5pFfPFz16vunS80OHnl/a9fzRpv8DkkXeQOsDSlMAAAAASUVORK5CYII=",
  "base64",
);

let browser: Browser;
let context: BrowserContext;
let page: Page;
let pageErrors: string[] = [];
let fixtureDate: string;
let notesTab: import("playwright").Locator;
let dataTab: import("playwright").Locator;

beforeAll(async () => {
  browser = await webkit.launch();
  context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    deviceScaleFactor: 2,
  });
  page = await context.newPage();
  pageErrors = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));
  await signIn(page);
}, 60_000);

afterAll(async () => {
  await browser?.close();
});

function feed() {
  return page.locator('[data-slot="project-notes-feed"]');
}

function cards() {
  return feed().locator('[data-slot="project-note-card"]');
}

async function addNote(title: string, date: string, text: string, withPhoto: boolean) {
  await feed().getByRole("button", { name: copy.projects.notes.addButton }).click();
  const sheet = page.locator('[data-slot="sheet"][data-state="open"]');
  await sheet.getByRole("heading", { name: copy.projects.notes.newSheetTitle }).waitFor();
  expect(await sheet.getByLabel(copy.projects.notes.dateLabel).inputValue()).toBe(today());
  await sheet.getByLabel(copy.projects.notes.dateLabel).fill(date);
  await sheet.getByLabel(copy.projects.notes.textLabel).fill(text);
  if (withPhoto) {
    await sheet.getByLabel(copy.projects.notes.uploadPhoto).setInputFiles({
      name: "fictitious-photo.png",
      mimeType: "image/png",
      buffer: PHOTO,
    });
    await sheet.locator('[data-slot="project-note-photo-preview"] img').waitFor();
  }
  await sheet.getByRole("button", { name: copy.forms.save }).click();
  await sheet.waitFor({ state: "hidden" });
  await feed().getByText(title, { exact: false }).waitFor();
}

test("open notes tab, create four notes, and assert feed layout", async () => {
  await page.goto(BASE + "/projects");
  await page.waitForLoadState("networkidle");
  await page.getByRole("heading", { level: 1, name: copy.projects.title, exact: true }).waitFor();

  await page.getByRole("button", { name: copy.projects.addButton }).click();
  await page.getByPlaceholder(copy.projects.sheet.titlePlaceholder).fill(PROJECT);
  await page.getByRole("button", { name: copy.forms.save }).click();
  const projectCard = page.locator("[data-project-card]").filter({ hasText: PROJECT });
  await projectCard.waitFor();
  await projectCard.click();
  await page.getByRole("heading", { level: 2, name: PROJECT, exact: true }).waitFor();

  dataTab = page.getByRole("button", { name: copy.projects.notes.dataTab, exact: true });
  notesTab = page.getByRole("button", { name: copy.projects.notes.tab, exact: true });
  expect(await dataTab.getAttribute("aria-pressed")).toBe("true");
  await notesTab.click();
  await feed().waitFor();
  await feed().getByText(copy.projects.notes.emptyFeed, { exact: true }).waitFor();
  expect(await page.locator('[data-slot="pjstats"]').count()).toBe(0);
  // Shared stage path stays visible above Project | History | Links tabs (#585)
  expect(await page.locator("[data-milestone-section]").count()).toBe(1);

  fixtureDate = today();
  await addNote(NOTE_FIRST, fixtureDate, `${NOTE_FIRST}: link ${OBSIDIAN}`, true);
  await addNote(
    NOTE_SECOND,
    addDays(fixtureDate, -1),
    `${NOTE_SECOND}: entry without photo`,
    false,
  );
  await addNote(NOTE_THIRD, fixtureDate, `${NOTE_THIRD}: with photo`, true);
  await addNote(NOTE_FOURTH, fixtureDate, `${NOTE_FOURTH}: with photo`, true);

  expect(await cards().count()).toBe(4);
  const switchBox = await page.locator("[data-project-screen] .project-notes-tabs").boundingBox();
  const addButton = feed().getByRole("button", { name: copy.projects.notes.addButton });
  const addBox = await addButton.boundingBox();
  expect(switchBox && addBox).toBeTruthy();
  // 350: Night Glass panel omits left/right borders on mobile viewports (<= 440 px)
  expect(switchBox!.width).toBe(350);
  expect(switchBox!.height).toBe(38);
  expect(Math.abs(addBox!.y - switchBox!.y - switchBox!.height - 16)).toBeLessThan(1);
  const addStyle = await addButton.evaluate((button) => {
    const style = getComputedStyle(button);
    return {
      height: button.getBoundingClientRect().height,
      size: style.fontSize,
      weight: style.fontWeight,
    };
  });
  expect(addStyle).toEqual({ height: 44, size: "14px", weight: "400" });
}, 60_000);

test("first note card: photo aspect, date, and Obsidian link", async () => {
  const first = cards().filter({ hasText: NOTE_FIRST });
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
  expect(cardBox!.width).toBe(350);
  expect(cardStyle.padding).toBe("16px");
  expect(cardStyle.radius).toBe("18px");
  expect(cardStyle.more).toEqual({ width: 40, height: 40 });
  expect(Math.abs(cardStyle.photo.width / cardStyle.photo.height - 1.6)).toBeLessThan(0.01);
  expect(await first.locator('[data-slot="project-note-date"]').textContent()).toBe(
    new Date(`${fixtureDate}T12:00:00Z`).toLocaleDateString("en-US", {
      day: "numeric",
      month: "long",
      timeZone: "UTC",
    }),
  );
  const link = first.getByRole("link", { name: copy.projects.notes.obsidianLinkTitle });
  expect(await link.getAttribute("href")).toBe(OBSIDIAN);
  await link.evaluate((el) =>
    el.addEventListener("click", (event) => event.preventDefault(), { once: true }),
  );
  await link.click();
  expect(await page.locator('[data-slot="sheet"][data-state="open"]').count()).toBe(0);
}, 60_000);

test("photo viewer closes on tap and on Escape", async () => {
  const fourth = cards().filter({ hasText: NOTE_FOURTH });
  const fourthPhoto = fourth.locator('[data-slot="project-note-photo"]');
  await fourthPhoto.scrollIntoViewIfNeeded();
  await fourthPhoto.locator("img").waitFor();
  await fourthPhoto.click();
  const viewer = page.getByRole("dialog", { name: copy.projects.notes.photoDialog });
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
}, 60_000);

test("edit note: sheet geometry, replace photo, and updated text", async () => {
  const first = cards().filter({ hasText: NOTE_FIRST });
  const firstPhotoId = await first
    .locator('[data-slot="project-note-photo"]')
    .getAttribute("data-photo-id");
  // The note text contains a link, and a click on that link does not open the editor.
  await first.locator('[data-slot="project-note-text"] span').first().click();
  const editSheet = page.locator('[data-slot="sheet"][data-state="open"]');
  await editSheet
    .getByRole("heading", { name: copy.projects.notes.editSheetTitle, exact: true })
    .waitFor();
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
  expect(editorGeometry.sheetHeight).toBeGreaterThan(590);
  expect(editorGeometry.sheetHeight).toBeLessThan(630);
  expect(editorGeometry.date.top).toBeLessThan(editorGeometry.text.top);
  expect(editorGeometry.text.top).toBeLessThan(editorGeometry.links.top);
  expect(editorGeometry.links.top).toBeLessThan(editorGeometry.photo.top);
  expect(editorGeometry.photo.height).toBe(120);
  expect(editorGeometry.photo.top).toBeLessThan(editorGeometry.save.top);
  expect(await editSheet.getByLabel(copy.projects.notes.textLabel).inputValue()).toContain(
    OBSIDIAN,
  );
  const oldDate = "2025-12-08";
  await editSheet.getByLabel(copy.projects.notes.dateLabel).fill(oldDate);
  await editSheet
    .getByLabel(copy.projects.notes.textLabel)
    .fill(`${NOTE_EDITED} with fictitious link ${EDITED_NOTE_URL}`);
  expect(
    await editSheet.getByRole("link", { name: copy.projects.notes.githubLinkTitle }).count(),
  ).toBe(1);
  await editSheet.getByLabel(copy.projects.notes.uploadPhoto).setInputFiles({
    name: "replaced-photo.png",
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
  await editSheet.getByRole("button", { name: copy.forms.save }).click();
  await editSheet.waitFor({ state: "hidden" });
  const edited = cards().filter({ hasText: NOTE_EDITED });
  await edited.waitFor();
  expect(await edited.locator('[data-slot="project-note-date"]').textContent()).toContain("2025");
  const replacementPhotoId = await edited
    .locator('[data-slot="project-note-photo"]')
    .getAttribute("data-photo-id");
  expect(replacementPhotoId).not.toBe(firstPhotoId);
}, 60_000);

test("remove photo from edited note", async () => {
  const edited = cards().filter({ hasText: NOTE_EDITED });
  expect(await edited.locator('[data-slot="project-note-photo"]').count()).toBe(1);
  await edited.evaluate((el) => el.scrollIntoView({ block: "center" }));
  await page.waitForTimeout(100);
  await edited.getByRole("button", { name: copy.projects.notes.noteActions }).click();
  await page.getByRole("menuitem", { name: copy.projects.notes.editMenuItem }).click();
  const removeSheet = page.locator('[data-slot="sheet"][data-state="open"]');
  await removeSheet
    .getByRole("heading", { name: copy.projects.notes.editSheetTitle, exact: true })
    .waitFor();
  const removePhoto = removeSheet.getByRole("button", { name: copy.projects.notes.removePhoto });
  await removeSheet.locator('[data-slot="sheet-body"]').evaluate((body) => {
    body.scrollTop = body.scrollHeight;
  });
  await removePhoto.waitFor({ state: "visible" });
  await removePhoto.click();
  await removeSheet.getByRole("button", { name: copy.forms.save }).click();
  await removeSheet.waitFor({ state: "hidden" });
  await edited.waitFor();
  expect(await edited.locator('[data-slot="project-note-photo"]').count()).toBe(0);
}, 60_000);

test("note keeps several photos and drops only the removed one", async () => {
  const fourth = cards().filter({ hasText: NOTE_FOURTH });
  const photoIds = () =>
    fourth
      .locator('[data-slot="project-note-photo"]')
      .evaluateAll((els) => els.map((el) => el.getAttribute("data-photo-id")));
  const sheet = page.locator('[data-slot="sheet"][data-state="open"]');
  const openEditor = async () => {
    await fourth.getByRole("button", { name: copy.projects.notes.noteActions }).click();
    await page.getByRole("menuitem", { name: copy.projects.notes.editMenuItem }).click();
    await sheet
      .getByRole("heading", { name: copy.projects.notes.editSheetTitle, exact: true })
      .waitFor();
  };
  const save = async () => {
    await sheet.getByRole("button", { name: copy.forms.save }).click();
    await sheet.waitFor({ state: "hidden" });
  };
  const [first] = await photoIds();

  await openEditor();
  await sheet.getByLabel(copy.projects.notes.addPhoto).setInputFiles({
    name: "another-photo.png",
    mimeType: "image/png",
    buffer: VERTICAL_PHOTO,
  });
  await sheet.locator('[data-slot="project-note-photo-preview"] img').nth(1).waitFor();
  await save();
  await fourth.locator('[data-slot="project-note-photo"]').nth(1).waitFor();
  const both = await photoIds();
  expect(both).toHaveLength(2);
  expect(both[0]).toBe(first!);

  await openEditor();
  await sheet.getByRole("button", { name: copy.projects.notes.removeThisPhoto }).first().click();
  await save();
  await fourth.locator('[data-slot="project-note-photo"]').nth(1).waitFor({ state: "detached" });
  expect(await photoIds()).toEqual([both[1]!]);
}, 60_000);

test("note actions menu layout and delete second note", async () => {
  const second = cards().filter({ hasText: NOTE_SECOND });
  await second.getByRole("button", { name: copy.projects.notes.noteActions }).click();
  const menu = page.locator('[data-slot="menu"]');
  await menu.evaluate((el) => Promise.all(el.getAnimations().map((x) => x.finished)));
  for (const name of [copy.projects.notes.editMenuItem, copy.forms.delete]) {
    const iconBox = await page.getByRole("menuitem", { name }).locator("svg").boundingBox();
    expect(iconBox).toBeTruthy();
    expect(iconBox!.width).toBe(19);
    expect(iconBox!.height).toBe(19);
  }
  const moreButton = second.getByRole("button", { name: copy.projects.notes.noteActions });
  expect(await moreButton.getAttribute("aria-expanded")).toBe("true");
  const moreStyle = await moreButton.evaluate((button) => {
    const style = getComputedStyle(button);
    return { color: style.color, background: style.backgroundColor };
  });
  expect(moreStyle.background).toBe("rgba(0, 0, 0, 0)");
  expect(moreStyle.color).toBe(await tokenColor(page, "--ink3", "color"));
  const menuBox = await menu.boundingBox();
  const secondBox = await second.boundingBox();
  expect(menuBox && secondBox).toBeTruthy();
  expect(menuBox!.width).toBe(254);
  expect(
    Math.abs(menuBox!.x - (secondBox!.x + secondBox!.width - 5 - menuBox!.width)),
  ).toBeLessThan(1);
  expect(Math.abs(menuBox!.y - secondBox!.y - 49)).toBeLessThan(1);
  await page.getByRole("menuitem", { name: copy.forms.delete }).click();
  const confirmDialog = page.getByRole("alertdialog");
  await confirmDialog
    .getByRole("heading", { name: copy.projects.notes.deleteConfirmTitle })
    .waitFor();
  await confirmDialog.getByRole("button", { name: copy.forms.delete }).click();
  await second.waitFor({ state: "hidden" });
  expect(await cards().count()).toBe(3);
}, 60_000);

test("lazy photo loading, delete third note, and data tab default", async () => {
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
      if (body.includes(NOTE_EDITED)) noteListResponses.push(body);
    } catch {
      // Connection may close when navigation finishes.
    }
  });
  // Feed photos are lazy-loaded (IntersectionObserver): networkidle may fire before the request (#322).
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
  await secondPage.getByRole("button", { name: copy.projects.notes.tab, exact: true }).click();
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

  const third = cards().filter({ hasText: NOTE_THIRD });
  await third.getByRole("button", { name: copy.projects.notes.noteActions }).click();
  await page.getByRole("menuitem", { name: copy.forms.delete }).click();
  const photoConfirm = page.getByRole("alertdialog");
  await photoConfirm
    .getByRole("heading", { name: copy.projects.notes.deleteConfirmTitle })
    .waitFor();
  await photoConfirm.getByRole("button", { name: copy.forms.delete }).click();
  await third.waitFor({ state: "hidden" });
  expect(await cards().count()).toBe(2);

  // Switching to the data tab and reopening always starts on the data tab.
  await notesTab.click();
  await dataTab.click();
  expect(await dataTab.getAttribute("aria-pressed")).toBe("true");
  await page.goto(BASE + "/projects");
  await page.waitForLoadState("networkidle");
  await page.locator("[data-project-card]").filter({ hasText: PROJECT }).click();
  await page.getByRole("heading", { level: 2, name: PROJECT, exact: true }).waitFor();
  expect(
    await page
      .getByRole("button", { name: copy.projects.notes.dataTab, exact: true })
      .getAttribute("aria-pressed"),
  ).toBe("true");
  expect(await page.locator('[data-slot="project-notes-feed"]').count()).toBe(0);
  expect(pageErrors).toEqual([]);
}, 60_000);
