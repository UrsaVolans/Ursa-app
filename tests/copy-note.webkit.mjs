// npm install && npx playwright install webkit && npm run test:copy-note
// Проверка #46: текст заметки можно выделить и скопировать. API заменён памятью теста.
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
const dayDate = new Date(Date.now() - 4 * 3600e3);
const day = `${dayDate.getFullYear()}-${String(dayDate.getMonth() + 1).padStart(2, '0')}-${String(dayDate.getDate()).padStart(2, '0')}`;
const stamp = '2026-01-01T09:00:00.000Z';
const noteText = 'Ссылка для копирования: https://example.com/note';
const docs = new Map([
  ['settings/main', { id: 'main', spheresSetup: true }],
  ['tasks/task-note', { id: 'task-note', title: 'Выдуманное дело', status: 'open', date: day, dayPart: 'any', order: 1, note: noteText, createdAt: stamp, updatedAt: stamp }]
]);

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
  await page.waitForSelector('#v-today .twrap[data-id="task-note"] .tnote');

  const styles = await page.locator('#v-today .twrap[data-id="task-note"] .tnote').evaluate(el => {
    const cs = getComputedStyle(el);
    return {
      userSelect: cs.userSelect || cs.webkitUserSelect,
      touchCallout: cs.webkitTouchCallout || cs.getPropertyValue('-webkit-touch-callout'),
      text: el.textContent
    };
  });
  assert.equal(styles.text, 'Ссылка для копирования: Example', 'На карточке ссылка показывается коротким именем (#82)');
  assert.equal(styles.userSelect, 'text', 'У заметки должен быть user-select: text');
  assert.ok(styles.touchCallout === 'default' || styles.touchCallout === '', `webkit-touch-callout должен разрешать меню копирования, сейчас: ${styles.touchCallout}`);
  console.log('OK: у заметки разрешены выделение и меню копирования');

  const wrapSelect = await page.locator('#v-today .twrap[data-id="task-note"]').evaluate(el => {
    const cs = getComputedStyle(el);
    return cs.userSelect || cs.webkitUserSelect;
  });
  assert.equal(wrapSelect, 'none', 'У карточки дела по-прежнему нельзя выделять текст целиком');
  console.log('OK: на самой карточке выделение по-прежнему выключено');

  const contextMenu = await page.evaluate(() => {
    const note = document.querySelector('#v-today .twrap[data-id="task-note"] .tnote');
    const task = document.querySelector('#v-today .twrap[data-id="task-note"] .task');
    const fire = el => {
      const ev = new MouseEvent('contextmenu', { bubbles: true, cancelable: true });
      el.dispatchEvent(ev);
      return ev.defaultPrevented;
    };
    return { notePrevented: fire(note), taskPrevented: fire(task) };
  });
  assert.equal(contextMenu.notePrevented, false, 'Контекстное меню на заметке не должно блокироваться');
  assert.equal(contextMenu.taskPrevented, true, 'Контекстное меню на карточке по-прежнему блокируется — там перетаскивание');
  console.log('OK: долгий тап по заметке не перехватывает меню копирования, по карточке — перетаскивание на месте');

  await page.locator('#v-today .twrap[data-id="task-note"] .tbody').tap();
  await page.waitForSelector('#taskEd.on');
  assert.equal(await page.locator('#tNote').inputValue(), noteText, 'В шторке при правке остаётся полный адрес');
  await page.locator('#scrim').tap();
  console.log('OK: полный адрес заметки на месте, его можно копировать и в шторке');

  assert.deepEqual(errors, [], 'JS-ошибок быть не должно');
  console.log('Все проверки #46 пройдены: WebKit, iPhone 390×844, hasTouch.');
} finally {
  if (browser) await browser.close();
  await new Promise(resolve => server.close(resolve));
}
