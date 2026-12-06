// npm install && npx playwright install webkit && npm run test:restore-screen
// Проверка #55: после перезагрузки остаёмся на том же экране. API заменён памятью теста.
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
const year = new Date(Date.now() - 4 * 3600e3).getFullYear();
const stamp = '2026-01-01T09:00:00.000Z';
const docs = new Map([
  ['settings/main', { id: 'main', spheresSetup: true }],
  ['projects/project-book', { id: 'project-book', title: 'Книга', status: 'active', year, order: 1, icon: 'book', createdAt: stamp, updatedAt: stamp }],
  ['projects/project-gone', { id: 'project-gone', title: 'Удалённый', status: 'active', year, order: 2, icon: 'star', deletedAt: stamp, createdAt: stamp, updatedAt: stamp }]
]);

function viewOn(page){
  return page.evaluate(() => {
    const on = document.querySelector('.view.on');
    return {
      view: on && on.id.slice(2),
      day: typeof selDay !== 'undefined' && selDay ? ymd(selDay) : null,
      year: typeof projYear !== 'undefined' ? projYear : null,
      projectId: typeof curProj !== 'undefined' ? curProj : null,
      stored: sessionStorage.getItem('lifeapp.screen')
    };
  });
}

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

  assert.equal((await viewOn(page)).view, 'today', 'Первый запуск — «Сегодня»');
  console.log('OK: без сохранённого экрана открывается «Сегодня»');

  await page.locator('[data-v=projects]').click();
  await page.waitForSelector('#v-projects.on');
  const otherYear = String(year - 1);
  await page.locator(`#yrs button[data-y="${otherYear}"]`).click();
  await page.waitForFunction(y => projYear === y, year - 1);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#boot.gone', { state: 'attached' });
  let state = await viewOn(page);
  assert.equal(state.view, 'projects', 'После обновления остаёмся на «Проектах»');
  assert.equal(state.year, year - 1, 'Выбранный год тоже сохраняется');
  console.log('OK: «Проекты» и выбранный год возвращаются после перезагрузки');

  // «Книга» лежит в текущем году, а список показывает выбранный (прошлый) — возвращаемся на текущий (#105)
  await page.locator(`#yrs button[data-y="${year}"]`).click();
  await page.waitForFunction(y => projYear === y, year);
  await page.locator('#projList .pcard[data-id="project-book"]').click();
  await page.waitForSelector('#v-project.on');
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#boot.gone', { state: 'attached' });
  state = await viewOn(page);
  assert.equal(state.view, 'project', 'После обновления остаёмся на экране проекта');
  assert.equal(state.projectId, 'project-book');
  assert.equal(await page.locator('#pjBody .ptitle, #pjBody .pjtitle h2').first().textContent(), 'Книга');
  console.log('OK: «Проекты» → проект → обновление → тот же проект');

  await page.evaluate(() => { curProj = 'project-gone'; show('project'); });
  // если проект уже удалён, renderProject сразу уводит на «Проекты»;
  // проверяем восстановление «пропавшего» проекта из sessionStorage
  await page.evaluate(() => ssSet('lifeapp.screen', JSON.stringify({view:'project', projectId:'no-such-project', year: projYear})));
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#boot.gone', { state: 'attached' });
  state = await viewOn(page);
  assert.equal(state.view, 'projects', 'Если проекта уже нет — открываются «Проекты»');
  console.log('OK: удалённый проект открывает список проектов');

  await page.locator('[data-v=today]').click();
  await page.waitForSelector('#v-today.on');
  const otherDay = await page.evaluate(() => {
    const el = [...document.querySelectorAll('#days .day:not(.sel)')].find(day => day.getBoundingClientRect().width > 0);
    return el && el.dataset.d;
  });
  assert.ok(otherDay, 'Есть соседний день');
  await page.locator(`#days .day[data-d="${otherDay}"]`).click();
  await page.waitForFunction(d => ymd(selDay) === d, otherDay);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#boot.gone', { state: 'attached' });
  state = await viewOn(page);
  assert.equal(state.view, 'today');
  assert.equal(state.day, otherDay, 'Выбранный день на «Сегодня» сохраняется');
  console.log('OK: выбранный день на «Сегодня» возвращается после перезагрузки');

  await page.locator('[data-v=spheres]').click();
  await page.waitForSelector('#v-spheres.on');
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#boot.gone', { state: 'attached' });
  assert.equal((await viewOn(page)).view, 'spheres');
  console.log('OK: «Сферы» возвращаются после перезагрузки');

  const fresh = await context.browser().newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true
  });
  const page2 = await fresh.newPage();
  await page2.route('**/api/**', async route => {
    const req = route.request(), url = new URL(req.url());
    const json = value => route.fulfill({ contentType: 'application/json', body: JSON.stringify(value) });
    if (url.pathname === '/api/doc') {
      const p = url.searchParams.get('path');
      if (req.method() === 'GET') return json(docs.has(p) ? { exists: true, data: docs.get(p) } : { exists: false });
    }
    if (url.pathname === '/api/collection') {
      const prefix = url.searchParams.get('name') + '/', out = [];
      for (const [p, data] of docs) if (p.startsWith(prefix)) out.push({ id: p.slice(prefix.length), data });
      return json({ docs: out });
    }
    return route.fulfill({ status: 404, contentType: 'application/json', body: '{}' });
  });
  await page2.goto(`http://127.0.0.1:${port}/?server`, { waitUntil: 'domcontentloaded' });
  await page2.waitForSelector('#boot.gone', { state: 'attached' });
  assert.equal(await page2.evaluate(() => document.querySelector('.view.on').id), 'v-today', 'Новый запуск (как с иконки) — снова «Сегодня»');
  await fresh.close();
  console.log('OK: новая сессия открывается на «Сегодня»');

  assert.deepEqual(errors, [], 'JS-ошибок быть не должно');
  console.log('Все проверки #55 пройдены: WebKit, iPhone 390×844, hasTouch.');
} finally {
  if (browser) await browser.close();
  await new Promise(resolve => server.close(resolve));
}
