// npm install && npx playwright install webkit && npm run test:calendar
// Тест сам поднимает статический сервер и заменяет API памятью с выдуманными данными.
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { webkit } from 'playwright';

const appDir = fileURLToPath(new URL('../app/', import.meta.url));
const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.webmanifest': 'application/manifest+json', '.png': 'image/png' };
const server = http.createServer((req, res) => {
  const pathname = new URL(req.url, 'http://local').pathname;
  const file = path.join(appDir, pathname === '/' ? 'index.html' : pathname.slice(1));
  if (!file.startsWith(appDir)) { res.writeHead(404); res.end(); return; }
  fs.readFile(file, (err, body) => {
    if (err) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream' });
    res.end(body);
  });
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const { port } = server.address();

let browser;
try {
  browser = await webkit.launch({ headless: true });
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    reducedMotion: 'no-preference'
  });
  const page = await context.newPage();
  const docs = new Map([['settings/main', { id: 'main', spheresSetup: true }]]);
  await page.route('**/api/**', async route => {
    const req = route.request(), url = new URL(req.url());
    const json = value => route.fulfill({ contentType: 'application/json', body: JSON.stringify(value) });
    if (url.pathname === '/api/doc') {
      const p = url.searchParams.get('path');
      if (req.method() === 'GET') return json(docs.has(p) ? { exists: true, data: docs.get(p) } : { exists: false });
      if (req.method() === 'PUT') { docs.set(p, req.postDataJSON()); return json({ ok: true }); }
      if (req.method() === 'DELETE') { docs.delete(p); return json({ ok: true }); }
    }
    if (url.pathname === '/api/collection') {
      const prefix = url.searchParams.get('name') + '/', out = [];
      for (const [p, data] of docs) if (p.startsWith(prefix)) out.push({ id: p.slice(prefix.length), data });
      return json({ docs: out });
    }
    return route.fulfill({ status: 404, contentType: 'application/json', body: '{}' });
  });
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  await page.goto(`http://127.0.0.1:${port}/?server`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#boot.gone', { state: 'attached' });

  const display = selector => page.locator(selector).evaluate(el => getComputedStyle(el).display);
  const currentYear = await page.evaluate(() => new Date().getFullYear());

  async function visibleDay(sameWeek) {
    return page.evaluate(same => {
      const box = document.querySelector('#days'), br = box.getBoundingClientRect();
      const selected = box.querySelector('.day.sel'), week = selected && selected.closest('.week');
      const el = [...box.querySelectorAll('.day:not(.sel)')].find(day => {
        const r = day.getBoundingClientRect();
        return r.width > 0 && r.left >= br.left && r.right <= br.right && (!same || day.closest('.week') === week);
      });
      return el && el.dataset.d;
    }, sameWeek);
  }

  async function visibleYear() {
    return page.evaluate(() => {
      const box = document.querySelector('#yrs'), br = box.getBoundingClientRect();
      const el = [...box.querySelectorAll('button[aria-pressed=false]')].find(button => {
        const r = button.getBoundingClientRect();
        return r.width > 0 && r.left >= br.left && r.right <= br.right;
      });
      return el && el.dataset.y;
    });
  }

  async function checkTap(buttonSelector, targetSelector, stripSelector, { clip = true } = {}) {
    const before = await page.evaluate(({ buttonSelector, targetSelector, stripSelector }) => {
      const strip = document.querySelector(stripSelector), target = document.querySelector(targetSelector);
      window.__calendarTapTarget = target;
      const sr = strip.getBoundingClientRect(), er = target.getBoundingClientRect();
      return {
        scrollLeft: strip.scrollLeft,
        stripRect: { left: sr.left, right: sr.right },
        targetRect: { left: er.left, right: er.right },
        barTransform: getComputedStyle(strip.querySelector('.daybar')).transform
      };
    }, { buttonSelector, targetSelector, stripSelector });
    if (buttonSelector === targetSelector) {
      const rect = await page.locator(buttonSelector).boundingBox();
      await page.touchscreen.tap(rect.x + rect.width / 2, rect.y + rect.height / 2);
    } else {
      await page.locator(buttonSelector).click();
    }
    await page.waitForTimeout(150);
    const mid = await page.evaluate(({ targetSelector, stripSelector }) => {
      const strip = document.querySelector(stripSelector), el = document.querySelector(targetSelector), bar = strip.querySelector('.daybar');
      const sr = strip.getBoundingClientRect(), er = el.getBoundingClientRect(), cs = getComputedStyle(el), bs = getComputedStyle(bar);
      return {
        stripRect: { left: sr.left, right: sr.right, top: sr.top, bottom: sr.bottom },
        elementRect: { left: er.left, right: er.right, top: er.top, bottom: er.bottom },
        same: el === window.__calendarTapTarget,
        pulse: el.classList.contains('dpulse'),
        transform: cs.transform,
        barTransform: bs.transform,
        barTransition: bs.transitionProperty,
        barDuration: bs.transitionDuration,
        inside: er.left >= sr.left - 1 && er.right <= sr.right + 1 && er.top >= sr.top - 1 && er.bottom <= sr.bottom + 1
      };
    }, { targetSelector, stripSelector });
    assert.equal(mid.same, true, `${targetSelector}: элемент не должен заменяться при тапе`);
    assert.equal(mid.pulse, true, `${targetSelector}: dpulse должен оставаться в середине анимации`);
    assert.notEqual(mid.transform, 'none', `${targetSelector}: transform должен работать в середине анимации`);
    assert.notEqual(mid.barTransform, before.barTransform, `${targetSelector}: штрих должен переехать`);
    assert.match(mid.barTransition, /transform/, `${targetSelector}: у штриха должна быть transition transform`);
    assert.notEqual(mid.barDuration, '0s', `${targetSelector}: переезд штриха не должен быть мгновенным`);
    if (clip) assert.equal(mid.inside, true, `${targetSelector}: кружок не должен обрезаться полосой — ${JSON.stringify({ before, mid })}`);
    await page.waitForTimeout(350);
    assert.equal(await page.locator(targetSelector).evaluate(el => el.classList.contains('dpulse')), false);
    await checkCentered(targetSelector, stripSelector);
    return { scrollLeft: before.scrollLeft, stripSelector };
  }


  async function checkCentered(targetSelector, stripSelector) {
    await page.waitForFunction(({ targetSelector, stripSelector }) => {
      const strip = document.querySelector(stripSelector), el = document.querySelector(targetSelector);
      if (!strip || !el) return false;
      const br = strip.getBoundingClientRect(), er = el.getBoundingClientRect();
      const want = strip.scrollLeft + (er.left + er.right) / 2 - (br.left + br.right) / 2;
      const max = Math.max(0, strip.scrollWidth - strip.clientWidth);
      const clamped = Math.min(max, Math.max(0, want));
      return Math.abs(strip.scrollLeft - clamped) < 4;
    }, { targetSelector, stripSelector }, { timeout: 2000 });
  }

  async function extendRight(stripSelector, itemSelector) {
    const before = await page.evaluate(({ stripSelector, itemSelector }) => {
      const strip = document.querySelector(stripSelector);
      const count = strip.querySelectorAll(itemSelector).length;
      strip.scrollLeft = strip.scrollWidth;
      return { count, left: strip.scrollLeft };
    }, { stripSelector, itemSelector });
    await page.waitForFunction(({ stripSelector, itemSelector, count }) =>
      document.querySelectorAll(stripSelector + ' ' + itemSelector).length > count,
      { stripSelector, itemSelector, count: before.count });
    await page.waitForTimeout(500);
    const after = await page.locator(stripSelector).evaluate((el, selector) => ({ count: el.querySelectorAll(selector).length, left: el.scrollLeft }), itemSelector);
    assert.ok(after.count > before.count, `${stripSelector}: у края должна дорисоваться следующая часть`);
    assert.ok(Math.abs(after.left - before.left) < 1, `${stripSelector}: догрузка справа не должна дёргать прокрутку`);
  }

  async function extendLeft(stripSelector, itemSelector) {
    const before = await page.evaluate(({ stripSelector, itemSelector }) => {
      const strip = document.querySelector(stripSelector), item = strip.querySelector(itemSelector);
      const anchor = item.matches('.week') ? item.querySelector('.day') : item;
      const key = anchor.dataset.d === undefined ? 'y' : 'd', value = anchor.dataset[key];
      strip.scrollLeft = 0;
      return { count: strip.querySelectorAll(itemSelector).length, key, value, left: anchor.getBoundingClientRect().left };
    }, { stripSelector, itemSelector });
    await page.waitForFunction(({ stripSelector, itemSelector, count }) =>
      document.querySelectorAll(stripSelector + ' ' + itemSelector).length > count,
      { stripSelector, itemSelector, count: before.count });
    await page.waitForTimeout(500);
    const left = await page.locator(`${stripSelector} [data-${before.key}="${before.value}"]`).evaluate(el => el.getBoundingClientRect().left);
    assert.ok(Math.abs(left - before.left) < 1, `${stripSelector}: догрузка слева не должна сдвигать видимые даты`);
  }

  assert.equal(await display('#backToday'), 'none', '↶ скрыта на сегодня');
  const day = await visibleDay(true);
  assert.ok(day, 'Есть видимый соседний день');
  await checkTap(`#days .day[data-d="${day}"]`, `#days .day[data-d="${day}"]`, '#days');
  assert.equal(await display('#backToday'), 'grid', '↶ видна на другом дне');
  console.log('OK: день — тот же элемент, пульс, штрих, без обрезки, в центре полосы');

  await checkTap('#backToday', '#days .day.today', '#days');
  assert.equal(await display('#backToday'), 'none', '↶ снова скрыта после возврата на сегодня');
  console.log('OK: возврат на сегодня — пульс, штрих и центр');

  await page.locator('[data-v=projects]').click();
  assert.equal(await display('#backYear'), 'none', '↶ скрыта на текущем годе');
  const year = await visibleYear();
  assert.ok(year, 'Есть видимый соседний год');
  await checkTap(`#yrs button[data-y="${year}"]`, `#yrs button[data-y="${year}"]`, '#yrs');
  assert.equal(await display('#backYear'), 'grid', '↶ видна на другом годе');
  console.log('OK: год — тот же элемент, пульс, штрих, без обрезки, в центре полосы');

  await checkTap('#backYear', `#yrs button[data-y="${currentYear}"]`, '#yrs');
  assert.equal(await display('#backYear'), 'none', '↶ снова скрыта после возврата на текущий год');
  console.log('OK: возврат на текущий год — пульс, штрих и центр');

  // сдвигаем полосу, но не к самому краю (меньше 24 px там включается догрузка года и пересоздаёт кнопки посреди тапа) — #105
  await page.evaluate(() => { document.querySelector('#yrs').scrollLeft = 40; });
  const currentYearBtn = `#yrs button[data-y="${currentYear}"]`;
  const cyRect = await page.locator(currentYearBtn).boundingBox();
  assert.ok(cyRect, 'Текущий год виден после сдвига полосы');
  await page.touchscreen.tap(cyRect.x + cyRect.width / 2, cyRect.y + cyRect.height / 2);
  await checkCentered(currentYearBtn, '#yrs');
  console.log('OK: повторный тап по текущему году тоже ставит его в центр');
  // пульс от этого тапа ещё идёт — дожидаемся конца, чтобы проверка ниже видела только пульсы от возврата на вкладки (#105)
  await page.waitForFunction(() => !document.querySelector('#days .dpulse, #yrs .dpulse'), null, { timeout: 2000 });

  await page.locator('[data-v=today]').click();
  await page.locator('[data-v=projects]').click();
  await page.locator('[data-v=today]').click();
  assert.equal(await page.locator('#days .dpulse, #yrs .dpulse').count(), 0, 'Возврат на вкладки не запускает пульсы');
  console.log('OK: возврат на вкладки не заставляет даты прыгать');

  await extendRight('#days', '.week');
  const edgeDay = await visibleDay(false);
  assert.ok(edgeDay, 'После догрузки есть видимый день');
  await checkTap(`#days .day[data-d="${edgeDay}"]`, `#days .day[data-d="${edgeDay}"]`, '#days');
  await extendLeft('#days', '.week');
  console.log('OK: дни догружаются у обоих краёв без скачка, тап после догрузки анимируется');

  await page.locator('[data-v=projects]').click();
  await extendRight('#yrs', 'button');
  const edgeYear = await visibleYear();
  assert.ok(edgeYear, 'После догрузки есть видимый год');
  await checkTap(`#yrs button[data-y="${edgeYear}"]`, `#yrs button[data-y="${edgeYear}"]`, '#yrs');
  await extendLeft('#yrs', 'button');
  console.log('OK: годы догружаются у обоих краёв без скачка, тап после догрузки анимируется');

  assert.deepEqual(errors, [], 'JS-ошибок быть не должно');
  console.log('Все проверки WebKit пройдены: iPhone 390×844, hasTouch.');
} finally {
  if (browser) await browser.close();
  await new Promise(resolve => server.close(resolve));
}
