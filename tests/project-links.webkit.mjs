// npm install && npx playwright install webkit && npm run test:project-links
// WebKit, iPhone 390×844: выдуманный проект и две ссылки, API заменено памятью.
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
  if (!file.startsWith(appDir)) { res.writeHead(404).end(); return; }
  fs.readFile(file, (err, body) => {
    if (err) { res.writeHead(404).end(); return; }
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
    hasTouch: true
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
  let siteRequests = 0;
  await context.route('https://github.com/**', route => {
    siteRequests++;
    return route.fulfill({ contentType: 'text/html', body: '<title>Страница открыта</title>' });
  });
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  const boot = async () => {
    await page.waitForSelector('#boot.gone', { state: 'attached' });
  };
  const openEditor = async () => {
    await page.locator('[data-v=projects]').click();
    await page.locator('#projList .pcard').click();
    await page.locator('#pjEdit').click();
    await page.waitForSelector('#projEd.on');
  };
  const tap = async locator => {
    await locator.scrollIntoViewIfNeeded();
    const box = await locator.boundingBox();
    assert.ok(box, 'Элемент для тапа виден');
    await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
  };
  const titles = () => page.locator('#peLinks .plink-chip span').allTextContents();
  const save = async () => {
    await tap(page.locator('#peSave'));
    await page.waitForFunction(() => !document.querySelector('#projEd').classList.contains('on'));
  };
  const storedProject = () => [...docs].find(([key]) => key.startsWith('projects/'))?.[1];

  await page.goto(`http://127.0.0.1:${port}/?server`, { waitUntil: 'domcontentloaded' });
  await boot();
  await page.locator('[data-v=projects]').click();
  await page.locator('#newProj').click();
  await page.locator('#peName').fill('Выдуманный проект');
  await page.locator('#peNote').fill('Отдельная заметка');

  await page.locator('#peLinkNew').click();
  await page.locator('#peLinks .plink-edit input').fill('https://github.com/UrsaVolans/Ursa-app');
  await page.locator('#peLinks .plink-edit input').press('Enter');
  await page.locator('#peLinkNew').click();
  const obsidianUrl = 'obsidian://open?vault=Ideas&file=Projects%2F%D0%9F%D0%BB%D0%B0%D0%BD%20%D0%A3%D1%80%D1%81%D1%8B.md';
  await page.locator('#peLinks .plink-edit input').fill(obsidianUrl);
  await page.locator('#peLinks .plink-edit input').press('Enter');

  await page.locator('#peLinkNew').click();
  await page.locator('#peLinks .plink-edit input').fill('javascript:alert(1)');
  await page.locator('#peLinks .plink-edit input').press('Enter');
  assert.equal(await page.locator('#peLinks .plink-edit input').count(), 1, 'Небезопасный адрес не принимается, поле остаётся');
  await page.locator('#peLinks .plink-edit input').fill('');
  await page.locator('#peLinks .plink-edit input').press('Enter');
  assert.equal(await page.locator('#peLinks .plink-row').count(), 2, 'Небезопасный адрес не добавился');
  assert.deepEqual(await titles(), ['GitHub', 'План Урсы'], 'Имена подставляются из домена и заметки Obsidian');
  assert.equal(await page.locator('#peLinks .plink-chip svg').count(), 2, 'У обеих ссылок есть значки');
  assert.equal(await page.locator('#peLinks').innerText().then(t => /github\.com|obsidian:\/\//.test(t)), false, 'Адреса не показываются вместо имён');
  assert.equal(siteRequests, 0, 'Автоимя сайта не делает сетевых запросов');
  assert.equal(await page.evaluate(() => linkAutoTitle(linkParse('https://my-example.org/page'))), 'My Example');
  const inSheet = await page.evaluate(() => {
    const sheet = document.querySelector('#projEd').getBoundingClientRect();
    return [...document.querySelectorAll('#peLinks .plink-row')].every(row => {
      const r = row.getBoundingClientRect();
      return r.left >= sheet.left && r.right <= sheet.right && row.scrollWidth <= row.clientWidth + 1;
    });
  });
  assert.equal(inSheet, true, 'Чипы помещаются в шторку iPhone 390×844');
  await save();
  assert.deepEqual(storedProject().links.map(({ title }) => title), ['GitHub', 'План Урсы']);
  assert.equal(storedProject().obsidianNote, 'Отдельная заметка', 'Старое поле Obsidian не меняется');
  console.log('OK: добавление, автоназвания без сети, значки и компоновка');

  await openEditor();
  await page.locator('#peLinks .plink-row').first().locator('.msmore').click();
  await page.locator('#peLinks .plink-pop .mrow').first().click();
  await page.locator('#peLinks .plink-edit input').fill('Код Урсы');
  await page.locator('#peLinks .plink-edit input').press('Enter');
  assert.deepEqual(await titles(), ['Код Урсы', 'План Урсы']);
  await save();
  assert.equal(storedProject().links[0].title, 'Код Урсы');
  console.log('OK: переименование через «…»');

  await openEditor();
  await page.evaluate(() => {
    window.__openedLinks = [];
    document.addEventListener('click', e => {
      const a = e.target.closest('a.plink-chip');
      if (!a) return;
      window.__openedLinks.push(a.href);
      if (a.protocol === 'obsidian:') e.preventDefault();
    }, true);
  });
  const popupPromise = page.waitForEvent('popup');
  await tap(page.locator('#peLinks .plink-chip').first());
  const popup = await popupPromise;
  await popup.waitForLoadState('domcontentloaded');
  assert.match(popup.url(), /^https:\/\/github\.com\/UrsaVolans\/Ursa-app/);
  await popup.close();
  await tap(page.locator('#peLinks .plink-chip').nth(1));
  assert.deepEqual(await page.evaluate(() => window.__openedLinks), [storedProject().links[0].url, storedProject().links[1].url]);
  console.log('OK: тапы открывают сайт и obsidian://-адрес');

  await page.reload({ waitUntil: 'domcontentloaded' });
  await boot();
  await openEditor();
  assert.deepEqual(await titles(), ['Код Урсы', 'План Урсы'], 'Ссылки и ручное имя сохраняются после reload');
  await page.locator('#peLinks .plink-row').nth(1).locator('.msmore').click();
  await page.locator('#peLinks .plink-pop .mrow.red').click();
  assert.deepEqual(await titles(), ['Код Урсы']);
  await save();
  assert.equal(storedProject().links.length, 1);
  assert.equal(storedProject().obsidianNote, 'Отдельная заметка');

  await page.reload({ waitUntil: 'domcontentloaded' });
  await boot();
  await openEditor();
  assert.deepEqual(await titles(), ['Код Урсы'], 'Удаление сохраняется после второго reload');
  assert.deepEqual(errors, [], 'JS-ошибок быть не должно');
  console.log('OK: persist после reload, удаление через «…», отдельное Obsidian-поле не затронуто');
  console.log('Все проверки ссылок WebKit пройдены: iPhone 390×844, hasTouch.');
} finally {
  if (browser) await browser.close();
  await new Promise(resolve => server.close(resolve));
}
