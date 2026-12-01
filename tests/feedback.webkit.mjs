// npm install && npx playwright install webkit && node tests/feedback.webkit.mjs
// Статический сервер и API заменены памятью; данные выдуманные, GitHub не вызывается.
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
const today = new Date();
const todayKey = today.getFullYear() + '-' + String(today.getMonth() + 1).padStart(2, '0') + '-' + String(today.getDate()).padStart(2, '0');
const docs = new Map([
  ['settings/main', { id: 'main', spheresSetup: true, theme: 'B' }],
  ['tasks/demo-task', { id: 'demo-task', title: 'Выдуманное дело для проверки', status: 'open', projectId: null, sphereIds: [], dayPart: 'any', date: todayKey, createdAt: '2026-12-01T09:00:00.000Z', order: 1, carriedCount: 0 }]
]);
let feedbackMode = 'not_configured';
const feedbackRequests = [];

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
  await page.route('**/api/**', async route => {
    const req = route.request(), url = new URL(req.url());
    const json = (value, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(value) });
    if (url.pathname === '/api/feedback') {
      feedbackRequests.push({ headers: req.headers(), payload: req.postDataJSON() });
      if (feedbackMode === 'not_configured') return json({ code: 'not_configured' }, 503);
      if (feedbackMode === 'error') return json({ code: 'github_error' }, 502);
      return json({ ok: true, number: 9001 }, 201);
    }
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
    return json({}, 404);
  });
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  await page.goto(`http://127.0.0.1:${port}/?server`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#boot.gone', { state: 'attached' });

  const layout = await page.evaluate(() => {
    const rect = selector => {
      const r = document.querySelector(selector).getBoundingClientRect();
      return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, width: r.width, height: r.height };
    };
    return { dock: rect('.navdock'), nav: rect('.nav'), launch: rect('#openFeedback'), viewport: { width: innerWidth, height: innerHeight } };
  });
  assert.ok(Math.abs(layout.nav.height - layout.launch.height) < 1, 'Круг и панель одной высоты');
  assert.ok(Math.abs(layout.launch.width - layout.launch.height) < 1, 'Кнопка круглая');
  assert.ok(Math.abs(layout.nav.right + 8 - layout.launch.left) < 1, 'Между панелью и кругом var(--sp-4)');
  assert.ok(layout.dock.left >= 0 && layout.dock.right <= 390, 'Вся нижняя панель помещается в 390 px');
  assert.ok(Math.abs(layout.viewport.height - layout.dock.bottom - 8) < 1, 'Нижний отступ опущен до var(--sp-4)');
  console.log('OK: WebKit 390×844 — отдельный круг той же высоты, панель уже и ниже');

  for (const view of ['projects', 'spheres', 'diary', 'today']) {
    await page.locator(`[data-v="${view}"]`).click();
    assert.equal(await page.locator('#openFeedback').isVisible(), true, 'Кнопка видна: ' + view);
  }
  console.log('OK: кнопка видна на всех разделах');

  await page.locator('#openFeedback').click();
  await page.waitForSelector('#feedback.on');
  assert.equal(await page.locator('[data-fb-kind="bug"]').getAttribute('aria-pressed'), 'true');
  await page.locator('[data-fb-kind="idea"]').click();
  await page.locator('#fbTitle').fill('Выдуманная идея');
  await page.locator('#fbText').fill('Подробное описание без личных данных');
  await page.locator('#fbSend').click();
  await page.waitForFunction(() => document.querySelector('#toast').textContent === 'Отправка ещё не настроена');
  assert.equal(await page.locator('#feedback').evaluate(el => el.classList.contains('on')), true, 'При ошибке шторка остаётся');
  assert.equal(await page.locator('#fbTitle').inputValue(), 'Выдуманная идея');
  assert.equal(await page.locator('#fbText').inputValue(), 'Подробное описание без личных данных');
  assert.equal(await page.locator('#fbSend').isDisabled(), false, 'Кнопка снова доступна');
  assert.equal(feedbackRequests[0].headers['x-ursa'], '1');
  assert.deepEqual(feedbackRequests[0].payload, {
    kind: 'idea', title: 'Выдуманная идея', text: 'Подробное описание без личных данных', screen: 'Сегодня'
  });
  console.log('OK: not_configured — нужный тост, шторка и текст сохранены');

  feedbackMode = 'error';
  await page.locator('#fbSend').click();
  await page.waitForFunction(() => document.querySelector('#toast').textContent.startsWith('Не получилось, текст не потерян'));
  assert.equal(await page.locator('#feedback').evaluate(el => el.classList.contains('on')), true);
  assert.equal(await page.locator('#fbTitle').inputValue(), 'Выдуманная идея');
  console.log('OK: обычная ошибка не закрывает шторку и не стирает текст');

  feedbackMode = 'success';
  await page.locator('#fbSend').click();
  await page.waitForFunction(() => !document.querySelector('#feedback').classList.contains('on'));
  await page.waitForFunction(() => document.querySelector('#toast').textContent === 'Отправлено в GitHub');
  await page.waitForTimeout(300);
  assert.equal(await page.locator('#fbTitle').inputValue(), '');
  assert.equal(await page.locator('#fbText').inputValue(), '');
  assert.equal(await page.locator('[data-fb-kind="bug"]').getAttribute('aria-pressed'), 'true');
  const clearance = await page.evaluate(() => {
    const toast = document.querySelector('#toast').getBoundingClientRect();
    const dock = document.querySelector('.navdock').getBoundingClientRect();
    return toast.bottom <= dock.top;
  });
  assert.equal(clearance, true, 'Тост не налезает на нижнюю панель');
  console.log('OK: успех — тост, закрытие и сброс формы; тост выше панели');

  await page.evaluate(() => ptrPaint(70));
  const ptrClearance = await page.evaluate(() => {
    const ptr = document.querySelector('#ptr').getBoundingClientRect();
    const dock = document.querySelector('.navdock').getBoundingClientRect();
    return ptr.bottom <= dock.top;
  });
  assert.equal(ptrClearance, true, 'Pull-to-refresh не налезает на панель');
  await page.evaluate(() => ptrHide());
  if (process.env.URSA_TEST_SCREENSHOT) {
    await page.evaluate(() => document.querySelector('#toast').classList.remove('on'));
    await page.locator('#openFeedback').click();
    await page.waitForTimeout(350);
    await page.screenshot({ path: process.env.URSA_TEST_SCREENSHOT });
  }
  assert.deepEqual(errors, [], 'JS-ошибок быть не должно');
  console.log('OK: pull-to-refresh выше панели, JS-ошибок нет');
  console.log('Все проверки формы обратной связи WebKit пройдены.');
} finally {
  if (browser) await browser.close();
  await new Promise(resolve => server.close(resolve));
}
