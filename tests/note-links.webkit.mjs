// npm install && npx playwright install webkit && npm run test:note-links
// Проверка #82: ссылка в заметке дела кликабельна и показывается коротко.
// WebKit, iPhone 390×844. API заменён памятью теста, данные выдуманные.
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
const githubUrl = 'https://github.com/example/ursa-demo';
const siteUrl = 'https://www.example.com/path?q=1';
const obsidianUrl = 'obsidian://open?file=Vydumannaya%20zametka.md';
const noteText = 'Репозиторий: ' + githubUrl + '\nЕщё сайт: ' + siteUrl + '.\nЗаметка: ' + obsidianUrl;
const docs = new Map([
  ['settings/main', { id: 'main', spheresSetup: true }],
  ['tasks/task-links', { id: 'task-links', title: 'Выдуманное дело со ссылками', status: 'open', date: day, dayPart: 'any', order: 1, note: noteText, createdAt: stamp, updatedAt: stamp }]
]);

let browser;
const errors = [];
try {
  browser = await webkit.launch({ headless: true });
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, reducedMotion: 'no-preference'
  });
  const page = await context.newPage();
  page.on('pageerror', e => errors.push(String(e)));
  await context.route('**/*', async route => {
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
    if (url.pathname.startsWith('/api/')) return route.fulfill({ status: 404, contentType: 'application/json', body: '{}' });
    if (url.hostname !== '127.0.0.1') {
      if (url.protocol === 'https:' || url.protocol === 'http:') {
        return route.fulfill({ status: 200, contentType: 'text/html', body: '<p>ok</p>' });
      }
      return route.abort();
    }
    return route.continue();
  });
  await page.goto(`http://127.0.0.1:${port}/?server`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#boot.gone', { state: 'attached' });
  const note = page.locator('#v-today .twrap[data-id="task-links"] .tnote');
  await note.waitFor();

  const card = await note.evaluate(el => {
    const links = [...el.querySelectorAll('a')].map(a => ({
      text: a.textContent, href: a.getAttribute('href'), target: a.getAttribute('target') || '', rel: a.getAttribute('rel') || ''
    }));
    return { text: el.textContent, html: el.innerHTML.includes('<script'), links, color: getComputedStyle(el.querySelector('a')).color, accent: getComputedStyle(document.documentElement).getPropertyValue('--accent') };
  });
  assert.equal(card.links.length, 3, 'В заметке три ссылки');
  assert.equal(card.links[0].text, 'GitHub');
  assert.equal(card.links[0].href, githubUrl);
  assert.equal(card.links[0].target, '_blank');
  assert.ok(card.links[0].rel.includes('noopener'), 'Обычная ссылка открывается безопасно в новой вкладке');
  assert.equal(card.links[1].text, 'Example', 'www.example.com → Example');
  assert.equal(card.links[1].href, siteUrl);
  assert.equal(card.links[2].text, 'Vydumannaya zametka', 'У obsidian:// показывается имя заметки без .md');
  assert.equal(card.links[2].href, obsidianUrl);
  assert.equal(card.links[2].target, '', 'obsidian:// открывается сразу в приложении, не в новой вкладке');
  assert.equal(card.text, 'Репозиторий: GitHub\nЕщё сайт: Example.\nЗаметка: Vydumannaya zametka');
  assert.equal(card.html, false, 'В заметке не должно быть сырого HTML из текста');
  const ink = await page.evaluate(() => {
    const t = document.createElement('i'); t.style.color = 'var(--accent)'; document.body.append(t);
    const c = getComputedStyle(t).color; t.remove(); return c;
  });
  assert.equal(card.color, ink, 'Цвет ссылки — var(--accent)');
  console.log('OK: на карточке ссылки короткие, полные адреса в href, имя Obsidian без расширения');

  // тап по ссылке не открывает шторку, обычная ссылка открывается в новой вкладке
  const popupPromise = context.waitForEvent('page');
  await note.locator('a', { hasText: 'GitHub' }).tap();
  const popup = await popupPromise;
  await popup.waitForURL(githubUrl);
  assert.equal(await page.locator('#taskEd').evaluate(el => el.classList.contains('on')), false, 'Тап по ссылке не должен открывать шторку дела');
  assert.equal(popup.url(), githubUrl, 'Сайт открывается в новой вкладке');
  await popup.close();
  console.log('OK: тап по ссылке открывает её в новой вкладке и не открывает шторку');

  // в данных и в шторке при правке — полный адрес; в шторке тоже есть короткие кликабельные имена
  await page.locator('#v-today .twrap[data-id="task-links"] .tbody').tap();
  await page.waitForSelector('#taskEd.on');
  assert.equal(await page.locator('#tNote').inputValue(), noteText, 'В поле заметки остаётся полный адрес');
  const stored = docs.get('tasks/task-links').note;
  assert.equal(stored, noteText, 'В данных полный адрес не сокращается');
  const sheet = await page.locator('#tNoteLinks a').evaluateAll(as => as.map(a => ({
    text: a.textContent, href: a.getAttribute('href'), target: a.getAttribute('target') || ''
  })));
  assert.equal(sheet.length, 3);
  assert.deepEqual(sheet.map(a => a.text), ['GitHub', 'Example', 'Vydumannaya zametka']);
  assert.equal(sheet[0].href, githubUrl);
  assert.equal(sheet[0].target, '_blank');
  assert.equal(sheet[2].href, obsidianUrl);
  assert.equal(await page.locator('#tNoteLinks').getAttribute('hidden'), null, 'Короткие ссылки в шторке видны');
  console.log('OK: в шторке полный адрес в поле и короткие кликабельные ссылки под ним');

  // проверка имён из домена — та же функция, что понадобится #59
  const names = await page.evaluate(() => {
    const t = url => linkAutoTitle(linkParse(url));
    return {
      gh: t('https://github.com/x/y'),
      gl: t('https://gitlab.com/x'),
      www: t('https://www.github.com/x'),
      obs: t('obsidian://open?file=Folder%2FMy%20Note.md'),
      bad: linkParse('javascript:alert(1)')
    };
  });
  assert.equal(names.gh, 'GitHub');
  assert.equal(names.gl, 'GitLab');
  assert.equal(names.www, 'GitHub');
  assert.equal(names.obs, 'My Note');
  assert.equal(names.bad, null, 'javascript: не должен становиться ссылкой');
  console.log('OK: короткое имя считается из домена, как решено в #59, без сетевых запросов');

  assert.deepEqual(errors, [], 'JS-ошибок быть не должно');
  console.log('Все проверки #82 пройдены: WebKit, iPhone 390×844, hasTouch.');
} finally {
  if (browser) await browser.close();
  await new Promise(resolve => server.close(resolve));
}
